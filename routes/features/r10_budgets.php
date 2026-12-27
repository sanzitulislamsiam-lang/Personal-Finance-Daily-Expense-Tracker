<?php

// R10: monthly category budgets (the R11 alerts are shown on this page too)

use App\Http\Controllers\BudgetController;
use Illuminate\Support\Facades\Route;

Route::resource('budgets', BudgetController::class)
    ->only(['index', 'store', 'update', 'destroy'])->middleware('pin:budgets');
