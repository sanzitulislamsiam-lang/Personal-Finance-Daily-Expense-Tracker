<?php

// R16: monthly summary reports

use App\Http\Controllers\ReportController;
use Illuminate\Support\Facades\Route;

Route::get('reports', [ReportController::class, 'index'])->middleware('pin:analytics')->name('reports');
