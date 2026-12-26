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
    }
}
