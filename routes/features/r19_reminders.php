<?php

// R19: reminders and the notification bell

use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ReminderController;
use Illuminate\Support\Facades\Route;

Route::put('reminders/settings', [ReminderController::class, 'updateSettings'])->name('reminders.settings');
Route::post('reminders/test', [ReminderController::class, 'sendTest'])->name('reminders.test');
Route::patch('reminders/{reminder}/toggle', [ReminderController::class, 'toggle'])->name('reminders.toggle');
Route::post('reminders/{reminder}/paid', [ReminderController::class, 'markPaid'])->name('reminders.paid');
Route::resource('reminders', ReminderController::class)->only(['index', 'store', 'update', 'destroy']);
Route::get('notifications', [NotificationController::class, 'feed'])->name('notifications.feed');
Route::post('notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
