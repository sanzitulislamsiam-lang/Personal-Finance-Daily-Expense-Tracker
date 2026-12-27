<div class="row-actions">
    <button class="btn icon-only ghost" title="Edit" aria-label="Edit {{ $category->name }}" data-modal="category-modal" data-method="PUT"
        data-url="{{ route('categories.update', $category) }}" data-title="Edit {{ $category->name }}"
        data-values="{{ json_encode(['name' => $category->name, 'type' => $category->type, 'parent_id' => $category->parent_id, 'color' => strtolower($category->color)]) }}"><x-icon name="pencil" /></button>
    <x-delete-button :action="route('categories.destroy', $category)" :confirm="$warning" />
</div>
