{{-- R4 expense page and R5 income page. $type is "Expense" or "Income", $route is "expenses" or "income". --}}
@extends('layouts.app')
@php $isExpense = $type === 'Expense'; @endphp
@section('title', $isExpense ? 'Expenses' : 'Income')
@section('content')
<x-page-header :title="$isExpense ? 'Daily expenses' : 'Income log'"
    :text="$isExpense ? 'Every expense is taken out of the account you paid with.' : 'Every income is added to the account that received it.'">
    <button class="btn primary" data-modal="transaction-modal" data-url="{{ route($route.'.store') }}" data-title="{{ $isExpense ? 'New expense' : 'New income' }}"><x-icon name="plus" /> {{ $isExpense ? 'Log expense' : 'Log income' }}</button>
</x-page-header>

@include('budgets.alerts')

<div class="grid">
    <x-stat :label="$isExpense ? 'Spent today' : 'Received today'" :money="$today" :hint="now()->format('l, j F')" />
    <x-stat label="This month" :money="$thisMonth" :hint="now()->format('F Y')" />
    <x-stat label="Total of this list" :money="$filteredTotal" :hint="$transactions->total().' record(s)'" />
</div>

<form class="card filters no-print" method="get">
    <label class="field"><span>Search</span><input type="search" name="q" value="{{ request('q') }}" placeholder="Note, tag, category…"></label>
    <label class="field"><span>From</span><input type="date" name="from" value="{{ request('from') }}"></label>
    <label class="field"><span>To</span><input type="date" name="to" value="{{ request('to') }}"></label>
    <label class="field"><span>Category</span><select name="category_id"><option value="">All categories</option><x-category-options :categories="$categories" :selected="request('category_id')" /></select></label>
    <label class="field"><span>Account</span><select name="account_id"><option value="">All accounts</option><x-account-options :accounts="$accounts" :selected="request('account_id')" /></select></label>
    <div class="actions"><button class="btn">Filter</button><a class="btn ghost" href="{{ route($route.'.index') }}">Reset</a></div>
</form>

<div class="card">
    @if ($transactions->isEmpty())
        <div class="empty">
            <h3>Nothing here</h3>
            @if ($accounts->isEmpty())
                <p>Add an account first. Every record belongs to an account.</p><a class="btn primary" href="{{ route('accounts.index') }}">Go to accounts</a>
            @else
                <p>No records match your filters, or you have not logged any yet.</p>
            @endif
        </div>
    @else
        <div class="table-wrap"><table>
            <thead><tr><th>Date</th><th>Category</th><th>Account</th><th>Note</th><th class="right">Amount</th><th></th></tr></thead>
            <tbody>
            @foreach ($transactions as $t)
                <tr>
                    <td class="nowrap">{{ $t->date->format('j M Y') }}<div class="muted small">{{ $t->time }}</div></td>
                    <td><span class="row start"><span class="dot" style="background: {{ $t->category->color ?? '#94A3B8' }}"></span> {{ $t->categoryName() }}</span></td>
                    <td>{{ $t->account->name }}<div class="muted small">{{ $t->account->account_type }}</div></td>
                    <td>{{ $t->note }}
                        <div class="actions">@foreach ($t->tags ?? [] as $tag)<span class="badge">{{ $tag }}</span>@endforeach
                        @if ($t->receipt_path)<button class="btn ghost" data-receipt="{{ route('receipts.show', $t) }}"><x-icon name="paperclip" /> Receipt</button>@endif</div>
                    </td>
                    <td class="right {{ $isExpense ? 'negative' : 'positive' }}"><strong><x-money :value="$isExpense ? -$t->amount : $t->amount" sign /></strong></td>
                    <td><div class="row-actions">
                        <button class="btn icon-only ghost" title="Edit" aria-label="Edit" data-modal="transaction-modal" data-method="PUT"
                            data-url="{{ route($route.'.update', $t) }}" data-title="Edit {{ strtolower($type) }}"
                            data-values="{{ json_encode($t->only(['amount', 'account_id', 'category_id', 'time', 'note']) + ['date' => $t->date->toDateString(), 'tags' => implode(', ', $t->tags ?? [])]) }}"><x-icon name="pencil" /></button>
                        <x-delete-button :action="route($route.'.destroy', $t)" confirm="Delete this record? The account balance will be corrected." />
                    </div></td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
    {{ $transactions->links() }}
</div>

<x-modal id="transaction-modal" title="New {{ strtolower($type) }}" :action="route($route.'.store')" files>
    <div class="form-row">
        <label class="field"><span>Amount</span><input type="number" step="0.01" min="0.01" name="amount" placeholder="0.00" required></label>
        <label class="field"><span>{{ $isExpense ? 'Paid from' : 'Received in' }}</span><select name="account_id" required><option value="">Select account…</option><x-account-options :accounts="$accounts" /></select></label>
    </div>
    <label class="field"><span>Category</span><select name="category_id" required><option value="">Select category…</option><x-category-options :categories="$categories" /></select></label>
    <div class="form-row">
        <label class="field"><span>Date</span><input type="date" name="date" value="{{ today()->toDateString() }}" required></label>
        <label class="field"><span>Time</span><input type="time" name="time" value="{{ now()->format('H:i') }}" required></label>
    </div>
    <label class="field"><span>Note (optional)</span><textarea name="note" rows="2" maxlength="500"></textarea></label>
    <label class="field"><span>Tags (optional, separated by commas)</span><input name="tags" maxlength="200" placeholder="e.g. lunch, office"></label>
    <label class="field"><span>Receipt image (optional, JPG / PNG / WEBP, max 5 MB)</span><input type="file" name="receipt" accept="image/jpeg,image/png,image/webp"></label>
</x-modal>
@includeIf('transactions.receipt-modal')
@endsection
