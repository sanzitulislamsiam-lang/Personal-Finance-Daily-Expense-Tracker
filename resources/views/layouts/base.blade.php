<!DOCTYPE html>
<html lang="en" class="dark {{ auth()->user()?->mask_balances ? 'masked' : '' }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title') · FinancePulse</title>
    <link rel="icon" type="image/svg+xml" href="{{ asset('favicon.svg') }}">
    <link rel="stylesheet" href="{{ asset('css/app.css') }}?v={{ filemtime(public_path('css/app.css')) }}">
    <script>
        // Runs before the page is drawn, so the wrong theme or a hidden balance never flashes
        if (localStorage.getItem('appTheme') === 'light') document.documentElement.classList.remove('dark');
        @auth
            const savedMask = sessionStorage.getItem('masked');
            if (savedMask !== null) document.documentElement.classList.toggle('masked', savedMask === '1');
        @else
            sessionStorage.removeItem('masked');
        @endauth
    </script>
</head>
<body data-currency="{{ auth()->user()?->currencySymbol() }}">
    @yield('body')
    <script src="{{ asset('js/app.js') }}?v={{ filemtime(public_path('js/app.js')) }}"></script>
    @stack('scripts')
</body>
</html>
