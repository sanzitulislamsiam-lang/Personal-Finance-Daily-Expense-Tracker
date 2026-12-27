<?php

namespace App\Services;

use App\Models\RecurringTransaction;
use App\Models\Transaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Collection;
use Throwable;

/** R8: runs recurring schedules */
class RecurringService
{
    /** 31 Jan + 1 month = 28 Feb (NoOverflow stops it from jumping into March) */
    public static function nextDate(CarbonImmutable $date, string $frequency): CarbonImmutable
    {
        return match ($frequency) {
            'Daily' => $date->addDay(),
            'Weekly' => $date->addWeek(),
            'Yearly' => $date->addYearNoOverflow(),
            default => $date->addMonthNoOverflow(),
        };
    }

    /**
     * Runs one schedule once: creates the transaction, updates the balance, moves the due date
     * forward and writes the history row.
     */
    public function execute(RecurringTransaction $schedule, bool $onlyIfDue = false): ?Transaction
    {
        return DB::transaction(function () use ($schedule, $onlyIfDue) {
            // lock the row and read it again, so two runs at the same moment cannot charge a bill twice
            $schedule = RecurringTransaction::lockForUpdate()->findOrFail($schedule->id);
            if ($onlyIfDue && ($schedule->status !== 'Active' || $schedule->next_due_date->gt(today()))) {
                return null;
            }

            $transaction = new Transaction([
                'user_id' => $schedule->user_id,
                'account_id' => $schedule->account_id,
                'category_id' => $schedule->category_id,
                'type' => $schedule->type,
                'amount' => $schedule->amount,
                'date' => today(),
                'time' => now()->format('H:i'),
                'note' => mb_substr("[Recurring: {$schedule->frequency}] {$schedule->title}".($schedule->note ? " - {$schedule->note}" : ''), 0, 500),
                'tags' => ['recurring', strtolower($schedule->frequency)],
                'is_recurring' => true,
            ]);
            $transaction->save();
            // a scheduled bill is always recorded, even if it takes the balance below zero
            $schedule->account()->lockForUpdate()->firstOrFail()->adjustBalance($transaction->balanceEffect());

            $next = self::nextDate($schedule->next_due_date->toImmutable(), $schedule->frequency);
            if ($schedule->end_date && $next->gt($schedule->end_date)) {
                $schedule->status = 'Completed';
            } else {
                $schedule->next_due_date = $next;
            }
            $schedule->save();

            $schedule->executions()->create([
                'transaction_id' => $transaction->id,
                'amount' => $schedule->amount,
                'status' => 'Success',
                'message' => "Recorded {$schedule->type} on {$schedule->account->name}",
            ]);

            return $transaction;
        });
    }

    /** Runs every active auto-schedule that is due (all users, or only one). Called hourly by the scheduler. */
    public function processDue(?User $user = null): array
    {
        $due = RecurringTransaction::query()
            ->where('status', 'Active')
            ->where('auto_process', true)
            ->whereDate('next_due_date', '<=', today())
            ->when($user, fn ($q) => $q->where('user_id', $user->id))
            ->get();

        $result = ['success' => 0, 'failed' => 0];
        foreach ($due as $schedule) {
            try {
                if ($this->execute($schedule, onlyIfDue: true)) {
                    $result['success']++;
                }
            } catch (Throwable $e) { // one broken schedule must not stop the others
                report($e);
                $result['failed']++;
                $schedule->executions()->create([
                    'amount' => $schedule->amount,
                    'status' => 'Failed',
                    'message' => 'Could not be executed. See the application log.',
                ]);
            }
        }

        return $result;
    }

    public function metrics(Collection $schedules): array
    {
        $active = $schedules->where('status', 'Active');
        $monthly = fn (string $type) => round($active->where('type', $type)->sum(fn ($s) => $s->monthlyEquivalent()), 2);

        return [
            'active' => $active->count(),
            'total' => $schedules->count(),
            'due_soon' => $active->filter(fn ($s) => $s->next_due_date->lte(today()->addDays(7)))->count(),
            'monthly_expense' => $monthly('Expense'),
            'monthly_income' => $monthly('Income'),
        ];
    }
}
