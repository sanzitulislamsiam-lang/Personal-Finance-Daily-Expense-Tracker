<?php

// R8: recurring transactions

use App\Http\Controllers\RecurringController;
use Illuminate\Support\Facades\Route;

Route::middleware('pin:transactions')->group(function () {
    Route::post('recurring/process-due', [RecurringController::class, 'processDue'])->name('recurring.process-due');
    Route::patch('recurring/{recurring}/toggle', [RecurringController::class, 'toggle'])->name('recurring.toggle');
    Route::post('recurring/{recurring}/execute', [RecurringController::class, 'execute'])->name('recurring.execute');
    Route::resource('recurring', RecurringController::class)->only(['index', 'store', 'update', 'destroy']);
});
