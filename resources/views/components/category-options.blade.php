@props(['categories', 'selected' => null])
@foreach ($categories as $category)
    <option value="{{ $category->id }}" data-type="{{ $category->type }}" @selected($selected == $category->id)>{{ $category->parent_id ? '— ' : '' }}{{ $category->name }}</option>
@endforeach
