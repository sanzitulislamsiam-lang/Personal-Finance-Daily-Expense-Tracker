@extends('layouts.app')
@section('title', 'Reminders')
@section('content')
<x-page-header title="Automated reminders" text="Reminders for daily logging and for bills, in the app and by e-mail.">
    <form method="post" action="{{ route('reminders.test') }}">@csrf<button class="btn"><x-icon name="send" /> Send test reminder</button></form>
    <button class="btn primary" data-modal="reminder-modal" data-url="{{ route('reminders.store') }}" data-title="New bill reminder"><x-icon name="plus" /> New bill</button>
</x-page-header>

<div class="card">
    <h2>Bills</h2>
    @if ($bills->isEmpty())
        <div class="empty">No bills yet. Add one and you will be reminded before it is due.</div>
    @else
        <div class="list">
            @foreach ($bills as $bill)
                @php $days = (int) $today->diffInDays($bill->due_date); @endphp
                <div class="row">
                    <span><strong>{{ $bill->title }}</strong> @if ($bill->amount > 0)<x-money :value="$bill->amount" />@endif
                        <div class="muted small">{{ $bill->due_date->format('j M Y') }} · {{ $bill->repeat === 'monthly' ? 'every month' : 'one time' }}@if ($bill->notes) · {{ $bill->notes }}@endif</div></span>
                    <div class="actions">
                        @if (! $bill->is_active)<span class="badge">Off</span>
                        @elseif ($days < 0)<span class="badge bad">{{ -$days }} day(s) late</span>
                        @elseif ($days === 0)<span class="badge warn">Due today</span>
                        @else<span class="badge info">In {{ $days }} day(s)</span>@endif
                        @if ($bill->is_active)<form method="post" action="{{ route('reminders.paid', $bill) }}">@csrf<button class="btn"><x-icon name="check" /> Paid</button></form>@endif
                        <form method="post" action="{{ route('reminders.toggle', $bill) }}">@csrf @method('PATCH')<button class="btn icon-only ghost" title="{{ $bill->is_active ? 'Pause' : 'Switch on' }}" aria-label="{{ $bill->is_active ? 'Pause' : 'Switch on' }}"><x-icon :name="$bill->is_active ? 'pause' : 'play'" /></button></form>
                        <button class="btn icon-only ghost" title="Edit" aria-label="Edit" data-modal="reminder-modal" data-method="PUT" data-url="{{ route('reminders.update', $bill) }}" data-title="Edit bill reminder"
                            data-values="{{ json_encode($bill->only(['title', 'amount', 'repeat', 'notes']) + ['due_date' => $bill->due_date->toDateString()]) }}"><x-icon name="pencil" /></button>
                        <x-delete-button :action="route('reminders.destroy', $bill)" confirm="Delete this reminder?" />
                    </div>
                </div>
            @endforeach
        </div>
    @endif
</div>

<form class="card stack" method="post" action="{{ route('reminders.settings') }}">
    @csrf @method('PUT')
    <h2>Settings</h2>
    <div class="grid two">
        <div class="stack">
            <label class="check"><input type="checkbox" name="push_enabled" value="1" @checked($user->push_enabled)> Notifications in the app (bell)</label>
            <label class="check"><input type="checkbox" name="email_enabled" value="1" @checked($user->email_enabled)> E-mail to {{ $user->email }}</label>
            <label class="check"><input type="checkbox" name="daily_log_reminder" value="1" @checked($user->daily_log_reminder)> Remind me every day to log my expenses</label>
            <label class="check"><input type="checkbox" name="bill_reminders" value="1" @checked($user->bill_reminders)> Remind me of bills (from 09:00)</label>
        </div>
        <div class="stack">
            <label class="field"><span>Time of the daily reminder</span><input type="time" name="daily_log_time" value="{{ $user->daily_log_time }}" required></label>
            <label class="field"><span>Days before a bill is due</span><input type="number" min="0" max="30" name="bill_notify_days_before" value="{{ $user->bill_notify_days_before }}" required></label>
            <label class="field"><span>Time zone</span><select name="timezone">@foreach ($timezones as $zone)<option @selected($user->timezone === $zone)>{{ $zone }}</option>@endforeach</select></label>
        </div>
    </div>
    <div class="actions"><button class="btn primary">Save settings</button><button type="button" class="btn" id="browser-notifications">Allow browser pop-ups</button></div>
</form>

<x-modal id="reminder-modal" title="New bill reminder" :action="route('reminders.store')">
    <label class="field"><span>Bill</span><input name="title" maxlength="100" placeholder="e.g. House rent" required></label>
    <div class="form-row">
        <label class="field"><span>Amount (optional)</span><input type="number" step="0.01" min="0" name="amount"></label>
        <label class="field"><span>Due date</span><input type="date" name="due_date" required></label>
        <label class="field"><span>Repeat</span><select name="repeat"><option value="none">One time</option><option value="monthly">Every month</option></select></label>
    </div>
    <label class="field"><span>Notes (optional)</span><input name="notes" maxlength="300"></label>
</x-modal>
@endsection
