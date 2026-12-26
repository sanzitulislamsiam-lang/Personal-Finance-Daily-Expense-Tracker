@extends('layouts.base')
@section('title', 'Create an account')
@section('body')
<main class="center-page"><div class="card stack">
    <div><h1>Create an account</h1><p class="muted">Personal Finance & Daily Expense Tracker</p></div>
    @include('layouts.messages')
    <form method="post" action="{{ route('register') }}" class="stack">
        @csrf
        <label class="field"><span>Full name</span><input name="name" value="{{ old('name') }}" maxlength="100" autocomplete="name" required autofocus></label>
        <label class="field"><span>Email</span><input type="email" name="email" value="{{ old('email') }}" autocomplete="email" required></label>
        <div class="form-row">
            <label class="field"><span>Password</span><input type="password" name="password" minlength="6" autocomplete="new-password" required></label>
            <label class="field"><span>Repeat password</span><input type="password" name="password_confirmation" autocomplete="new-password" required></label>
        </div>
        <label class="field"><span>Preferred currency</span>
            <select name="preferred_currency">
                <option value="BDT" @selected(old('preferred_currency') === 'BDT')>BDT (Bangladeshi Taka, ৳)</option>
                <option value="USD" @selected(old('preferred_currency') === 'USD')>USD (US Dollar, $)</option>
            </select>
        </label>
        <button class="btn primary">Create account</button>
    </form>
    <p class="muted">Already have an account? <a href="{{ route('login') }}">Sign in</a></p>
</div></main>
@endsection
