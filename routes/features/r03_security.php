<?php

// R3: PIN and section locks

use App\Http\Controllers\SecurityController;
use Illuminate\Support\Facades\Route;

Route::controller(SecurityController::class)->prefix('security')->name('security.')->group(function () {
    Route::put('pin', 'setPin')->name('pin.set');
    Route::delete('pin', 'removePin')->name('pin.remove');
    Route::put('sections', 'updateSections')->name('sections');
    Route::post('unlock', 'unlock')->name('unlock');
    Route::post('lock', 'lockNow')->name('lock');
});
