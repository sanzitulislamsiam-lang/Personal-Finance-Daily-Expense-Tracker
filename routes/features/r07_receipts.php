<?php

// R7: receipt images

use App\Http\Controllers\ReceiptController;
use Illuminate\Support\Facades\Route;

Route::middleware('pin:transactions')->group(function () {
    Route::get('receipts/{transaction}', [ReceiptController::class, 'show'])->name('receipts.show');
    Route::delete('receipts/{transaction}', [ReceiptController::class, 'destroy'])->name('receipts.destroy');
});
