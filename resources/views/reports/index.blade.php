@extends('layouts.app')
@section('title', 'Monthly Report')
@section('content')
@php
    $link = fn ($m) => route('reports', ['month' => $m->month, 'year' => $m->year]);
    $change = fn (?float $v) => $v === null ? 'No data for '.$previous->format('F') : ($v > 0 ? '+' : '').$v.'% vs '.$previous->format('F');
    $budgetOf = $budgets->keyBy('category_id');
@endphp
<x-page-header title="Report for {{ $start->format('F Y') }}" text="Income, expense, savings and an automatic health check.">
    <a class="btn icon-only" href="{{ $link($start->subMonth()) }}" aria-label="Previous month"><x-icon name="chevron-left" /></a>
    <a class="btn icon-only" href="{{ $link($start->addMonth()) }}" aria-label="Next month"><x-icon name="chevron-right" /></a>
    <button class="btn" onclick="window.print()"><x-icon name="printer" /> Print</button>
</x-page-header>

<div class="grid">
    <x-stat label="Total income" :money="$totals['income']" :hint="$change($changes['income'])" />
    <x-stat label="Total expense" :money="$totals['expense']" :hint="$change($changes['expense'])" />
    <x-stat label="Net savings" :money="$totals['net']" :tone="$totals['net'] < 0 ? 'negative' : 'positive'" :hint="'Savings rate '.$totals['savings_rate'].'%'" />
    <x-stat label="Average per day" :money="$totals['daily_average']">@if ($totals['largest_expense'])Biggest: <x-money :value="$totals['largest_expense']->amount" />, {{ $totals['largest_expense']->categoryName() }}@endif</x-stat>
</div>

<div class="card">
    <div class="card-head"><div><h2>Financial health</h2><span class="muted small">Based on savings rate, cashflow and budgets</span></div>
        <span class="right"><strong style="font-size:28px">{{ $health['score'] }}</strong><span class="muted">/100</span>
            <span class="badge {{ ['Excellent' => 'good', 'Good' => 'good', 'Fair' => 'warn', 'Needs Attention' => 'bad'][$health['rating']] ?? '' }}">{{ $health['rating'] }}</span></span></div>
    <div class="list">
        @foreach ($health['insights'] as [$kind, $title, $detail])
            <div class="row start"><span class="badge {{ ['positive' => 'good', 'warning' => 'warn'][$kind] ?? 'info' }}"><x-icon :name="['positive' => 'circle-check', 'warning' => 'triangle-alert'][$kind] ?? 'info'" /></span>
                <span><strong>{{ $title }}</strong><div class="muted">{{ $detail }}</div></span></div>
        @endforeach
    </div>
</div>

<div class="card">
    <div class="card-head"><h2>Last 6 months</h2></div>
    <div class="chart" data-chart="bar" data-config="{{ json_encode(['title' => 'Income and expense of the last 6 months', 'labels' => $history->map(fn ($h) => $h['date']->format('M y')), 'series' => [
        ['name' => 'Income', 'color' => 'var(--income)', 'values' => $history->pluck('income')],
        ['name' => 'Expense', 'color' => 'var(--expense)', 'values' => $history->pluck('expense')],
    ]]) }}"></div>
    <div class="table-wrap" style="margin-top:12px"><table>
        <thead><tr><th>Month</th><th class="right">Income</th><th class="right">Expense</th><th class="right">Savings</th><th class="right">Rate</th></tr></thead>
        <tbody>@foreach ($history as $h)
            <tr @class(['selected' => $h['date']->eq($start)])><td><a href="{{ $link($h['date']) }}">{{ $h['date']->format('F Y') }}</a></td>
                <td class="right"><x-money :value="$h['income']" /></td><td class="right"><x-money :value="$h['expense']" /></td><td class="right"><x-money :value="$h['net']" /></td><td class="right num">{{ $h['savings_rate'] }}%</td></tr>
        @endforeach</tbody>
    </table></div>
</div>

<div class="card">
    <div class="card-head"><h2>Expenses and budgets</h2></div>
    @if ($expenses->isEmpty())
        <div class="empty">No expenses in this month.</div>
    @else
        <div class="table-wrap"><table>
            <thead><tr><th>Category</th><th class="right">Spent</th><th class="right">Share</th><th class="right">Budget</th><th>Status</th></tr></thead>
            <tbody>@foreach ($expenses as $row)
                @php $budget = $budgetOf->get($row['category_id']); @endphp
                <tr><td><span class="row start"><span class="dot" style="background: {{ $row['color'] }}"></span> {{ $row['name'] }}</span></td>
                    <td class="right"><x-money :value="$row['amount']" /></td><td class="right num">{{ $row['percentage'] }}%</td>
                    <td class="right">@if ($budget)<x-money :value="$budget->monthly_limit" />@else<span class="muted">none</span>@endif</td>
                    <td>@if ($budget)<span class="badge {{ ['normal' => 'good', 'warning' => 'warn', 'exceeded' => 'bad'][$budget->level] }}">{{ ['normal' => 'Within budget', 'warning' => 'Near limit', 'exceeded' => 'Limit reached'][$budget->level] }} ({{ $budget->percentage }}%)</span>@endif</td></tr>
            @endforeach</tbody>
        </table></div>
    @endif
</div>

<div class="grid two">
    <x-category-breakdown :rows="$incomes" title="Income sources" empty="No income in this month." />
    <div class="card">
        <div class="card-head"><h2>Accounts</h2></div>
        <div class="table-wrap"><table>
            <thead><tr><th>Account</th><th class="right">In</th><th class="right">Out</th><th class="right">Balance now</th></tr></thead>
            <tbody>@foreach ($accounts as $row)
                <tr><td>{{ $row['account']->name }}</td><td class="right"><x-money :value="$row['income']" /></td><td class="right"><x-money :value="$row['expense']" /></td><td class="right"><x-money :value="$row['account']->balance" /></td></tr>
            @endforeach</tbody>
        </table></div>
    </div>
</div>
@endsection
@push('scripts')<script src="{{ asset('js/charts.js') }}?v={{ filemtime(public_path('js/charts.js')) }}"></script>@endpush
