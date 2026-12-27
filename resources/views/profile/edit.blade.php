@extends('layouts.app')
@section('title', 'Profile & Security')
@section('content')
<x-page-header title="Profile & security" />
<div class="grid two">
    <form class="card stack" method="post" action="{{ route('profile.update') }}" enctype="multipart/form-data">
        @csrf @method('PUT')
        <h2>Profile</h2>
        <div class="row start">
            <span class="avatar large">@if ($user->avatar_path)<img class="avatar large" src="{{ route('profile.avatar') }}?v={{ $user->updated_at->timestamp }}" alt="Your photo">@else{{ $user->initials() }}@endif</span>
            <div class="stack">
                <label class="field"><span>Photo (max 2 MB)</span><input type="file" name="avatar" accept="image/jpeg,image/png,image/webp"></label>
                @if ($user->avatar_path)<label class="check"><input type="checkbox" name="remove_avatar" value="1"> Remove photo</label>@endif
            </div>
        </div>
        <label class="field"><span>Full name</span><input name="name" value="{{ old('name', $user->name) }}" maxlength="100" required></label>
        <label class="field"><span>E-mail</span><input value="{{ $user->email }}" disabled></label>
        <label class="field"><span>Preferred currency</span><select name="preferred_currency"><option value="BDT" @selected($user->preferred_currency === 'BDT')>BDT (৳)</option><option value="USD" @selected($user->preferred_currency === 'USD')>USD ($)</option></select></label>
        <p class="muted small">This changes the symbol only. Saved amounts are not converted.</p>
        <label class="check"><input type="checkbox" name="mask_balances" value="1" @checked($user->mask_balances)> Hide amounts when I sign in (the eye button shows them)</label>
        <div><button class="btn primary">Save profile</button></div>
    </form>

    <div class="stack" style="align-content:start">
        <form class="card stack" method="post" action="{{ route('profile.password') }}">
            @csrf @method('PUT')
            <h2>Change password</h2>
            <label class="field"><span>Current password</span><input type="password" name="current_password" autocomplete="current-password" required></label>
            <div class="form-row">
                <label class="field"><span>New password</span><input type="password" name="password" minlength="6" autocomplete="new-password" required></label>
                <label class="field"><span>Repeat new password</span><input type="password" name="password_confirmation" autocomplete="new-password" required></label>
            </div>
            <div><button class="btn">Change password</button></div>
        </form>

        <div class="card stack">
            <div class="row"><h2>PIN lock</h2><span class="badge {{ $user->hasPin() ? 'good' : '' }}">{{ $user->hasPin() ? 'PIN active' : 'No PIN' }}</span></div>
            @if ($user->hasPin())
                <form method="post" action="{{ route('security.sections') }}" class="stack">
                    @csrf @method('PUT')
                    <fieldset class="stack"><legend>Sections that ask for the PIN</legend>
                        <div class="form-row">@foreach (App\Models\User::LOCKABLE_SECTIONS as $key => $label)<label class="check"><input type="checkbox" name="sections[]" value="{{ $key }}" @checked(in_array($key, $user->locked_sections ?? []))> {{ $label }}</label>@endforeach</div>
                    </fieldset>
                    <div class="row"><input class="pin-input" type="password" name="sections_pin" inputmode="numeric" pattern="\d{4}" maxlength="4" placeholder="PIN" aria-label="Your PIN" autocomplete="off" required><button class="btn primary">Save sections</button></div>
                </form>
            @else
                <p class="muted">Create a 4-digit PIN. After that you can lock sections such as Accounts.</p>
            @endif
            <details @if (! $user->hasPin()) open @endif><summary>{{ $user->hasPin() ? 'Change PIN' : 'Create PIN' }}</summary>
                <form method="post" action="{{ route('security.pin.set') }}" class="stack" style="margin-top:12px">
                    @csrf @method('PUT')
                    <div class="form-row">
                        @if ($user->hasPin())<label class="field"><span>Current PIN</span><input class="pin-input" type="password" name="current_pin" inputmode="numeric" pattern="\d{4}" maxlength="4" autocomplete="off" required></label>@endif
                        <label class="field"><span>New PIN</span><input class="pin-input" type="password" name="new_pin" inputmode="numeric" pattern="\d{4}" maxlength="4" autocomplete="off" required></label>
                        <label class="field"><span>Repeat new PIN</span><input class="pin-input" type="password" name="new_pin_confirmation" inputmode="numeric" pattern="\d{4}" maxlength="4" autocomplete="off" required></label>
                    </div>
                    <div><button class="btn">{{ $user->hasPin() ? 'Change PIN' : 'Create PIN' }}</button></div>
                </form>
            </details>
            @if ($user->hasPin())
                <details><summary>Remove PIN</summary>
                    <form method="post" action="{{ route('security.pin.remove') }}" class="row" style="margin-top:12px">@csrf @method('DELETE')
                        <input class="pin-input" type="password" name="remove_pin" inputmode="numeric" pattern="\d{4}" maxlength="4" placeholder="PIN" aria-label="Your PIN" autocomplete="off" required><button class="btn danger">Remove</button></form>
                </details>
            @endif
        </div>
    </div>
</div>
@endsection
