<?php

// R14: visual analytics

use App\Http\Controllers\AnalyticsController;
use Illuminate\Support\Facades\Route;

Route::get('analytics', [AnalyticsController::class, 'index'])->middleware('pin:analytics')->name('analytics');
