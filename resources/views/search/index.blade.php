@extends('layouts.app')
@section('title', 'Advanced Search')
@section('content')
<x-page-header title="Advanced search" text="Search all expenses and incomes with several filters at once." />

<form class="card stack" method="get">
    <label class="field"><span>Keyword</span><input type="search" name="q" value="{{ request('q') }}" maxlength="100" placeholder="Note, tag, category, account or bank name"></label>
    <div class="filters">
        <label class="field"><span>Type</span><select name="type"><option value="">All</option>@foreach (['Expense', 'Income'] as $o)<option @selected(request('type') === $o)>{{ $o }}</option>@endforeach</select></label>
        <label class="field"><span>From</span><input type="date" name="from" value="{{ request('from') }}"></label>
        <label class="field"><span>To</span><input type="date" name="to" value="{{ request('to') }}"></label>
        <label class="field"><span>Min amount</span><input type="number" step="0.01" min="0" name="min" value="{{ request('min') }}"></label>
        <label class="field"><span>Max amount</span><input type="number" step="0.01" min="0" name="max" value="{{ request('max') }}"></label>
        <label class="field"><span>Category</span><select name="category_id"><option value="">All</option><x-category-options :categories="$categories" :selected="request('category_id')" /></select></label>
        <label class="field"><span>Account</span><select name="account_id"><option value="">All</option><x-account-options :accounts="$accounts" :selected="request('account_id')" /></select></label>
        <label class="field"><span>Sort by</span><select name="sort">@foreach (['date_desc' => 'Newest first', 'date_asc' => 'Oldest first', 'amount_desc' => 'Highest amount', 'amount_asc' => 'Lowest amount'] as $value => $label)<option value="{{ $value }}" @selected(request('sort') === $value)>{{ $label }}</option>@endforeach</select></label>
    </div>
    <div class="row" style="flex-wrap:wrap">
        <div class="actions"><span>Payment type:</span>
            @foreach ($paymentTypes as $p)<label class="check"><input type="checkbox" name="payment_types[]" value="{{ $p }}" @checked(in_array($p, (array) request('payment_types', [])))> {{ $p }}</label>@endforeach
        </div>
        <div class="actions"><button class="btn primary"><x-icon name="search-check" /> Search</button><a class="btn ghost" href="{{ route('search') }}">Reset</a></div>
    </div>
</form>

<div class="grid">
    <x-stat label="Results" :value="$transactions->total()" :hint="$filtersUsed ? $filtersUsed.' filter(s) used' : 'No filters: every transaction'" />
    <x-stat label="Income" :money="$income" />
    <x-stat label="Expense" :money="$expense" />
    <x-stat label="Net" :money="$income - $expense" :tone="$income < $expense ? 'negative' : 'positive'" />
</div>

<div class="card">
    @if ($transactions->isEmpty())
        <div class="empty"><h3>No transactions found</h3><p>Try fewer filters or a different keyword.</p></div>
    @else
        <div class="table-wrap"><table>
            <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Account</th><th>Note</th><th class="right">Amount</th></tr></thead>
            <tbody>
            @foreach ($transactions as $t)
                <tr>
                    <td class="nowrap">{{ $t->date->format('j M Y') }}<div class="muted small">{{ $t->time }}</div></td>
                    <td><span class="badge {{ $t->type === 'Income' ? 'good' : 'bad' }}">{{ $t->type }}</span></td>
                    <td>{{ $t->categoryName() }}</td>
                    <td>{{ $t->account->name }}<div class="muted small">{{ $t->account->account_type }}</div></td>
                    <td>{{ $t->note }} @if ($t->receipt_path)<button class="btn ghost" data-receipt="{{ route('receipts.show', $t) }}"><x-icon name="paperclip" /> Receipt</button>@endif</td>
                    <td class="right {{ $t->type === 'Income' ? 'positive' : 'negative' }}"><strong><x-money :value="$t->balanceEffect()" sign /></strong></td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
    {{ $transactions->links() }}
</div>
@includeIf('transactions.receipt-modal')
@endsection
