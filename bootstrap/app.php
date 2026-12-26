<?php

use App\Http\Middleware\RequirePin;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias(['pin' => RequirePin::class]);
        $middleware->redirectUsersTo('/accounts');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // PINs must never be put back into the session together with the old form input
        $exceptions->dontFlash(['pin', 'new_pin', 'new_pin_confirmation', 'current_pin', 'remove_pin', 'sections_pin']);
    })->create();
