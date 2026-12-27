<?php

// R4: expense logging

use App\Http\Controllers\ExpenseController;
use Illuminate\Support\Facades\Route;

Route::resource('expenses', ExpenseController::class)->only(['index', 'store', 'update', 'destroy'])
    ->parameters(['expenses' => 'transaction'])->middleware('pin:transactions');
