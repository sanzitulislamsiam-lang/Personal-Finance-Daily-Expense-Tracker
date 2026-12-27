@extends('layouts.app')
@section('title', 'Savings Goals')
@section('content')
<x-page-header title="Savings goals" text="Set a target and record what you put aside for it.">
    <button class="btn primary" data-modal="goal-modal" data-url="{{ route('goals.store') }}" data-title="New savings goal"><x-icon name="plus" /> New goal</button>
</x-page-header>

<div class="grid">
    <x-stat label="Total saved" :money="$summary['saved']" />
    <x-stat label="Total target" :money="$summary['target']" />
    <x-stat label="Remaining" :money="$summary['remaining']" />
    <x-stat label="Overall progress" :value="$summary['percentage'].'%'" :hint="$summary['completed'].' of '.$goals->count().' goals reached'" />
</div>

@if ($goals->isEmpty())
    <div class="card empty"><h3>No savings goals yet</h3><p>Start with an emergency fund, a trip or a new gadget.</p></div>
@endif
<div class="grid wide">
    @foreach ($goals as $goal)
        <div class="card stack">
            <div class="row">
                <div><h3>{{ $goal->name }}</h3><span class="muted small">{{ $goal->category }}@if ($goal->target_date) · by {{ $goal->target_date->format('j M Y') }}@endif</span></div>
                <div class="row-actions">
                    <button class="btn icon-only ghost" title="Edit" aria-label="Edit" data-modal="goal-modal" data-method="PUT" data-url="{{ route('goals.update', $goal) }}" data-title="Edit goal"
                        data-values="{{ json_encode($goal->only(['name', 'category', 'target_amount', 'notes']) + ['target_date' => $goal->target_date?->toDateString()]) }}"><x-icon name="pencil" /></button>
                    <x-delete-button :action="route('goals.destroy', $goal)" confirm="Delete this goal and its contribution history? Money already taken from accounts is not returned." />
                </div>
            </div>
            <x-progress :value="$goal->percentage()" label="Goal progress" />
            <div class="row">
                <span><x-money :value="$goal->current_amount" /> <span class="muted">of <x-money :value="$goal->target_amount" /></span></span>
                <span class="badge {{ $goal->isCompleted() ? 'good' : 'info' }}">{{ $goal->isCompleted() ? 'Reached' : $goal->percentage().'%' }}</span>
            </div>
            @if ($goal->notes)<p class="muted small">{{ $goal->notes }}</p>@endif
            <button class="btn" data-modal="contribution-modal" data-url="{{ route('goals.contribute', $goal) }}" data-title="Contribute to {{ $goal->name }}"><x-icon name="plus" /> Add contribution</button>
            <details>
                <summary>Contributions ({{ $goal->contributions->count() }})</summary>
                <div class="list">
                    @foreach ($goal->contributions as $c)
                        <div class="row">
                            <span><x-money :value="$c->amount" /><div class="muted small">{{ $c->date->format('j M Y') }}@if ($c->account) · from {{ $c->account->name }}@endif @if ($c->note) · {{ $c->note }}@endif</div></span>
                            <x-delete-button :action="route('goals.contributions.destroy', [$goal, $c->id])" confirm="Remove this contribution? If it came from an account, the money is returned to it." />
                        </div>
                    @endforeach
                </div>
            </details>
        </div>
    @endforeach
</div>

<x-modal id="goal-modal" title="New savings goal" :action="route('goals.store')">
    <label class="field"><span>Goal name</span><input name="name" maxlength="100" placeholder="e.g. Emergency fund" required></label>
    <div class="form-row">
        <label class="field"><span>Target amount</span><input type="number" step="0.01" min="0.01" name="target_amount" required></label>
        <label class="field" data-only="create"><span>Already saved (optional)</span><input type="number" step="0.01" min="0" name="initial_saved"></label>
    </div>
    <div class="form-row">
        <label class="field"><span>Category</span><select name="category">@foreach (App\Models\Goal::CATEGORIES as $c)<option>{{ $c }}</option>@endforeach</select></label>
        <label class="field"><span>Target date (optional)</span><input type="date" name="target_date"></label>
    </div>
    <label class="field"><span>Notes (optional)</span><input name="notes" maxlength="250"></label>
</x-modal>
<x-modal id="contribution-modal" title="Add contribution" submit="Add">
    <div class="form-row">
        <label class="field"><span>Amount</span><input type="number" step="0.01" min="0.01" name="amount" required></label>
        <label class="field"><span>Date</span><input type="date" name="date" value="{{ today()->toDateString() }}" required></label>
    </div>
    <label class="field"><span>Take the money from (optional)</span><select name="account_id"><option value="">Do not change any account</option><x-account-options :accounts="$accounts" /></select></label>
    <label class="field"><span>Note (optional)</span><input name="note" maxlength="200"></label>
</x-modal>
@endsection
