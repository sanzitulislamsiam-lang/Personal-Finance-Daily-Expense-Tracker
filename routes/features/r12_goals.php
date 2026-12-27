<?php

// R12: savings goals

use App\Http\Controllers\GoalController;
use Illuminate\Support\Facades\Route;

Route::middleware('pin:goals')->group(function () {
    Route::post('goals/{goal}/contributions', [GoalController::class, 'contribute'])->name('goals.contribute');
    Route::delete('goals/{goal}/contributions/{contribution}', [GoalController::class, 'removeContribution'])
        ->whereNumber('contribution')->name('goals.contributions.destroy');
    Route::resource('goals', GoalController::class)->only(['index', 'store', 'update', 'destroy']);
});
