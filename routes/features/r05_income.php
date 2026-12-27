<?php

// R5: income logging

use App\Http\Controllers\IncomeController;
use Illuminate\Support\Facades\Route;

Route::resource('income', IncomeController::class)->only(['index', 'store', 'update', 'destroy'])
    ->parameters(['income' => 'transaction'])->middleware('pin:transactions');
