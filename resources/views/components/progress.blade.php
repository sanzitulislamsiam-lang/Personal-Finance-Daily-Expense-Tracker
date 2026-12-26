@props(['value', 'level' => 'normal', 'label' => 'Progress'])
<div @class(['progress', 'warn' => $level === 'warning', 'bad' => $level === 'exceeded']) role="progressbar" aria-label="{{ $label }}" aria-valuenow="{{ $value }}" aria-valuemin="0" aria-valuemax="100">
    <span style="width: {{ min(100, max(0, $value)) }}%"></span>
</div>
