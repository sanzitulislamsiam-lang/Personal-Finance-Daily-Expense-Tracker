<?php

namespace App\Services;

use App\Models\Category;
use App\Models\RecurringTransaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * R9: predicts the total spending of the current month.
 *
 *   projected total = spent so far
 *                   + daily velocity x days remaining   (everyday spending)
 *                   + upcoming recurring bills          (not paid yet this month)
 *                   + future-dated expenses             (already logged for a later day)
 *
 *   daily velocity  = everyday spending so far / days elapsed
 *
 * Recurring bills that were already paid are left out of the velocity. Their amount is known
 * exactly, so estimating them as well would count them twice.
 */
class ForecastService
{
    /** Loads the data of the current month and builds the forecast */
    public function forUser(User $user, ?CarbonImmutable $now = null): array
    {
        $now ??= CarbonImmutable::now();

        return $this->build(
            $now,
            $user->transactions()->where('type', 'Expense')->between($now->startOfMonth(), $now->endOfMonth())->get(),
            $user->recurringTransactions()->where('type', 'Expense')->where('status', 'Active')
                ->whereDate('next_due_date', '<=', $now->endOfMonth())->get(),
            $user->budgets()->where('month', $now->month)->where('year', $now->year)->get(),
            Category::visibleTo($user)->with('parent')->get()->keyBy('id'),
        );
    }

    /** The calculation itself. It does not touch the database, so it is easy to test. */
    public function build(CarbonImmutable $now, Collection $expenses, Collection $schedules, Collection $budgets, Collection $categories): array
    {
        $today = $now->startOfDay();
        $daysInMonth = $now->daysInMonth;
        $daysElapsed = $now->day; // today counts as a day
        $daysRemaining = $daysInMonth - $daysElapsed;

        [$past, $future] = $expenses->partition(fn ($e) => $e->date->lte($today));
        $everyday = $past->where('is_recurring', false);
        $spent = $past->sum('amount');

        // 1. velocity: month average, and the last 7 days for the trend
        $velocity = $this->velocity($everyday->sum('amount'), $daysElapsed);
        $recentVelocity = $this->recentVelocity($everyday, $today);

        // 2. bills that are still to come
        $bills = $this->upcomingBills($schedules, $today);
        $extra = $bills->sum('amount') + $future->sum('amount');

        // 3. projection
        $project = fn (float $v) => $spent + $v * $daysRemaining + $extra;
        $projected = $project($velocity);

        // 4. the same formula for each category
        $byCategory = $this->projectCategories($past, $everyday, $future, $bills, $daysElapsed, $daysRemaining);

        return [
            'days_elapsed' => $daysElapsed,
            'days_remaining' => $daysRemaining,
            'days_in_month' => $daysInMonth,
            'spent' => round($spent, 2),
            'velocity' => round($velocity, 2),
            'recent_velocity' => round($recentVelocity, 2),
            'trend' => $this->trend($recentVelocity, $velocity),
            'everyday_remaining' => round($velocity * $daysRemaining, 2),
            'bills' => $bills,
            'bills_total' => round($bills->sum('amount'), 2),
            'future_total' => round($future->sum('amount'), 2),
            'projected' => round($projected, 2),
            'low' => round(min($projected, $project($recentVelocity)), 2),
            'high' => round(max($projected, $project($recentVelocity)), 2),
            'confidence' => $this->confidence($daysElapsed, $past->count()),
            'categories' => $byCategory->map(fn ($row, $id) => $row + [
                'name' => $categories->get($id)?->fullName() ?? 'Uncategorized',
                'color' => $categories->get($id)?->color ?? '#94A3B8',
                'share' => $projected > 0 ? round($row['projected'] / $projected * 100, 1) : 0,
            ])->sortByDesc('projected')->values(),
            'budgets' => $this->checkBudgets($budgets, $byCategory, $categories, $daysRemaining),
            'series' => $this->dailySeries($past, $future, $bills, $velocity, $daysInMonth, $daysElapsed),
        ];
    }

    public function velocity(float $spent, int $days): float
    {
        return $days > 0 ? $spent / $days : 0;
    }

    /** Average of the last 7 days, but never looking back into the previous month */
    public function recentVelocity(Collection $everyday, CarbonImmutable $today): float
    {
        $from = $today->subDays(6)->max($today->startOfMonth());
        $total = $everyday->filter(fn ($e) => $e->date->gte($from))->sum('amount');

        return $this->velocity($total, (int) $from->diffInDays($today) + 1);
    }

    public function trend(float $recent, float $average): string
    {
        if ($average <= 0) {
            return 'steady';
        }

        return match (true) {
            $recent / $average > 1.15 => 'rising',
            $recent / $average < 0.85 => 'falling',
            default => 'steady',
        };
    }

    public function confidence(int $daysElapsed, int $expenseCount): string
    {
        return match (true) {
            $daysElapsed < 5 || $expenseCount < 3 => 'low',
            $daysElapsed < 15 || $expenseCount < 10 => 'medium',
            default => 'high',
        };
    }

    /** Every date a schedule will be charged between today and the end of the month */
    public function upcomingBills(Collection $schedules, CarbonImmutable $today): Collection
    {
        $monthStart = $today->startOfMonth();
        $monthEnd = $today->endOfMonth();

        return $schedules->flatMap(function (RecurringTransaction $schedule) use ($today, $monthStart, $monthEnd) {
            $rows = [];
            $due = $schedule->next_due_date->toImmutable();

            for ($first = true; $due->lte($monthEnd); $first = false) {
                if ($schedule->end_date && $due->gt($schedule->end_date)) {
                    break;
                }
                // of the bills missed in earlier months only the first one is counted
                if ($first || $due->gte($monthStart)) {
                    $rows[] = [
                        'title' => $schedule->title,
                        'amount' => $schedule->amount,
                        'category_id' => $schedule->category_id,
                        'due' => $due,
                        'date' => $due->max($today), // an overdue bill will be paid today
                        'overdue' => $due->lt($today),
                    ];
                }
                $due = RecurringService::nextDate($due, $schedule->frequency);
            }

            return $rows;
        })->sortBy('date')->values();
    }

    private function projectCategories(Collection $past, Collection $everyday, Collection $future, Collection $bills, int $elapsed, int $remaining): Collection
    {
        $sum = fn (Collection $rows) => $rows->groupBy(fn ($r) => (int) data_get($r, 'category_id'))->map->sum('amount');
        $spent = $sum($past);
        $daily = $sum($everyday);
        $upcoming = $sum($bills->toBase()->merge($future->toBase()));

        return $spent->keys()->merge($upcoming->keys())->unique()->mapWithKeys(fn ($id) => [$id => [
            'spent' => round($spent->get($id, 0), 2),
            'upcoming' => round($upcoming->get($id, 0), 2),
            'projected' => round(
                $spent->get($id, 0) + $this->velocity($daily->get($id, 0), $elapsed) * $remaining + $upcoming->get($id, 0), 2
            ),
        ]]);
    }

    /** R9 + R10: which budgets will be broken if spending goes on like this? */
    private function checkBudgets(Collection $budgets, Collection $byCategory, Collection $categories, int $daysRemaining): Collection
    {
        return $budgets->map(function ($budget) use ($byCategory, $categories, $daysRemaining) {
            $ids = $categories->where('parent_id', $budget->category_id)->keys()->push($budget->category_id);
            $rows = $byCategory->only($ids->all());
            $limit = $budget->monthly_limit;
            $spent = $rows->sum('spent');
            $projected = $rows->sum('projected');
            $left = max(0, $limit - $spent - $rows->sum('upcoming'));

            return [
                'name' => $categories->get($budget->category_id)?->fullName() ?? 'Category',
                'limit' => $limit,
                'spent' => round($spent, 2),
                'projected' => round($projected, 2),
                'percent' => round($projected / $limit * 100, 1),
                'over_by' => round(max(0, $projected - $limit), 2),
                'safe_daily' => $daysRemaining > 0 ? round($left / $daysRemaining, 2) : null,
                'status' => match (true) {
                    $spent > $limit => 'exceeded',
                    $projected > $limit => 'at-risk',
                    $projected >= $limit * 0.8 => 'watch',
                    default => 'on-track',
                },
            ];
        })->sortByDesc('percent')->values();
    }

    /** Running totals per day for the chart: actual up to today, projected from today on */
    private function dailySeries(Collection $past, Collection $future, Collection $bills, float $velocity, int $daysInMonth, int $daysElapsed): array
    {
        $spentOn = $past->groupBy(fn ($e) => $e->date->day)->map->sum('amount');
        $extraOn = $bills->toBase()->merge($future->toBase())
            ->groupBy(fn ($r) => data_get($r, 'date')->day)->map->sum('amount');

        $series = ['labels' => [], 'actual' => [], 'projected' => []];
        $actual = $extras = 0;
        for ($day = 1; $day <= $daysInMonth; $day++) {
            $actual += $spentOn->get($day, 0);
            $extras += $extraOn->get($day, 0);
            $series['labels'][] = $day;
            $series['actual'][] = $day <= $daysElapsed ? round($actual, 2) : null;
            $series['projected'][] = $day >= $daysElapsed ? round($actual + $velocity * ($day - $daysElapsed) + $extras, 2) : null;
        }

        return $series;
    }
}
