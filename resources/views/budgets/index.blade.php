@extends('layouts.app')
@section('title', 'Monthly Budgets')
@section('content')
@php $link = fn ($m) => route('budgets.index', ['month' => $m->month, 'year' => $m->year]); @endphp
<x-page-header title="Category budgets" text="Set a monthly limit per category. You get an alert at 80% and at 100%.">
    <a class="btn icon-only" href="{{ $link($month->subMonth()) }}" aria-label="Previous month"><x-icon name="chevron-left" /></a>
    <strong>{{ $month->format('F Y') }}</strong>
    <a class="btn icon-only" href="{{ $link($month->addMonth()) }}" aria-label="Next month"><x-icon name="chevron-right" /></a>
    <button class="btn primary" data-modal="budget-modal" data-url="{{ route('budgets.store') }}" data-title="Set category budget"><x-icon name="plus" /> Set budget</button>
</x-page-header>

{{-- R11 --}}
@includeIf('budgets.alerts', ['alerts' => $budgets->where('level', '!=', 'normal')->sortByDesc('percentage')])

<div class="grid">
    <x-stat label="Total budgeted" :money="$summary['limit']" :hint="$budgets->count().' categories'" />
    <x-stat label="Spent" :money="$summary['spent']" />
    <x-stat label="Remaining" :money="$summary['remaining']" :tone="$summary['remaining'] < 0 ? 'negative' : ''" />
</div>

@if ($budgets->isEmpty())
    <div class="card empty"><h3>No budgets for {{ $month->format('F Y') }}</h3><p>Set a limit for categories like Food & Dining or Transportation.</p></div>
@else
    <div class="grid wide">
        @foreach ($budgets as $budget)
            <div class="card stack">
                <div class="row">
                    <h3 class="row start"><span class="dot" style="background: {{ $budget->category->color }}"></span> {{ $budget->category->fullName() }}</h3>
                    <div class="row-actions">
                        <button class="btn icon-only ghost" title="Edit" aria-label="Edit" data-modal="budget-modal" data-method="PUT" data-url="{{ route('budgets.update', $budget) }}" data-title="Edit budget: {{ $budget->category->name }}"
                            data-values="{{ json_encode($budget->only(['monthly_limit', 'notes'])) }}"><x-icon name="pencil" /></button>
                        <x-delete-button :action="route('budgets.destroy', $budget)" confirm="Remove this budget?" />
                    </div>
                </div>
                <x-progress :value="$budget->percentage" :level="$budget->level" label="Budget used" />
                <div class="row">
                    <span><x-money :value="$budget->spent" /> <span class="muted">of <x-money :value="$budget->monthly_limit" /></span></span>
                    <span class="badge {{ ['normal' => 'good', 'warning' => 'warn', 'exceeded' => 'bad'][$budget->level] }}">{{ $budget->percentage }}%</span>
                </div>
                <div class="muted small">{{ $budget->remaining >= 0 ? 'Left' : 'Over by' }}: <x-money :value="abs($budget->remaining)" />@if ($budget->notes) · {{ $budget->notes }}@endif</div>
            </div>
        @endforeach
    </div>
@endif

<x-modal id="budget-modal" title="Set category budget" :action="route('budgets.store')">
    <div class="stack" data-only="create">
        <label class="field"><span>Expense category</span><select name="category_id" required><option value="">Select category…</option><x-category-options :categories="$categories" /></select></label>
        <input type="hidden" name="month" value="{{ $month->month }}"><input type="hidden" name="year" value="{{ $month->year }}">
        <p class="muted small">Money spent in subcategories also counts. If this category already has a budget in {{ $month->format('F Y') }}, its limit is replaced.</p>
    </div>
    <label class="field"><span>Monthly limit</span><input type="number" step="0.01" min="0.01" name="monthly_limit" required></label>
    <label class="field"><span>Notes (optional)</span><input name="notes" maxlength="250"></label>
</x-modal>
@endsection
