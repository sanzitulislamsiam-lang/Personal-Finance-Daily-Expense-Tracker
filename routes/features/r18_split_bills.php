<?php

// R18: split bills

use App\Http\Controllers\SplitBillController;
use Illuminate\Support\Facades\Route;

Route::middleware('pin:transactions')->group(function () {
    Route::patch('split-bills/{split_bill}/settle', [SplitBillController::class, 'settle'])->name('split-bills.settle');
    Route::post('split-bills/{split_bill}/participants/{participant}/pay', [SplitBillController::class, 'pay'])
        ->whereNumber('participant')->name('split-bills.pay');
    Route::resource('split-bills', SplitBillController::class)->only(['index', 'store', 'update', 'destroy']);
});
