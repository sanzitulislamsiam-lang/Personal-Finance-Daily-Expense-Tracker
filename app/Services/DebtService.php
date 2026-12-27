<?php

namespace App\Services;

use App\Models\Debt;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** R13: lending, borrowing and repayments */
class DebtService
{
    public function __construct(private LinkedAccountService $accounts) {}

    public function create(User $user, array $data, bool $moveMoney): Debt
    {
        return DB::transaction(function () use ($user, $data, $moveMoney) {
            if ($moveMoney && ! empty($data['account_id'])) {
                // lending takes money out of the account, borrowing puts money in
                $this->accounts->move($user, $data['account_id'], $data['type'] === 'Lent' ? -$data['amount'] : $data['amount']);
            }

            return $user->debts()->create($data);
        });
    }

    public function update(Debt $debt, array $data): Debt
    {
        if ($data['amount'] < $debt->paid_amount) {
            throw ValidationException::withMessages([
                'amount' => 'Total amount cannot be less than the payments already recorded ('.number_format($debt->paid_amount, 2).').',
            ]);
        }
        $debt->fill($data);
        $debt->refreshStatus();
        $debt->save();

        return $debt;
    }

    /** Records a partial or full repayment. Without an amount the whole remaining sum is paid. */
    public function pay(Debt $debt, array $data, bool $moveMoney): Debt
    {
        return DB::transaction(function () use ($debt, $data, $moveMoney) {
            $debt = $debt->newQuery()->lockForUpdate()->find($debt->id);
            $remaining = $debt->remaining();
            $data['amount'] ??= $remaining;

            if ($debt->status === 'Settled') {
                throw ValidationException::withMessages(['amount' => 'This record is already fully settled.']);
            }
            if ($data['amount'] > $remaining) {
                throw ValidationException::withMessages([
                    'amount' => 'Payment exceeds the remaining balance of '.number_format($remaining, 2).'.',
                ]);
            }

            if ($moveMoney && ! empty($data['account_id'])) {
                // being repaid adds money, repaying a loan takes money out
                $this->accounts->move($debt->user, $data['account_id'], $debt->type === 'Lent' ? $data['amount'] : -$data['amount']);
            }

            $debt->payments()->create($data);
            $debt->paid_amount = round($debt->paid_amount + $data['amount'], 2);
            $debt->refreshStatus();
            $debt->save();

            return $debt;
        });
    }

    public function summary(Collection $debts): array
    {
        $outstanding = fn (string $type) => round($debts->where('type', $type)->sum(fn (Debt $d) => $d->remaining()), 2);
        $lent = $outstanding('Lent');
        $borrowed = $outstanding('Borrowed');

        return [
            'lent_total' => $debts->where('type', 'Lent')->sum('amount'),
            'lent_outstanding' => $lent,
            'borrowed_total' => $debts->where('type', 'Borrowed')->sum('amount'),
            'borrowed_outstanding' => $borrowed,
            'net' => round($lent - $borrowed, 2),
            'overdue' => $debts->filter->isOverdue()->count(),
        ];
    }
}
