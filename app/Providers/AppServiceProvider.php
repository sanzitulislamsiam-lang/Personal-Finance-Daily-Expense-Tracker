<?php

namespace App\Providers;

use App\Services\PinService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // Show N+1 queries and mistyped attributes as errors while developing
        Model::shouldBeStrict(! $this->app->isProduction());

        // The top bar shows a "Lock now" button while protected sections are open
        View::composer('layouts.app', fn ($view) => $view->with('canLock',
            auth()->user()->locked_sections && app(PinService::class)->isUnlocked()
        ));

        // PHP 8.6 emits E_WARNING when Laravel 12's SessionHandlerInterface classes omit PHP 9.0 methods
        if (PHP_VERSION_ID >= 80600) {
            $previous = set_error_handler(function (int $level, string $message, string $file = '', int $line = 0) use (&$previous) {
                if (
                    ($level & (E_WARNING | E_DEPRECATED))
                    && (str_contains($message, 'SessionHandlerInterface is missing the') || str_contains($message, 'spl_object_hash()'))
                ) {
                    return true;
                }

                return $previous ? $previous($level, $message, $file, $line) : false;
            });
        }
    }
}
