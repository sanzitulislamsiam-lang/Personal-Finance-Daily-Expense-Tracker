@extends('layouts.app')
@section('title', 'Lend & Borrow')
@section('content')
<x-page-header title="Lend & borrow tracker" text="Money you lent, money you owe, and every repayment.">
    <button class="btn primary" data-modal="debt-modal" data-url="{{ route('debts.store') }}" data-title="New lend / borrow record"><x-icon name="plus" /> New record</button>
</x-page-header>

<div class="grid">
    <x-stat label="Others owe you" :money="$summary['lent_outstanding']">of <x-money :value="$summary['lent_total']" /> lent</x-stat>
    <x-stat label="You owe" :money="$summary['borrowed_outstanding']">of <x-money :value="$summary['borrowed_total']" /> borrowed</x-stat>
    <x-stat label="Net position" :money="$summary['net']" :tone="$summary['net'] < 0 ? 'negative' : 'positive'" />
    <x-stat label="Overdue" :value="$summary['overdue']" hint="records past their due date" />
</div>

<form class="card filters" method="get">
    <label class="field"><span>Search</span><input type="search" name="q" value="{{ request('q') }}" placeholder="Person, contact, note"></label>
    <label class="field"><span>Type</span><select name="type" data-autosubmit><option value="">All</option>@foreach (App\Models\Debt::TYPES as $o)<option @selected(request('type') === $o)>{{ $o }}</option>@endforeach</select></label>
    <label class="field"><span>Status</span><select name="status" data-autosubmit><option value="">All</option>@foreach ([...App\Models\Debt::STATUSES, 'Overdue'] as $o)<option @selected(request('status') === $o)>{{ $o }}</option>@endforeach</select></label>
    <button class="btn">Filter</button>
</form>

@if ($debts->isEmpty())
    <div class="card empty"><h3>No records found</h3><p>Keep track of money you lent to friends or borrowed from others.</p></div>
@endif
<div class="grid wide">
    @foreach ($debts as $debt)
        <div class="card stack">
            <div class="row">
                <div><h3>{{ $debt->person_name }}</h3><span class="muted small">{{ $debt->contact_info }}</span></div>
                <span class="badge {{ $debt->type === 'Lent' ? 'good' : 'info' }}">{{ $debt->type }}</span>
            </div>
            <x-progress :value="$debt->paid_amount / $debt->amount * 100" label="Repaid" />
            <div class="row">
                <span><x-money :value="$debt->paid_amount" /> <span class="muted">of <x-money :value="$debt->amount" /> repaid</span></span>
                <span class="badge {{ ['Settled' => 'good', 'Partial' => 'warn'][$debt->status] ?? '' }}">{{ $debt->status }}</span>
            </div>
            <div class="muted small">{{ $debt->date->format('j M Y') }}@if ($debt->due_date) · due {{ $debt->due_date->format('j M Y') }}@endif @if ($debt->isOverdue())<span class="badge bad">Overdue</span>@endif @if ($debt->note)<div>{{ $debt->note }}</div>@endif</div>
            <div class="actions">
                @if ($debt->status !== 'Settled')
                    <button class="btn" data-modal="payment-modal" data-url="{{ route('debts.pay', $debt) }}" data-title="{{ $debt->type === 'Lent' ? 'Repayment from' : 'Repayment to' }} {{ $debt->person_name }}"
                        data-values="{{ json_encode(['amount' => $debt->remaining()]) }}">Record payment</button>
                    <form method="post" action="{{ route('debts.pay', $debt) }}" data-confirm="Mark this record as fully settled? No account balance is changed.">@csrf<input type="hidden" name="note" value="Final settlement"><button class="btn"><x-icon name="check" /> Settle</button></form>
                @endif
                <button class="btn icon-only ghost" title="Edit" aria-label="Edit" data-modal="debt-modal" data-method="PUT" data-url="{{ route('debts.update', $debt) }}" data-title="Edit record"
                    data-values="{{ json_encode($debt->only(['type', 'person_name', 'contact_info', 'amount', 'account_id', 'note']) + ['date' => $debt->date->toDateString(), 'due_date' => $debt->due_date?->toDateString()]) }}"><x-icon name="pencil" /></button>
                <x-delete-button :action="route('debts.destroy', $debt)" confirm="Delete this record? Account balances are not changed." />
            </div>
            @if ($debt->payments->isNotEmpty())
                <details><summary>Payments ({{ $debt->payments->count() }})</summary><div class="list">
                    @foreach ($debt->payments as $p)
                        <div class="row"><span>{{ $p->date->format('j M Y') }}<div class="muted small">{{ collect([$p->account?->name, $p->note])->filter()->join(' · ') }}</div></span><x-money :value="$p->amount" /></div>
                    @endforeach
                </div></details>
            @endif
        </div>
    @endforeach
</div>

<x-modal id="debt-modal" title="New lend / borrow record" :action="route('debts.store')">
    <div class="form-row">
        <label class="field"><span>Type</span><select name="type"><option value="Lent">I lent money</option><option value="Borrowed">I borrowed money</option></select></label>
        <label class="field"><span>Amount</span><input type="number" step="0.01" min="0.01" name="amount" required></label>
    </div>
    <div class="form-row">
        <label class="field"><span>Person / source</span><input name="person_name" maxlength="100" placeholder="e.g. Rahim, BRAC loan" required></label>
        <label class="field"><span>Contact (optional)</span><input name="contact_info" maxlength="120" placeholder="Phone or e-mail"></label>
    </div>
    <div class="form-row">
        <label class="field"><span>Date</span><input type="date" name="date" value="{{ today()->toDateString() }}" required></label>
        <label class="field"><span>Due date (optional)</span><input type="date" name="due_date"></label>
    </div>
    <label class="field"><span>Account (optional)</span><select name="account_id"><option value="">No account</option><x-account-options :accounts="$accounts" /></select></label>
    <label class="check" data-only="create"><input type="checkbox" name="move_money" value="1"> Change this account's balance now (lending takes money out, borrowing puts money in)</label>
    <label class="field"><span>Note (optional)</span><textarea name="note" rows="2" maxlength="500"></textarea></label>
</x-modal>
<x-modal id="payment-modal" title="Record payment">
    <div class="form-row">
        <label class="field"><span>Amount</span><input type="number" step="0.01" min="0.01" name="amount" required></label>
        <label class="field"><span>Date</span><input type="date" name="date" value="{{ today()->toDateString() }}" required></label>
    </div>
    <label class="field"><span>Account (optional)</span><select name="account_id"><option value="">No account</option><x-account-options :accounts="$accounts" /></select></label>
    <label class="check"><input type="checkbox" name="move_money" value="1"> Change this account's balance as well</label>
    <label class="field"><span>Note (optional)</span><input name="note" maxlength="200" placeholder="e.g. Paid via bKash"></label>
</x-modal>
@endsection
