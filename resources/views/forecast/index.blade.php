@extends('layouts.app')
@section('title', 'Expense Forecast')
@section('content')
<x-page-header title="Forecast for {{ now()->format('F') }}" text="What you will probably have spent by the end of the month." />

<div class="grid">
    <x-stat label="Projected month end" :money="$f['projected']">Range <x-money :value="$f['low']" /> to <x-money :value="$f['high']" /></x-stat>
    <x-stat label="Spent so far" :money="$f['spent']" :hint="'Day '.$f['days_elapsed'].' of '.$f['days_in_month']" />
    <x-stat label="Daily velocity" :money="$f['velocity']">Last 7 days: <x-money :value="$f['recent_velocity']" /> ({{ $f['trend'] }})</x-stat>
    <x-stat label="Upcoming bills" :money="$f['bills_total']" :hint="$f['bills']->count().' this month'" />
</div>

<div class="card">
    <div class="card-head"><h2>Total spending this month</h2><span class="badge {{ ['high' => 'good', 'medium' => 'info', 'low' => 'warn'][$f['confidence']] }}">{{ ucfirst($f['confidence']) }} confidence</span></div>
    <div class="chart" data-chart="line" data-config="{{ json_encode(['title' => 'Total spending this month, actual and projected', 'labels' => $f['series']['labels'], 'series' => [
        ['name' => 'Actual', 'color' => 'var(--income)', 'values' => $f['series']['actual']],
        ['name' => 'Projected', 'color' => 'var(--expense)', 'values' => $f['series']['projected'], 'dashed' => true],
    ]]) }}"></div>
    <p class="muted small"><strong>How it is calculated:</strong>
        spent so far <x-money :value="$f['spent']" /> + everyday spending <x-money :value="$f['velocity']" /> × {{ $f['days_remaining'] }} remaining day(s)
        + upcoming bills <x-money :value="$f['bills_total']" /> + expenses logged for later dates <x-money :value="$f['future_total']" /> = <x-money :value="$f['projected']" /></p>
</div>

<div class="grid two">
    <div class="card">
        <h2>Budget outlook</h2>
        <div class="list">
            @forelse ($f['budgets'] as $b)
                <div class="row"><span>{{ $b['name'] }}<div class="muted small">Projected <x-money :value="$b['projected']" /> of <x-money :value="$b['limit']" />
                    @if ($b['over_by'] > 0) · over by <x-money :value="$b['over_by']" />@elseif ($b['safe_daily'] !== null) · safe to spend <x-money :value="$b['safe_daily']" /> per day @endif</div></span>
                    <span class="badge {{ ['on-track' => 'good', 'watch' => 'warn', 'at-risk' => 'bad', 'exceeded' => 'bad'][$b['status']] }}">{{ ['on-track' => 'On track', 'watch' => 'Watch', 'at-risk' => 'At risk', 'exceeded' => 'Exceeded'][$b['status']] }}</span></div>
            @empty
                <div class="empty">Set category budgets to see which ones you may exceed.</div>
            @endforelse
        </div>
    </div>
    <div class="card">
        <h2>Upcoming recurring bills</h2>
        <div class="list">
            @forelse ($f['bills'] as $bill)
                <div class="row"><span>{{ $bill['title'] }}<div class="muted small">{{ $bill['due']->format('j M') }} @if ($bill['overdue'])<span class="badge bad">Overdue</span>@endif</div></span><x-money :value="$bill['amount']" /></div>
            @empty
                <div class="empty">No recurring bills left this month.</div>
            @endforelse
        </div>
    </div>
</div>

<div class="card">
    <div class="card-head"><h2>Projection per category</h2></div>
    @if ($f['categories']->isEmpty())
        <div class="empty">Log a few expenses this month to get a forecast.</div>
    @else
        <div class="table-wrap"><table>
            <thead><tr><th>Category</th><th class="right">Spent</th><th class="right">Upcoming</th><th class="right">Projected</th><th class="right">Share</th></tr></thead>
            <tbody>@foreach ($f['categories'] as $c)
                <tr><td><span class="row start"><span class="dot" style="background: {{ $c['color'] }}"></span> {{ $c['name'] }}</span></td><td class="right"><x-money :value="$c['spent']" /></td><td class="right"><x-money :value="$c['upcoming']" /></td><td class="right"><x-money :value="$c['projected']" /></td><td class="right num">{{ $c['share'] }}%</td></tr>
            @endforeach</tbody>
        </table></div>
    @endif
</div>
@endsection
@push('scripts')<script src="{{ asset('js/charts.js') }}?v={{ filemtime(public_path('js/charts.js')) }}"></script>@endpush
