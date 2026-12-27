<?php

// R9: predictive expense forecasting

use App\Http\Controllers\ForecastController;
use Illuminate\Support\Facades\Route;

Route::get('forecast', [ForecastController::class, 'index'])->middleware('pin:analytics')->name('forecast');
