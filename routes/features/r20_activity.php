<?php

// R20: activity history. Read-only: there is no route that changes or deletes a row.

use App\Http\Controllers\AuditLogController;
use Illuminate\Support\Facades\Route;

Route::get('activity', [AuditLogController::class, 'index'])->name('activity');
