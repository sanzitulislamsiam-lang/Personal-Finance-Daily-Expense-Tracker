@extends('layouts.app')
@section('title', 'Activity Log')
@section('content')
<x-page-header title="Activity history" text="Everything you created, changed or deleted. This log is read-only." />

<form class="card filters" method="get">
    <label class="field"><span>Search</span><input type="search" name="q" value="{{ request('q') }}"></label>
    <label class="field"><span>Action</span><select name="action" data-autosubmit><option value="">All</option>@foreach (App\Models\AuditLog::ACTIONS as $o)<option value="{{ $o }}" @selected(request('action') === $o)>{{ ucfirst(strtolower($o)) }}</option>@endforeach</select></label>
    <label class="field"><span>Type</span><select name="entity" data-autosubmit><option value="">All</option>@foreach (App\Models\AuditLog::ENTITIES as $o)<option value="{{ $o }}" @selected(request('entity') === $o)>{{ Str::headline($o) }}</option>@endforeach</select></label>
    <label class="field"><span>From</span><input type="date" name="from" value="{{ request('from') }}"></label>
    <label class="field"><span>To</span><input type="date" name="to" value="{{ request('to') }}"></label>
    <div class="actions"><button class="btn">Filter</button><a class="btn ghost" href="{{ route('activity') }}">Reset</a></div>
</form>

<div class="card">
    @if ($logs->isEmpty())
        <div class="empty">No activity matches these filters.</div>
    @else
        <div class="table-wrap"><table>
            <thead><tr><th>Time</th><th>Action</th><th>Description</th><th>Changed fields</th></tr></thead>
            <tbody>@foreach ($logs as $log)
                <tr><td class="nowrap">{{ $log->created_at->format('j M Y, H:i') }}</td>
                    <td><span class="badge {{ ['CREATE' => 'good', 'UPDATE' => 'info', 'DELETE' => 'bad'][$log->action] ?? '' }}">{{ ucfirst(strtolower($log->action)) }}</span></td>
                    <td>{{ $log->description }}</td>
                    <td class="muted small">{{ implode(', ', array_map(fn ($f) => str_replace('_', ' ', $f), $log->changed_fields ?? [])) }}</td></tr>
            @endforeach</tbody>
        </table></div>
    @endif
    {{ $logs->links() }}
</div>
@endsection
