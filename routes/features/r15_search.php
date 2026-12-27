<?php

// R15: advanced search and filter

use App\Http\Controllers\SearchController;
use Illuminate\Support\Facades\Route;

Route::get('search', [SearchController::class, 'index'])->middleware('pin:transactions')->name('search');
