@extends('layouts.app')
@section('title', 'Export Data')
@section('content')
@php $filterable = in_array($dataset, ['transactions', 'summary']); @endphp
<x-page-header title="Export data" text="Download your records as CSV (opens in Excel), PDF or JSON." />

<form class="card filters" method="get">
    <label class="field"><span>Data</span><select name="dataset" data-autosubmit>@foreach (App\Services\ExportService::DATASETS as $key => $label)<option value="{{ $key }}" @selected($dataset === $key)>{{ $label }}</option>@endforeach</select></label>
    @if ($filterable)
        <label class="field"><span>Type</span><select name="type" data-autosubmit><option value="">Income and expense</option>@foreach (['Expense', 'Income'] as $o)<option @selected(request('type') === $o)>{{ $o }}</option>@endforeach</select></label>
        <label class="field"><span>From</span><input type="date" name="from" value="{{ request('from') }}"></label>
        <label class="field"><span>To</span><input type="date" name="to" value="{{ request('to') }}"></label>
    @endif
    <button class="btn">Update preview</button>
</form>

<div class="card">
    <div class="card-head"><div><h2>{{ $data['title'] }}</h2><span class="muted small">{{ count($data['rows']) }} row(s)</span></div>
        <div class="actions">@foreach (App\Services\ExportService::FORMATS as $format)
            <a class="btn {{ $loop->first ? 'primary' : '' }}" href="{{ route('export.download', ['format' => $format, 'dataset' => $dataset] + request()->only('type', 'from', 'to')) }}"><x-icon name="download" /> {{ strtoupper($format) }}</a>
        @endforeach</div></div>
    <div class="grid" style="margin-bottom:16px">@foreach ($data['totals'] as $label => $amount)<div><span class="muted">{{ $label }}</span><br><strong><x-money :value="$amount" /></strong></div>@endforeach</div>
    @if (count($data['rows']) === 0)
        <div class="empty">Nothing to export for this selection.</div>
    @else
        <div class="table-wrap"><table>
            <thead><tr>@foreach ($data['headings'] as $h)<th>{{ $h }}</th>@endforeach</tr></thead>
            <tbody>@foreach (collect($data['rows'])->take(5) as $row)<tr>@foreach ($row as $cell)<td>@if (is_float($cell) && $data['headings'][$loop->index] !== 'Progress (%)')<x-money :value="$cell" />@else{{ $cell }}@endif</td>@endforeach</tr>@endforeach</tbody>
        </table></div>
        @if (count($data['rows']) > 5)<p class="muted small" style="margin-top:32px">Only the first 5 rows are shown here. The file has all {{ count($data['rows']) }}.</p>@endif
    @endif
</div>
@endsection
