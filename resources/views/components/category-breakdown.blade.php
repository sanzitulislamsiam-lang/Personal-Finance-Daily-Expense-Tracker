{{-- R14 / R16: pie chart plus the same numbers as a list. Everything after the 7 biggest is drawn as "Other". --}}
@props(['rows', 'title', 'empty'])
@php
    $chart = $rows->take(7)->map(fn ($r) => ['name' => $r['name'], 'color' => $r['color'], 'amount' => $r['amount']]);
    if ($rows->count() > 7) {
        $chart->push(['name' => 'Other', 'color' => '#94A3B8', 'amount' => $rows->skip(7)->sum('amount')]);
    }
@endphp
<div class="card">
    <div class="card-head"><h2>{{ $title }}</h2></div>
    @if ($rows->isEmpty())
        <div class="empty">{{ $empty }}</div>
    @else
        <div class="donut-layout">
            <div class="chart" data-chart="donut" data-config="{{ json_encode(['title' => $title, 'items' => $chart]) }}"></div>
            <div class="list">
                @foreach ($rows as $row)
                    <div class="row">
                        <span class="row start"><span class="dot" style="background: {{ $row['color'] }}"></span> {{ $row['name'] }}</span>
                        <span class="right"><x-money :value="$row['amount']" /> <span class="muted small">{{ $row['percentage'] }}%</span></span>
                    </div>
                @endforeach
            </div>
        </div>
    @endif
</div>
