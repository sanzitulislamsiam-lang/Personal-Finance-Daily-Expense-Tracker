@extends('layouts.app')
@section('title', 'Visual Analytics')
@section('content')
<x-page-header title="Financial analytics" text="Where the money goes and how it changes over time." />

@if ($filterError)<div class="alert bad" role="alert">{{ $filterError }} Showing the last 30 days.</div>@endif
<form class="card filters no-print" method="get">
    <label class="field"><span>Period</span><select name="period" data-autosubmit>@foreach (App\Services\AnalyticsService::PERIODS as $key => $label)<option value="{{ $key }}" @selected($period === $key)>{{ $label }}</option>@endforeach</select></label>
    @if ($period === 'custom')
        <label class="field"><span>From</span><input type="date" name="from" value="{{ request('from') }}"></label>
        <label class="field"><span>To</span><input type="date" name="to" value="{{ request('to') }}"></label>
    @endif
    <label class="field"><span>Account</span><select name="account_id" data-autosubmit><option value="">All accounts</option><x-account-options :accounts="$accountList" :selected="request('account_id')" /></select></label>
    <button class="btn">Show</button>
</form>

<div class="grid">
    <x-stat label="Income" :money="$summary['income']" :hint="$summary['income_count'].' record(s)'" />
    <x-stat label="Expense" :money="$summary['expense']" :hint="$summary['expense_count'].' record(s)'" />
    <x-stat label="Net cashflow" :money="$summary['net']" :tone="$summary['net'] < 0 ? 'negative' : 'positive'" :hint="'Savings rate '.$summary['savings_rate'].'%'" />
    <x-stat label="Balance now" :money="$summary['balance']" hint="All active accounts" />
</div>

<div class="card">
    <div class="card-head"><h2>Income and expense over time</h2></div>
    <div class="chart" data-chart="line" data-config="{{ json_encode(['title' => 'Income and expense over time', 'labels' => $trend['labels'], 'series' => [
        ['name' => 'Income', 'color' => 'var(--income)', 'values' => $trend['income']],
        ['name' => 'Expense', 'color' => 'var(--expense)', 'values' => $trend['expense']],
    ]]) }}"></div>
</div>

<div class="grid two">
    <x-category-breakdown :rows="$expenses" title="Expenses by category" empty="No expenses in this period." />
    <x-category-breakdown :rows="$incomes" title="Income by category" empty="No income in this period." />
</div>

<div class="grid two">
    <div class="card">
        <div class="card-head"><h2>Cashflow per account</h2></div>
        @if ($accounts->isEmpty())
            <div class="empty">No account activity in this period.</div>
        @else
            <div class="chart" data-chart="bar" data-config="{{ json_encode(['title' => 'Cashflow per account', 'labels' => $accounts->pluck('name'), 'series' => [
                ['name' => 'Income', 'color' => 'var(--income)', 'values' => $accounts->pluck('income')],
                ['name' => 'Expense', 'color' => 'var(--expense)', 'values' => $accounts->pluck('expense')],
            ]]) }}"></div>
        @endif
    </div>
    <div class="card">
        <div class="card-head"><h2>Biggest expenses</h2></div>
        <div class="list">
            @forelse ($top as $t)
                <div class="row"><span>{{ $t->categoryName() }}<div class="muted small">{{ $t->date->format('j M Y') }}@if ($t->note) · {{ Str::limit($t->note, 60) }}@endif</div></span><strong><x-money :value="$t->amount" /></strong></div>
            @empty
                <div class="empty">No expenses in this period.</div>
            @endforelse
        </div>
    </div>
</div>
@endsection
@push('scripts')<script src="{{ asset('js/charts.js') }}?v={{ filemtime(public_path('js/charts.js')) }}"></script>@endpush
