<?php

namespace App\Listeners;

use App\Services\AuditLogger;
use Illuminate\Auth\Events\Login;

/** R20: Laravel sends the Login event after every sign-in and calls this class (it finds listeners by itself) */
class RecordLogin
{
    public function __construct(private AuditLogger $logger) {}

    public function handle(Login $event): void
    {
        $this->logger->write($event->user, 'LOGIN', 'Auth', $event->user->id, 'Logged in');
    }
}
