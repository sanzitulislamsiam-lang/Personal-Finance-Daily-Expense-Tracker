<?php

namespace App\Services;

use App\Models\Budget;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Collection;

/** R11: alerts for budgets that reached 80% or 100% of their limit */
class BudgetAlertService
{
    public function __construct(private BudgetService $budgets) {}

    /** Budgets at 80% or more, worst first */
    public function alerts(User $user, ?int $month = null, ?int $year = null): Collection
    {
        return $this->budgets->forMonth($user, $month ?? now()->month, $year ?? now()->year)
            ->where('level', '!=', 'normal')
            ->sortByDesc('percentage')
            ->values();
    }

    /** Text shown right after saving an expense that touches a nearly used up budget, otherwise null */
    public function messageFor(Transaction $expense): ?string
    {
        $ids = array_filter([$expense->category_id, $expense->category?->parent_id]);
        $budget = $this->alerts($expense->user, $expense->date->month, $expense->date->year)
            ->first(fn (Budget $b) => in_array($b->category_id, $ids, true));

        if (! $budget) {
            return null;
        }

        return ($budget->level === 'exceeded' ? 'Budget limit reached' : 'Budget warning')
            .": {$budget->category->name} is at {$budget->percentage}% of its monthly limit.";
    }
}
