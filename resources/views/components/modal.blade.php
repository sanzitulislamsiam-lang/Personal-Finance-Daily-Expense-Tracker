{{-- A form in a pop-up. Open it with <button data-modal="id" data-url="..." data-method="PUT" data-title="..." data-values="{json}"> --}}
@props(['id', 'title', 'action' => '', 'submit' => 'Save', 'wide' => false, 'files' => false])
<dialog id="{{ $id }}" @class(['wide' => $wide])>
    <div class="modal-head">
        <h2 data-modal-title>{{ $title }}</h2>
        <button type="button" class="btn icon-only ghost" data-close aria-label="Close"><x-icon name="x" /></button>
    </div>
    <form class="modal-body" method="post" action="{{ $action }}" @if ($files) enctype="multipart/form-data" @endif>
        @csrf
        <input type="hidden" name="_method" value="POST">
        <input type="hidden" name="_modal" value="{{ $id }}">
        <input type="hidden" name="_url">
        <input type="hidden" name="_title">
        {{ $slot }}
        <div class="modal-foot">
            <button type="button" class="btn" data-close>Cancel</button>
            <button class="btn primary">{{ $submit }}</button>
        </div>
    </form>
</dialog>
