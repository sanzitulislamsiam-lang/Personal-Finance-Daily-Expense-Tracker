@extends('layouts.app')
@section('title', $sectionName)
@section('content')
<div class="card stack" style="width:min(400px,100%);margin:48px auto;text-align:center">
    <div><h1>Section locked</h1><p class="muted">Enter your 4-digit PIN to open {{ $sectionName }}.</p></div>
    <form method="post" action="{{ route('security.unlock') }}" class="stack">
        @csrf
        <label class="field"><span>PIN</span>
            <input class="pin-input" type="password" name="pin" inputmode="numeric" pattern="\d{4}" maxlength="4" autocomplete="off" required autofocus>
        </label>
        <button class="btn primary"><x-icon name="lock" /> Unlock</button>
    </form>
    <p class="muted small">Locked sections stay open for {{ App\Services\PinService::UNLOCK_MINUTES }} minutes. You can lock them earlier with "Lock now".</p>
</div>
@endsection
