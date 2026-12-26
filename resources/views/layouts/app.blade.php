@extends('layouts.base')

@php
    $menu = [
        'Overview' => [['accounts.index', 'Accounts', 'credit-card']],
        'Transactions' => [
            ['expenses.index', 'Expenses', 'trending-down'],
            ['income.index', 'Income', 'trending-up'],
            ['recurring.index', 'Recurring', 'repeat'],
            ['split-bills.index', 'Split Bills', 'users'],
            ['search', 'Search', 'search-check'],
            ['categories.index', 'Categories', 'folder-tree'],
        ],
        'Planning' => [
            ['budgets.index', 'Budgets', 'target'],
            ['goals.index', 'Goals', 'piggy-bank'],
            ['debts.index', 'Lend & Borrow', 'arrow-left-right'],
            ['reminders.index', 'Reminders', 'bell-ring'],
        ],
        'Insights' => [
            ['analytics', 'Analytics', 'chart-column'],
            ['reports', 'Reports', 'file-text'],
            ['forecast', 'Forecast', 'chart-line'],
            ['export', 'Export Data', 'download'],
        ],
        'Account' => [
            ['activity', 'Activity Log', 'history'],
            ['profile.edit', 'Profile & Security', 'user'],
        ],
    ];
    $user = auth()->user();
@endphp

@section('body')
<div class="shell">
    <nav class="sidebar" aria-label="Main menu">
        <a class="brand" href="{{ url('/') }}"><img src="{{ asset('favicon.svg') }}" alt=""> <span>Finance<b>Pulse</b></span></a>
        @foreach ($menu as $group => $links)
            @continue(! array_filter($links, fn ($link) => Route::has($link[0])))
            <div class="nav-group">
                <span>{{ $group }}</span>
                @foreach ($links as [$name, $label, $icon])
                    @continue(! Route::has($name)) {{-- feature not added to the project yet --}}
                    <a href="{{ route($name) }}" @if (request()->routeIs($name)) class="active" aria-current="page" @endif>
                        <x-icon :name="$icon" /> {{ $label }}
                    </a>
                @endforeach
            </div>
        @endforeach
    </nav>

    <div class="main">
        <header class="topbar">
            <button id="menu-button" class="btn icon-only menu-button" aria-label="Open menu"><x-icon name="menu" /></button>
            <strong>@yield('title')</strong>
            <span class="spacer"></span>

            @if ($canLock)
                <form method="post" action="{{ route('security.lock') }}">@csrf
                    <button class="btn" title="Lock protected sections"><x-icon name="lock" /> <span class="lock-text">Lock now</span></button>
                </form>
            @endif
            <button id="theme-button" class="btn icon-only" title="Light / dark mode" aria-label="Switch light and dark mode"><x-icon name="sun" /></button>
            <button data-toggle-mask class="btn icon-only" title="Show / hide amounts" aria-label="Show or hide amounts"><x-icon name="eye" /></button>

            @if (Route::has('notifications.feed'))
            <div class="bell" data-feed="{{ route('notifications.feed') }}">
                <button class="btn icon-only" title="Notifications" aria-label="Notifications"><x-icon name="bell" /><span class="count" hidden></span></button>
                <div class="bell-panel" hidden>
                    <div class="row"><h3>Notifications</h3>
                        <form method="post" action="{{ route('notifications.read-all') }}">@csrf<button class="btn ghost">Mark all read</button></form>
                    </div>
                    <div class="items list"></div>
                </div>
            </div>
            @endif

            <a class="avatar" href="{{ url('profile') }}" title="{{ $user->name }}" aria-label="Your profile">
                @if ($user->avatar_path)<img class="avatar" src="{{ route('profile.avatar') }}?v={{ $user->updated_at->timestamp }}" alt="">@else{{ $user->initials() }}@endif
            </a>
            <span class="user-name"><strong>{{ $user->name }}</strong> <span class="badge good">{{ $user->preferred_currency }}</span></span>
            <form method="post" action="{{ route('logout') }}">@csrf
                <button class="btn icon-only ghost" title="Sign out" aria-label="Sign out"><x-icon name="log-out" /></button>
            </form>
        </header>

        <main class="content">
            @include('layouts.messages')
            @yield('content')
        </main>
    </div>
</div>
@endsection
