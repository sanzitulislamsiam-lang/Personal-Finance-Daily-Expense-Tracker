<?php

namespace App\Services;

use App\Models\Goal;
use App\Models\GoalContribution;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** R12: savings goals and contributions */
class GoalService
{
    public function __construct(private LinkedAccountService $accounts) {}

    public function create(User $user, array $data, float $initialSaved): Goal
    {
        return DB::transaction(function () use ($user, $data, $initialSaved) {
            $goal = $user->goals()->create($data);
            if ($initialSaved > 0) {
                $this->contribute($goal, ['amount' => $initialSaved, 'date' => today(), 'note' => 'Initial savings balance']);
            }

            return $goal;
        });
    }

    /** Adds a contribution. If an account is chosen, the money is taken out of it. */
    public function contribute(Goal $goal, array $data): GoalContribution
    {
        return DB::transaction(function () use ($goal, $data) {
            $goal = $goal->newQuery()->lockForUpdate()->find($goal->id);
            if (! empty($data['account_id'])) {
                $this->accounts->move($goal->user, $data['account_id'], -$data['amount']);
            }
            $contribution = $goal->contributions()->create($data);
            $this->setSaved($goal, $goal->current_amount + $contribution->amount);

            return $contribution;
        });
    }

    /** Removes a contribution and gives the money back to the account it came from */
    public function removeContribution(Goal $goal, GoalContribution $contribution): void
    {
        DB::transaction(function () use ($goal, $contribution) {
            $goal = $goal->newQuery()->lockForUpdate()->find($goal->id);
            if ($contribution->account_id) {
                $this->accounts->move($goal->user, $contribution->account_id, $contribution->amount);
            }
            $contribution->delete();
            $this->setSaved($goal, $goal->current_amount - $contribution->amount);
        });
    }

    private function setSaved(Goal $goal, float $amount): void
    {
        $goal->current_amount = max(0, round($amount, 2));
        $goal->refreshStatus();
        $goal->save();
    }

    public function summary(Collection $goals): array
    {
        $target = $goals->sum('target_amount');
        $saved = $goals->sum('current_amount');

        return [
            'target' => $target,
            'saved' => $saved,
            'remaining' => $goals->sum(fn (Goal $g) => $g->remaining()),
            'completed' => $goals->filter->isCompleted()->count(),
            'percentage' => $target > 0 ? min(100, round($saved / $target * 100, 1)) : 0,
        ];
    }
}
