<?php

// R2: multi-account support

use App\Http\Controllers\AccountController;
use Illuminate\Support\Facades\Route;

Route::resource('accounts', AccountController::class)
    ->only(['index', 'store', 'update', 'destroy'])->middleware('pin:accounts');
