<?php

// R13: lend and borrow tracker

use App\Http\Controllers\DebtController;
use Illuminate\Support\Facades\Route;

Route::middleware('pin:debts')->group(function () {
    Route::post('debts/{debt}/payments', [DebtController::class, 'pay'])->name('debts.pay');
    Route::resource('debts', DebtController::class)->only(['index', 'store', 'update', 'destroy']);
});
