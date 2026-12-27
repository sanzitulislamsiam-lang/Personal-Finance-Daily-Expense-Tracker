@extends('layouts.app')
@section('title', 'Split Bills')
@section('content')
<x-page-header title="Split bills" text="Divide a bill equally, by exact amounts or by percentage, and see who still has to pay.">
    <button class="btn primary" data-modal="split-modal" data-url="{{ route('split-bills.store') }}" data-title="New split bill"><x-icon name="plus" /> New split bill</button>
</x-page-header>

<div class="grid">
    <x-stat label="Owed to you" :money="$summary['owed_to_me']" tone="positive" />
    <x-stat label="You owe" :money="$summary['i_owe']" />
    <x-stat label="Net balance" :money="$summary['net']" :tone="$summary['net'] < 0 ? 'negative' : ''" />
    <x-stat label="Open bills" :value="$summary['open']">Total shared: <x-money :value="$summary['volume']" /></x-stat>
</div>

@if ($summary['people']->isNotEmpty())
    <div class="card">
        <h2>Pending balance per person</h2>
        <div class="list">
            @foreach ($summary['people'] as $person)
                <div class="row"><span>{{ $person['name'] }} <span class="muted small">{{ $person['bills'] }} bill(s)</span></span>
                    <span class="{{ $person['net'] >= 0 ? 'positive' : 'negative' }}">{{ $person['net'] >= 0 ? 'owes you' : 'you owe' }} <x-money :value="abs($person['net'])" /></span></div>
            @endforeach
        </div>
    </div>
@endif

<form class="card filters" method="get">
    <label class="field"><span>Search</span><input type="search" name="q" value="{{ request('q') }}" placeholder="Title, category, participant"></label>
    <label class="field"><span>Status</span><select name="status" data-autosubmit><option value="">All</option>@foreach (App\Models\SplitBill::STATUSES as $o)<option @selected(request('status') === $o)>{{ $o }}</option>@endforeach</select></label>
    <button class="btn">Filter</button>
</form>

@if ($bills->isEmpty())
    <div class="card empty"><h3>No split bills found</h3><p>Split a dinner, a trip or the rent with friends.</p></div>
@endif
<div class="grid two">
    @foreach ($bills as $bill)
        <div class="card stack">
            <div class="row">
                <div><h3>{{ $bill->title }}</h3><span class="muted small">{{ $bill->category }} · {{ $bill->date->format('j M Y') }} · paid by {{ $bill->paid_by }}@if ($bill->due_date) · due {{ $bill->due_date->format('j M Y') }}@endif</span></div>
                <div class="right"><strong><x-money :value="$bill->total_amount" /></strong><div class="muted small">{{ $bill->split_method }}</div></div>
            </div>
            <div class="list">
                @foreach ($bill->participants as $p)
                    <div class="row">
                        <span>{{ $p->name }}@if ($p->is_owner) <span class="badge">You</span>@endif<div class="muted small">Share <x-money :value="$p->share_amount" />@if ($p->pending() > 0), pending <x-money :value="$p->pending()" />@endif</div></span>
                        <div class="actions">
                            <span class="badge {{ ['Settled' => 'good', 'Partial' => 'warn'][$p->status] ?? '' }}">{{ $p->status }}</span>
                            @if ($p->pending() > 0)
                                <button class="btn" data-modal="share-modal" data-url="{{ route('split-bills.pay', [$bill, $p->id]) }}" data-title="Payment from {{ $p->name }}" data-values="{{ json_encode(['amount' => $p->pending()]) }}">Pay</button>
                            @endif
                        </div>
                    </div>
                @endforeach
            </div>
            @if ($bill->note)<p class="muted small">{{ $bill->note }}</p>@endif
            <div class="row">
                <span class="badge {{ ['Settled' => 'good', 'Partial' => 'warn'][$bill->status] ?? '' }}">{{ $bill->status }}</span>
                <div class="row-actions">
                    @if ($bill->status !== 'Settled')
                        <form method="post" action="{{ route('split-bills.settle', $bill) }}" data-confirm="Mark every share of this bill as paid?">@csrf @method('PATCH')<button class="btn"><x-icon name="check" /> Settle all</button></form>
                    @endif
                    <button class="btn icon-only ghost" title="Edit" aria-label="Edit" data-modal="split-modal" data-method="PUT" data-url="{{ route('split-bills.update', $bill) }}" data-title="Edit split bill"
                        data-values="{{ json_encode($bill->only(['title', 'category', 'total_amount', 'split_method', 'paid_by', 'account_id', 'note']) + [
                            'date' => $bill->date->toDateString(), 'due_date' => $bill->due_date?->toDateString(),
                            'participants' => $bill->participants->map->only(['name', 'contact_info', 'is_owner', 'share_amount', 'percentage']),
                        ]) }}"><x-icon name="pencil" /></button>
                    <x-delete-button :action="route('split-bills.destroy', $bill)" confirm="Delete “{{ $bill->title }}”?" />
                </div>
            </div>
        </div>
    @endforeach
</div>

<x-modal id="split-modal" title="New split bill" :action="route('split-bills.store')" wide>
    <div class="form-row">
        <label class="field"><span>Title</span><input name="title" maxlength="120" placeholder="e.g. Team dinner" required></label>
        <label class="field"><span>Total amount</span><input type="number" step="0.01" min="0.01" name="total_amount" required></label>
    </div>
    <div class="form-row">
        <label class="field"><span>Split method</span><select name="split_method"><option value="Equal">Equal</option><option value="Exact">Exact amounts</option><option value="Percentage">Percentage</option></select></label>
        <label class="field"><span>Paid by</span><select name="paid_by"><option value="Me">Me</option></select></label>
        <label class="field"><span>Category</span><input name="category" value="Shared Expense" maxlength="60" required></label>
    </div>
    <fieldset class="stack">
        <legend>Participants</legend>
        <div id="participants" class="stack"></div>
        <div class="row"><button type="button" class="btn" id="add-participant"><x-icon name="user-plus" /> Add person</button><span id="split-check" class="small" role="status"></span></div>
    </fieldset>
    <template id="participant-row">
        <div class="participant">
            <input data-field="name" maxlength="80" placeholder="Name" aria-label="Name" required>
            <input data-field="contact_info" data-role="contact" maxlength="120" placeholder="Contact (optional)" aria-label="Contact">
            <input data-role="share" type="number" step="0.01" min="0" aria-label="Share">
            <button type="button" class="btn icon-only ghost" data-remove aria-label="Remove person"><x-icon name="x" /></button>
            <input type="hidden" data-field="is_owner">
        </div>
    </template>
    <div class="form-row">
        <label class="field"><span>Date</span><input type="date" name="date" value="{{ today()->toDateString() }}" required></label>
        <label class="field"><span>Due date (optional)</span><input type="date" name="due_date"></label>
        <label class="field"><span>Account (optional)</span><select name="account_id"><option value="">No account</option><x-account-options :accounts="$accounts" /></select></label>
    </div>
    <label class="check" data-only="create"><input type="checkbox" name="log_as_expense" value="1"> I paid from this account: also save the full amount as an expense</label>
    <label class="field"><span>Note (optional)</span><input name="note" maxlength="500"></label>
</x-modal>
<x-modal id="share-modal" title="Record payment">
    <label class="field"><span>Amount</span><input type="number" step="0.01" min="0.01" name="amount" required></label>
</x-modal>
@endsection
@push('scripts')<script src="{{ asset('js/split-bill.js') }}?v={{ filemtime(public_path('js/split-bill.js')) }}"></script>@endpush
