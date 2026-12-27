<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
    @page { margin: 34px 34px 46px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9px; color: #0f172a; }
    h1 { font-size: 17px; margin: 0; } h1 span { color: #047857; }
    .meta { color: #475569; margin: 4px 0 12px; }
    .totals { margin-bottom: 12px; } .totals td { padding: 0 24px 0 0; border: 0; } .totals b { font-size: 11px; }
    table.rows { width: 100%; border-collapse: collapse; }
    .rows th { background: #047857; color: #fff; text-align: left; padding: 6px; }
    .rows td { padding: 5px 6px; border-bottom: 1px solid #e2e8f0; }
    .number { text-align: right !important; white-space: nowrap; }
    tr { page-break-inside: avoid; }
</style></head><body>
    <h1>FinancePulse <span>{{ $title }}</span></h1>
    <p class="meta">{{ $user->name }} · amounts in {{ $user->preferred_currency }} · {{ count($rows) }} row(s) · created {{ now()->format('j M Y, H:i') }}</p>
    <table class="totals"><tr>@foreach ($totals as $label => $amount)<td>{{ $label }}<br><b>{{ number_format($amount, 2) }}</b></td>@endforeach</tr></table>
    <table class="rows">
        <thead><tr>@foreach ($headings as $h)<th>{{ $h }}</th>@endforeach</tr></thead>
        <tbody>
        @forelse ($rows as $row)
            <tr>@foreach ($row as $cell)<td @if (is_float($cell)) class="number" @endif>{{ is_float($cell) ? number_format($cell, 2) : $cell }}</td>@endforeach</tr>
        @empty
            <tr><td colspan="{{ count($headings) }}">No records.</td></tr>
        @endforelse
        </tbody>
    </table>
</body></html>
