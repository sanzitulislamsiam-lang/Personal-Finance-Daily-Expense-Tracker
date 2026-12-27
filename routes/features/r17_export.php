<?php

// R17: export data

use App\Http\Controllers\ExportController;
use App\Services\ExportService;
use Illuminate\Support\Facades\Route;

Route::middleware('pin:analytics')->group(function () {
    Route::get('export', [ExportController::class, 'index'])->name('export');
    Route::get('export/{format}', [ExportController::class, 'download'])
        ->whereIn('format', ExportService::FORMATS)->name('export.download');
});
