<?php

namespace App\Services;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/** R14: numbers behind the charts on the analytics page */
class AnalyticsService
{
    public const PERIODS = [
        '7d' => 'Last 7 days',
        '30d' => 'Last 30 days',
        'month' => 'This month',
        '90d' => 'Last 90 days',
        '6m' => 'Last 6 months',
        '1y' => 'Last 12 months',
        'all' => 'All time',
        'custom' => 'Custom range',
    ];

    /** @return array{0: ?CarbonImmutable, 1: CarbonImmutable} first and last day */
    public function range(string $period, ?string $from = null, ?string $to = null): array
    {
        $today = CarbonImmutable::today();

        return match ($period) {
            '7d' => [$today->subDays(6), $today],
            '90d' => [$today->subDays(89), $today],
            '6m' => [$today->startOfMonth()->subMonths(5), $today],
            '1y' => [$today->startOfMonth()->subMonths(11), $today],
            'month' => [$today->startOfMonth(), $today],
            'all' => [null, $today],
            'custom' => [$from ? CarbonImmutable::parse($from) : null, $to ? CarbonImmutable::parse($to) : $today],
            default => [$today->subDays(29), $today],
        };
    }

    public function dashboard(User $user, string $period, ?string $from, ?string $to, ?int $accountId): array
    {
        [$start, $end] = $this->range($period, $from, $to);

        $transactions = $user->transactions()->with(['category.parent', 'account'])
            ->between($start, $end)
            ->when($accountId, fn ($q) => $q->where('account_id', $accountId))
            ->orderBy('date')->get();

        return [
            'summary' => $this->summary($transactions) + ['balance' => $user->accounts()->active()->sum('balance')],
            'expenses' => $this->byCategory($transactions, 'Expense'),
            'incomes' => $this->byCategory($transactions, 'Income'),
            'trend' => $this->trend($transactions, $start, $end),
            'accounts' => $this->byAccount($transactions),
            'top' => $transactions->where('type', 'Expense')->sortByDesc('amount')->take(5)->values(),
        ];
    }

    public function summary(Collection $transactions): array
    {
        $income = round($transactions->where('type', 'Income')->sum('amount'), 2);
        $expense = round($transactions->where('type', 'Expense')->sum('amount'), 2);
        $net = round($income - $expense, 2);

        return [
            'income' => $income,
            'expense' => $expense,
            'net' => $net,
            'savings_rate' => $income > 0 ? round($net / $income * 100, 1) : 0,
            'income_count' => $transactions->where('type', 'Income')->count(),
            'expense_count' => $transactions->where('type', 'Expense')->count(),
        ];
    }

    /** Totals per category for the pie chart, biggest first */
    public function byCategory(Collection $transactions, string $type): Collection
    {
        $rows = $transactions->where('type', $type);
        $total = $rows->sum('amount');

        return $rows->groupBy('category_id')->map(fn (Collection $group, $id) => [
            'category_id' => $id ?: null,
            'name' => $group->first()->categoryName(),
            'color' => $group->first()->category?->color ?? '#94A3B8',
            'amount' => round($group->sum('amount'), 2),
            'count' => $group->count(),
            'percentage' => $total > 0 ? round($group->sum('amount') / $total * 100, 1) : 0,
        ])->sortByDesc('amount')->values();
    }

    /** Income and expense per day, or per month when the range is longer than 92 days */
    public function trend(Collection $transactions, ?CarbonImmutable $start, CarbonImmutable $end): array
    {
        $start ??= $transactions->min('date')?->toImmutable() ?? $end;
        $monthly = $start->diffInDays($end) > 92;
        [$key, $label] = $monthly ? ['Y-m', 'M y'] : ['Y-m-d', 'j M'];

        // start with every day/month at zero so the line has no gaps
        $buckets = [];
        for ($d = $monthly ? $start->startOfMonth() : $start; $d->lte($end); $d = $monthly ? $d->addMonth() : $d->addDay()) {
            $buckets[$d->format($key)] = ['label' => $d->format($label), 'Income' => 0, 'Expense' => 0];
        }
        foreach ($transactions as $t) {
            $buckets[$t->date->format($key)][$t->type] += $t->amount;
        }

        $column = fn (string $name) => array_map(fn ($v) => round($v, 2), array_column($buckets, $name));

        return [
            'labels' => array_column($buckets, 'label'),
            'income' => $column('Income'),
            'expense' => $column('Expense'),
        ];
    }

    public function byAccount(Collection $transactions): Collection
    {
        return $transactions->groupBy('account_id')->map(fn (Collection $group) => [
            'name' => $group->first()->account->name,
            'income' => round($group->where('type', 'Income')->sum('amount'), 2),
            'expense' => round($group->where('type', 'Expense')->sum('amount'), 2),
        ])->values();
    }
}
