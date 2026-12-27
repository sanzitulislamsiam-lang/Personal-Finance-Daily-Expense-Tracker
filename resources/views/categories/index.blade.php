@extends('layouts.app')
@section('title', 'Categories')
@section('content')
<x-page-header title="Categories & subcategories" text="Built-in categories cannot be changed, but you can add your own subcategories to them.">
    <button class="btn primary" data-modal="category-modal" data-url="{{ route('categories.store') }}" data-title="New {{ strtolower($type) }} category" data-values="{{ json_encode(['type' => $type]) }}"><x-icon name="plus" /> New category</button>
</x-page-header>

<div class="row">
    <div class="actions">
        <a @class(['btn', 'active' => $type === 'Expense']) href="{{ route('categories.index') }}">Expense</a>
        <a @class(['btn', 'active' => $type === 'Income']) href="{{ route('categories.index', ['type' => 'Income']) }}">Income</a>
    </div>
    <span class="muted">{{ $counts['main'] }} categories, {{ $counts['sub'] }} subcategories</span>
</div>

<div class="grid wide">
    @foreach ($parents as $parent)
        <div class="card">
            <div class="row">
                <h3 class="row start"><span class="dot" style="background: {{ $parent->color }}"></span> {{ $parent->name }}</h3>
                @if ($parent->isDefault())
                    <span class="badge">Built-in</span>
                @else
                    @include('categories.buttons', ['category' => $parent, 'warning' => "Delete “{$parent->name}” and all its subcategories? Its budgets are deleted too; old transactions become uncategorized."])
                @endif
            </div>
            <div class="list">
                @foreach ($parent->children as $child)
                    <div class="row">
                        <span class="row start"><span class="dot" style="background: {{ $child->color }}"></span> {{ $child->name }}</span>
                        @include('categories.buttons', ['category' => $child, 'warning' => "Delete “{$child->name}”? Its budgets are deleted too; old transactions become uncategorized."])
                    </div>
                @endforeach
            </div>
            <button class="btn ghost" data-modal="category-modal" data-url="{{ route('categories.store') }}" data-title="New subcategory of {{ $parent->name }}"
                data-values="{{ json_encode(['type' => $type, 'parent_id' => $parent->id, 'color' => strtolower($parent->color)]) }}"><x-icon name="plus" /> Add subcategory</button>
        </div>
    @endforeach
</div>

<x-modal id="category-modal" title="New category" :action="route('categories.store')">
    <input type="hidden" name="type" value="{{ $type }}">
    <label class="field"><span>Name</span><input name="name" maxlength="60" required></label>
    <label class="field"><span>Parent category</span>
        <select name="parent_id"><option value="">None (top level)</option>@foreach ($parents as $parent)<option value="{{ $parent->id }}">{{ $parent->name }}</option>@endforeach</select>
    </label>
    <label class="field"><span>Colour</span><input type="color" name="color" value="#10b981"></label>
</x-modal>
@endsection
