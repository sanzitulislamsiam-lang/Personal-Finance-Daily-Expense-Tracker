@props(['title', 'text' => null])
<div class="page-header">
    <div><h1>{{ $title }}</h1>@if ($text)<p>{{ $text }}</p>@endif</div>
    <div class="actions">{{ $slot }}</div>
</div>
