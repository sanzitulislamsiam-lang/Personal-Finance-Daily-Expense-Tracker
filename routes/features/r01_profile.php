<?php

// R1: profile management

use App\Http\Controllers\ProfileController;
use Illuminate\Support\Facades\Route;

Route::controller(ProfileController::class)->prefix('profile')->name('profile.')->group(function () {
    Route::get('/', 'edit')->name('edit');
    Route::put('/', 'update')->name('update');
    Route::put('password', 'updatePassword')->name('password');
    Route::get('avatar', 'avatar')->name('avatar');
});
