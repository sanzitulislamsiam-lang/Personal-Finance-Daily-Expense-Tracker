<?php

use App\Services\ReminderService;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('app:send-reminders', function (ReminderService $service) {
    $sent = $service->run();
    $this->info("Reminders sent: {$sent['daily']} daily, {$sent['bills']} bill");
})->purpose('R19: send daily logging and bill reminders that are due');

Schedule::command('app:send-reminders')->everyMinute();
