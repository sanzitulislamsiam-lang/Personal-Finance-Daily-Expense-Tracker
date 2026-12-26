@props(['action', 'confirm', 'label' => 'Delete'])
<form method="post" action="{{ $action }}" data-confirm="{{ $confirm }}">
    @csrf @method('DELETE')
    <button class="btn icon-only ghost danger" title="{{ $label }}" aria-label="{{ $label }}"><x-icon name="trash-2" /></button>
</form>
