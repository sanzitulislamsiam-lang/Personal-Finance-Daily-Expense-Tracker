<?php

namespace App\Services;

use App\Models\Budget;
use App\Models\Category;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/** R10: spending per budget. BudgetAlertService (R11) builds the alerts from it. */
class BudgetService
{
    public const WARNING_AT = 80;
    public const EXCEEDED_AT = 100;

    /** All budgets of a month with ->spent, ->remaining, ->percentage and ->level added */
    public function forMonth(User $user, int $month, int $year): Collection
    {
        $budgets = $user->budgets()->with('category.parent')->where(compact('month', 'year'))->latest('id')->get();
        if ($budgets->isEmpty()) {
            return $budgets;
        }

        $start = CarbonImmutable::create($year, $month, 1);
        $spentByCategory = $user->transactions()
            ->where('type', 'Expense')
            ->between($start, $start->endOfMonth())
            ->selectRaw('category_id, SUM(amount) as total')
            ->groupBy('category_id')
            ->pluck('total', 'category_id');

        // money spent in a subcategory also counts for the budget of its parent
        $childIds = Category::visibleTo($user)->whereNotNull('parent_id')->get(['id', 'parent_id'])->groupBy('parent_id');

        return $budgets->each(function (Budget $budget) use ($spentByCategory, $childIds) {
            $ids = collect([$budget->category_id])->merge($childIds->get($budget->category_id)?->pluck('id') ?? []);
            $spent = round($ids->sum(fn ($id) => (float) ($spentByCategory[$id] ?? 0)), 2);

            $budget->spent = $spent;
            $budget->remaining = round($budget->monthly_limit - $spent, 2);
            $budget->percentage = round($spent / $budget->monthly_limit * 100, 1);
            $budget->level = $this->level($spent, $budget->monthly_limit);
        });
    }

    /** Uses the exact amounts, because the rounded percentage would already say 80% at 79.96% */
    public function level(float $spent, float $limit): string
    {
        return match (true) {
            $spent * 100 >= $limit * self::EXCEEDED_AT => 'exceeded',
            $spent * 100 >= $limit * self::WARNING_AT => 'warning',
            default => 'normal',
        };
    }

    public function summary(Collection $budgets): array
    {
        $limit = round($budgets->sum('monthly_limit'), 2);
        $spent = round($budgets->sum('spent'), 2);

        return ['limit' => $limit, 'spent' => $spent, 'remaining' => round($limit - $spent, 2)];
    }
}
