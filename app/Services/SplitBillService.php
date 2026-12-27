<?php

namespace App\Services;

use App\Models\Category;
use App\Models\SplitBill;
use App\Models\SplitParticipant;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** R18: divides a bill between people and tracks who still has to pay */
class SplitBillService
{
    public function __construct(private TransactionService $transactions) {}

    public function create(User $user, array $data, array $participants, bool $logAsExpense): SplitBill
    {
        $people = $this->calculateShares($data['total_amount'], $data['split_method'], $participants, $data['paid_by']);

        return DB::transaction(function () use ($user, $data, $people, $logAsExpense) {
            $bill = $user->splitBills()->create($data + ['status' => $this->billStatus($people, $data['paid_by'])]);
            $bill->participants()->createMany($people);

            // I paid the whole bill now, so it can also be logged as an expense (R4)
            if ($logAsExpense && $bill->paidByMe() && $bill->account_id) {
                $this->transactions->create($user, 'Expense', [
                    'account_id' => $bill->account_id,
                    'category_id' => Category::whereNull('user_id')->where('name', 'Other Expense')->value('id'),
                    'amount' => $bill->total_amount,
                    'date' => $bill->date,
                    'time' => now()->format('H:i'),
                    'note' => "[Split Bill] {$bill->title}",
                    'tags' => ['split-bill'],
                ]);
            }

            return $bill;
        });
    }

    public function update(SplitBill $bill, array $data, array $participants): SplitBill
    {
        // keep what people already paid back, but not the old payer: that person never paid anything back
        $earlier = $bill->participants->reject(fn ($p) => $this->isPayer($p->toArray(), $bill->paid_by));
        $people = $this->calculateShares(
            $data['total_amount'], $data['split_method'], $participants, $data['paid_by'], $earlier
        );

        return DB::transaction(function () use ($bill, $data, $people) {
            $bill->update($data + ['status' => $this->billStatus($people, $data['paid_by'])]);
            $bill->participants()->delete();
            $bill->participants()->createMany($people);

            return $bill;
        });
    }

    /** Records a payment of one participant. Without an amount the whole pending share is paid. */
    public function pay(SplitBill $bill, SplitParticipant $participant, ?float $amount = null): void
    {
        DB::transaction(function () use ($bill, $participant, $amount) {
            $participant = $participant->newQuery()->lockForUpdate()->find($participant->id);
            $pending = $participant->pending();
            $amount ??= $pending;

            if ($pending <= 0) {
                throw ValidationException::withMessages(['amount' => "{$participant->name} is already settled."]);
            }
            if ($amount > $pending) {
                throw ValidationException::withMessages([
                    'amount' => "Payment exceeds {$participant->name}'s pending balance of ".number_format($pending, 2).'.',
                ]);
            }

            $paid = round($participant->paid_amount + $amount, 2);
            $status = $this->participantStatus($participant->share_amount, $paid);
            $participant->update([
                'paid_amount' => $paid,
                'status' => $status,
                'settled_at' => $status === 'Settled' ? now() : null,
            ]);
            $this->refreshStatus($bill);
        });
    }

    public function settleAll(SplitBill $bill): void
    {
        DB::transaction(function () use ($bill) {
            foreach ($bill->participants as $p) {
                $p->update(['paid_amount' => $p->share_amount, 'status' => 'Settled', 'settled_at' => $p->settled_at ?? now()]);
            }
            $this->refreshStatus($bill);
        });
    }

    private function refreshStatus(SplitBill $bill): void
    {
        $bill->update(['status' => $this->billStatus($bill->participants()->get()->toArray(), $bill->paid_by)]);
    }

    /**
     * Works out each person's share. Money is counted in whole cents/poisha, so the shares
     * always add up to exactly the total (100 / 3 = 33.34 + 33.33 + 33.33).
     *
     * @param  array  $participants  [['name', 'contact_info', 'is_owner', 'share_amount', 'percentage'], ...]
     * @param  iterable<SplitParticipant>  $existing  earlier participants, so payments survive an edit
     */
    public function calculateShares(float $total, string $method, array $participants, string $paidBy, iterable $existing = []): array
    {
        $participants = array_values($participants);
        $count = count($participants);
        $totalCents = (int) round($total * 100);

        $names = array_map(fn ($p) => mb_strtolower(trim($p['name'])), $participants);
        if (count(array_unique($names)) !== $count) {
            $this->fail('Each participant needs a different name.');
        }

        $cents = match ($method) {
            'Equal' => $this->equalShares($totalCents, $count),
            'Exact' => $this->exactShares($totalCents, $participants),
            'Percentage' => $this->percentageShares($totalCents, $participants),
        };

        $earlier = collect($existing)->keyBy(fn ($p) => mb_strtolower(trim($p->name)));

        return array_map(function (array $p, int $i) use ($cents, $total, $method, $paidBy, $earlier) {
            $share = (float) ($cents[$i] / 100);
            $previous = $earlier->get(mb_strtolower(trim($p['name'])));

            // the payer has nothing to pay back; other people keep what they already paid
            $paid = $this->isPayer($p, $paidBy) ? $share : min($share, $previous->paid_amount ?? 0);
            $status = $this->participantStatus($share, $paid);

            return [
                'name' => trim($p['name']),
                'contact_info' => $p['contact_info'] ?? null,
                'is_owner' => (bool) ($p['is_owner'] ?? false),
                'share_amount' => $share,
                'percentage' => $method === 'Percentage' ? round($p['percentage'], 2) : round($share / $total * 100, 2),
                'paid_amount' => $paid,
                'status' => $status,
                'settled_at' => $status === 'Settled' ? ($previous->settled_at ?? now()) : null,
            ];
        }, $participants, array_keys($participants));
    }

    private function equalShares(int $totalCents, int $count): array
    {
        $base = intdiv($totalCents, $count);
        $extra = $totalCents % $count; // the first few people pay one cent more

        return array_map(fn (int $i) => $base + ($i < $extra ? 1 : 0), range(0, $count - 1));
    }

    private function exactShares(int $totalCents, array $participants): array
    {
        $cents = array_map(fn ($p) => (int) round(($p['share_amount'] ?? 0) * 100), $participants);
        if (array_sum($cents) !== $totalCents) {
            $this->fail(sprintf('Exact shares (%.2f) must add up to the total amount (%.2f).', array_sum($cents) / 100, $totalCents / 100));
        }

        return $cents;
    }

    private function percentageShares(int $totalCents, array $participants): array
    {
        $sum = round(array_sum(array_map(fn ($p) => $p['percentage'] ?? 0, $participants)), 2);
        if (abs($sum - 100) > 0.2) { // 33.33 x 3 is fine
            $this->fail("Split percentages ({$sum}%) must add up to 100%.");
        }

        $cents = array_map(fn ($p) => (int) round($totalCents * ($p['percentage'] ?? 0) / $sum), $participants);

        // give the rounding difference to the person with the biggest share
        $cents[array_search(max($cents), $cents, true)] += $totalCents - array_sum($cents);

        return $cents;
    }

    public function participantStatus(float $share, float $paid): string
    {
        return match (true) {
            $paid >= $share => 'Settled',
            $paid > 0 => 'Partial',
            default => 'Pending',
        };
    }

    /** Settled when everybody except the payer has paid */
    public function billStatus(array $participants, string $paidBy): string
    {
        $owing = collect($participants)->reject(fn ($p) => $this->isPayer($p, $paidBy));

        return match (true) {
            $owing->every(fn ($p) => $p['paid_amount'] >= $p['share_amount']) => 'Settled',
            $owing->contains(fn ($p) => $p['paid_amount'] > 0) => 'Partial',
            default => 'Pending',
        };
    }

    private function isPayer(array $participant, string $paidBy): bool
    {
        $payer = mb_strtolower(trim($paidBy));

        return $payer === 'me'
            ? (bool) ($participant['is_owner'] ?? false)
            : mb_strtolower(trim($participant['name'])) === $payer;
    }

    /** Totals over all bills and the pending balance of each person */
    public function summary(Collection $bills): array
    {
        $people = [];
        $owedToMe = $iOwe = 0;

        foreach ($bills as $bill) {
            foreach ($bill->participants as $p) {
                $pending = $p->pending();
                if ($pending <= 0 || $bill->paidByMe() === $p->is_owner) {
                    continue; // paid already, or a debt between two other people
                }

                $name = $bill->paidByMe() ? $p->name : $bill->paid_by;
                $key = mb_strtolower($name);
                $people[$key] ??= ['name' => $name, 'net' => 0, 'bills' => 0];
                $people[$key]['bills']++;

                if ($bill->paidByMe()) {
                    $owedToMe += $pending;
                    $people[$key]['net'] = round($people[$key]['net'] + $pending, 2);
                } else {
                    $iOwe += $pending;
                    $people[$key]['net'] = round($people[$key]['net'] - $pending, 2);
                }
            }
        }

        return [
            'open' => $bills->where('status', '!=', 'Settled')->count(),
            'volume' => $bills->sum('total_amount'),
            'owed_to_me' => round($owedToMe, 2),
            'i_owe' => round($iOwe, 2),
            'net' => round($owedToMe - $iOwe, 2),
            'people' => collect($people)->sortByDesc(fn ($p) => abs($p['net']))->values(),
        ];
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['participants' => $message]);
    }
}
