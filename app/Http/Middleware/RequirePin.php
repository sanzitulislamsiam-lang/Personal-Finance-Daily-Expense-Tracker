<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Services\PinService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** R3: shows the PIN page instead of a locked section. Usage in routes: middleware('pin:accounts') */
class RequirePin
{
    public function __construct(private PinService $pins) {}

    public function handle(Request $request, Closure $next, string $section): Response
    {
        if (! $this->pins->isLocked($request->user(), $section)) {
            return $next($request);
        }

        // after unlocking, go back to the page the user wanted (or, for a form, the page it was on)
        session(['pin_return_to' => $request->isMethod('GET') ? $request->fullUrl() : url()->previous()]);

        return response()->view('auth.pin', ['sectionName' => User::LOCKABLE_SECTIONS[$section]], 423);
    }
}
