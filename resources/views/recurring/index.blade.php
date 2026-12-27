@extends('layouts.app')
@section('title', 'Recurring Transactions')
@section('content')
<x-page-header title="Recurring transactions" text="Rent, subscriptions, salary: recorded automatically on their due date.">
    <form method="post" action="{{ route('recurring.process-due') }}">@csrf<button class="btn"><x-icon name="refresh-cw" /> Process due now</button></form>
    <button class="btn primary" data-modal="recurring-modal" data-url="{{ route('recurring.store') }}" data-title="New schedule"><x-icon name="plus" /> New schedule</button>
</x-page-header>

<div class="grid">
    <x-stat label="Going out per month" :money="$metrics['monthly_expense']" hint="Active expenses, converted to a month" />
    <x-stat label="Coming in per month" :money="$metrics['monthly_income']" hint="Active incomes, converted to a month" />
    <x-stat label="Active schedules" :value="$metrics['active']" :hint="'of '.$metrics['total'].' in total'" />
    <x-stat label="Due within 7 days" :value="$metrics['due_soon']" />
</div>

<form class="card filters" method="get">
    <label class="field"><span>Search</span><input type="search" name="q" value="{{ request('q') }}"></label>
    @foreach (['type' => ['Expense', 'Income'], 'status' => ['Active', 'Paused', 'Completed'], 'frequency' => App\Models\RecurringTransaction::FREQUENCIES] as $name => $options)
        <label class="field"><span>{{ ucfirst($name) }}</span><select name="{{ $name }}" data-autosubmit><option value="">All</option>@foreach ($options as $o)<option @selected(request($name) === $o)>{{ $o }}</option>@endforeach</select></label>
    @endforeach
    <button class="btn">Filter</button>
</form>

<div class="card">
    @if ($schedules->isEmpty())
        <div class="empty"><h3>No schedules found</h3><p>Create one for your rent, internet bill, Netflix or salary.</p></div>
    @else
        <div class="table-wrap"><table>
            <thead><tr><th>Schedule</th><th>Category / account</th><th>Next due</th><th class="right">Amount</th><th>Status</th><th></th></tr></thead>
            <tbody>
            @foreach ($schedules as $s)
                <tr>
                    <td><strong>{{ $s->title }}</strong><div class="muted small">{{ $s->frequency }}{{ $s->auto_process ? ', automatic' : ', manual' }}</div></td>
                    <td>{{ $s->category?->fullName() ?? 'Uncategorized' }}<div class="muted small">{{ $s->account->name }}</div></td>
                    <td class="nowrap">@if ($s->status === 'Completed')<span class="muted">Finished</span>@else{{ $s->next_due_date->format('j M Y') }}@if ($s->next_due_date->lt(today()) && $s->status === 'Active') <span class="badge bad">Overdue</span>@endif @endif</td>
                    <td class="right {{ $s->type === 'Expense' ? 'negative' : 'positive' }}"><x-money :value="$s->type === 'Expense' ? -$s->amount : $s->amount" sign /></td>
                    <td><span class="badge {{ ['Active' => 'good', 'Paused' => 'warn'][$s->status] ?? '' }}">{{ $s->status }}</span></td>
                    <td><div class="row-actions">
                        @if ($s->status !== 'Completed')
                            <form method="post" action="{{ route('recurring.execute', $s) }}" data-confirm="Record “{{ $s->title }}” now and move its due date forward?">@csrf<button class="btn icon-only ghost" title="Run now" aria-label="Run now"><x-icon name="play" /></button></form>
                            <form method="post" action="{{ route('recurring.toggle', $s) }}">@csrf @method('PATCH')<button class="btn icon-only ghost" title="{{ $s->status === 'Active' ? 'Pause' : 'Resume' }}" aria-label="{{ $s->status === 'Active' ? 'Pause' : 'Resume' }}"><x-icon :name="$s->status === 'Active' ? 'pause' : 'repeat'" /></button></form>
                        @endif
                        <button class="btn icon-only ghost" title="History" aria-label="History" data-modal="history-{{ $s->id }}"><x-icon name="history" /></button>
                        <button class="btn icon-only ghost" title="Edit" aria-label="Edit" data-modal="recurring-modal" data-method="PUT" data-url="{{ route('recurring.update', $s) }}" data-title="Edit schedule"
                            data-values="{{ json_encode($s->only(['title', 'type', 'amount', 'account_id', 'category_id', 'frequency', 'auto_process', 'note']) + ['next_due_date' => $s->next_due_date->toDateString(), 'end_date' => $s->end_date?->toDateString()]) }}"><x-icon name="pencil" /></button>
                        <x-delete-button :action="route('recurring.destroy', $s)" confirm="Delete schedule “{{ $s->title }}”?" />
                    </div></td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
</div>

@foreach ($schedules as $s)
    <dialog id="history-{{ $s->id }}">
        <div class="modal-head"><h2>History: {{ $s->title }}</h2><button type="button" class="btn icon-only ghost" data-close aria-label="Close"><x-icon name="x" /></button></div>
        <div class="modal-body list">
            @forelse ($s->executions as $run)
                <div class="row"><span>{{ $run->created_at->format('j M Y, H:i') }}<div class="muted small">{{ $run->message }}</div></span>
                    <span class="right"><x-money :value="$run->amount" /> <span class="badge {{ $run->status === 'Success' ? 'good' : 'bad' }}">{{ $run->status }}</span></span></div>
            @empty
                <p class="muted">This schedule has not run yet.</p>
            @endforelse
        </div>
    </dialog>
@endforeach

<x-modal id="recurring-modal" title="New schedule" :action="route('recurring.store')">
    <label class="field"><span>Title</span><input name="title" maxlength="100" placeholder="e.g. House rent" required></label>
    <div class="form-row">
        <label class="field"><span>Type</span><select name="type"><option>Expense</option><option>Income</option></select></label>
        <label class="field"><span>Amount</span><input type="number" step="0.01" min="0.01" name="amount" required></label>
    </div>
    <div class="form-row">
        <label class="field"><span>Category</span><select name="category_id" data-filter-categories required><option value="">Select category…</option><x-category-options :categories="$categories" /></select></label>
        <label class="field"><span>Account</span><select name="account_id" required><option value="">Select account…</option><x-account-options :accounts="$accounts" /></select></label>
    </div>
    <div class="form-row">
        <label class="field"><span>Repeats</span><select name="frequency">@foreach (App\Models\RecurringTransaction::FREQUENCIES as $f)<option @selected($f === 'Monthly')>{{ $f }}</option>@endforeach</select></label>
        <label class="field"><span>Next due date</span><input type="date" name="next_due_date" value="{{ today()->toDateString() }}" required></label>
        <label class="field"><span>End date (optional)</span><input type="date" name="end_date"></label>
    </div>
    <label class="check"><input type="checkbox" name="auto_process" value="1" checked> Record it automatically on the due date</label>
    <label class="field"><span>Note (optional)</span><input name="note" maxlength="300"></label>
</x-modal>
@endsection
