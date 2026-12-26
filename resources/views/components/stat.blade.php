{{-- One number with a label. Either :money="..." or value="..." --}}
@props(['label', 'money' => null, 'value' => null, 'hint' => null, 'tone' => ''])
<div class="card stat">
    {{ $label }}
    <strong class="{{ $tone }}">@if ($money !== null)<x-money :value="$money" />@else{{ $value }}@endif</strong>
    <span class="small">{{ $hint ?? $slot }}</span>
</div>
