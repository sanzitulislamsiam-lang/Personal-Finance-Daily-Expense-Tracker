@extends('layouts.base')
@section('title', 'Sign in')
@section('body')
<main class="center-page"><div class="card stack">
    <a class="brand" style="padding:0;height:auto" href="{{ route('login') }}"><img src="{{ asset('favicon.svg') }}" alt=""> <span>Finance<b>Pulse</b></span></a>
    <div><h1>Sign in</h1><p class="muted">Personal Finance & Daily Expense Tracker</p></div>
    @include('layouts.messages')
    <form method="post" action="{{ route('login') }}" class="stack">
        @csrf
        <label class="field"><span>Email</span><input type="email" name="email" value="{{ old('email') }}" autocomplete="email" required autofocus></label>
        <label class="field"><span>Password</span><input type="password" name="password" autocomplete="current-password" required></label>
        <label class="check"><input type="checkbox" name="remember" value="1"> Keep me signed in</label>
        <button class="btn primary">Sign in</button>
    </form>
    <p class="muted">No account yet? <a href="{{ route('register') }}">Create one</a></p>
</div></main>
@endsection
