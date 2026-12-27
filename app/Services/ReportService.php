<?php

namespace App\Services;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/** R16: monthly report and the financial health score */
class ReportService
{
    public function __construct(private AnalyticsService $analytics, private BudgetService $budgets) {}

    public function monthly(User $user, int $month, int $year): array
    {
        $start = CarbonImmutable::create($year, $month, 1);
        $previousStart = $start->subMonth();

        $transactions = $this->transactions($user, $start);
        $totals = $this->totals($transactions, $start->daysInMonth);
        $previous = $this->totals($this->transactions($user, $previousStart), $previousStart->daysInMonth);

        $changes = [
            'income' => $this->percentChange($totals['income'], $previous['income']),
            'expense' => $this->percentChange($totals['expense'], $previous['expense']),
            'net' => $this->percentChange($totals['net'], $previous['net']),
        ];
        $budgets = $this->budgets->forMonth($user, $month, $year);

        return [
            'start' => $start,
            'previous' => $previousStart,
            'totals' => $totals,
            'changes' => $changes,
            'budgets' => $budgets,
            'health' => $this->health($totals, $budgets, $changes['expense']),
            'expenses' => $this->analytics->byCategory($transactions, 'Expense'),
            'incomes' => $this->analytics->byCategory($transactions, 'Income'),
            'accounts' => $this->accounts($user, $transactions),
        ];
    }

    private function transactions(User $user, CarbonImmutable $start): Collection
    {
        return $user->transactions()->with(['category.parent', 'account'])->between($start, $start->endOfMonth())->get();
    }

    public function totals(Collection $transactions, int $daysInMonth): array
    {
        $summary = $this->analytics->summary($transactions);

        return $summary + [
            'daily_average' => round($summary['expense'] / $daysInMonth, 2),
            'largest_expense' => $transactions->where('type', 'Expense')->sortByDesc('amount')->first(),
        ];
    }

    /** null = there is nothing to compare with */
    public function percentChange(float $current, float $previous): ?float
    {
        if ($previous == 0) {
            return $current == 0 ? 0.0 : null;
        }

        return round(($current - $previous) / abs($previous) * 100, 1);
    }

    /**
     * Health score, 0-100:
     *   savings rate       up to 45 points
     *   positive cashflow  up to 25 points
     *   budgets respected  up to 30 points (20 when no budget is set)
     */
    public function health(array $totals, Collection $budgets, ?float $expenseChange): array
    {
        if ($totals['income'] == 0 && $totals['expense'] == 0) {
            return ['score' => 0, 'rating' => 'No Activity', 'insights' => [
                ['info', 'No transactions recorded', 'Log income or expenses for this month to get a health score.'],
            ]];
        }

        $rate = $totals['savings_rate'];
        [$score, $insights] = match (true) {
            $rate >= 20 => [45, [['positive', 'Strong savings rate', "You saved {$rate}% of your income (benchmark: 20%)."]]],
            $rate >= 10 => [32, [['info', 'Moderate savings progress', "Your savings rate is {$rate}%. Aim for 20% or more."]]],
            $rate > 0 => [18, [['warning', 'Low savings margin', "Only {$rate}% of your income was left this month."]]],
            default => [5, [['warning', 'Nothing was saved', 'You spent as much as, or more than, you earned this month.']]],
        };

        $score += match (true) {
            $totals['net'] > 0 => 25,
            $totals['net'] == 0 => 15,
            default => 0,
        };

        if ($budgets->isEmpty()) {
            $score += 20;
            $insights[] = ['info', 'No monthly budgets set', 'Set category budgets to include them in your health score.'];
        } else {
            $exceeded = $budgets->where('level', 'exceeded');
            $score += (int) round(($budgets->count() - $exceeded->count()) / $budgets->count() * 30);
            $insights[] = $exceeded->isEmpty()
                ? ['positive', 'All budgets respected', "All {$budgets->count()} budgets stayed within the limit."]
                : ['warning', "{$exceeded->count()} budget(s) used up", 'At or over the limit: '.$exceeded->take(3)->map(fn ($b) => $b->category->fullName())->join(', ').'.'];
        }

        if ($expenseChange !== null && $expenseChange <= -5) {
            $insights[] = ['positive', 'Lower monthly spending', 'Expenses went down by '.abs($expenseChange).'% compared to last month.'];
        } elseif ($expenseChange !== null && $expenseChange >= 15) {
            $insights[] = ['warning', 'Spending spike', "Expenses went up by {$expenseChange}% compared to last month."];
        }

        return ['score' => $score, 'insights' => $insights, 'rating' => match (true) {
            $score >= 80 => 'Excellent',
            $score >= 60 => 'Good',
            $score >= 40 => 'Fair',
            default => 'Needs Attention',
        }];
    }

    private function accounts(User $user, Collection $transactions): Collection
    {
        return $user->accounts()->active()->get()->map(function ($account) use ($transactions) {
            $own = $this->analytics->summary($transactions->where('account_id', $account->id));

            return ['account' => $account, 'income' => $own['income'], 'expense' => $own['expense'], 'net' => $own['net']];
        });
    }

    /** One row per month, oldest first */
    public function history(User $user, int $month, int $year, int $months = 6): Collection
    {
        $end = CarbonImmutable::create($year, $month, 1);
        $start = $end->subMonths($months - 1);
        $transactions = $user->transactions()->between($start, $end->endOfMonth())->get()
            ->groupBy(fn ($t) => $t->date->format('Y-m'));

        return collect(range(0, $months - 1))->map(function (int $i) use ($start, $transactions) {
            $date = $start->addMonths($i);

            return ['date' => $date] + $this->analytics->summary($transactions->get($date->format('Y-m'), collect()));
        });
    }
}
