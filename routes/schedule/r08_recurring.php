<?php

use App\Services\RecurringService;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('app:process-recurring', function (RecurringService $service) {
    $result = $service->processDue();
    $this->info("Recurring transactions: {$result['success']} recorded, {$result['failed']} failed");
})->purpose('R8: create the transactions of recurring schedules that are due');

Schedule::command('app:process-recurring')->hourly();
