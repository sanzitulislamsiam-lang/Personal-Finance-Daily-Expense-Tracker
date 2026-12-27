<?php

namespace App\Services;

use App\Mail\ReminderMail;
use App\Models\AppNotification;
use App\Models\Reminder;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

/** R19: decides which reminders are due and delivers them (bell and / or e-mail) */
class ReminderService
{
    public const BILL_HOUR = 9; // bill reminders go out from 09:00 in the user's time zone
    public const DAILY_WINDOW_MINUTES = 5; // the daily reminder may be up to 5 minutes late

    /** Called every minute by the scheduler (see routes/console.php) */
    public function run(?CarbonImmutable $now = null): array
    {
        $now ??= CarbonImmutable::now();
        $sent = ['daily' => 0, 'bills' => 0];

        $users = User::where('email_enabled', true)->orWhere('push_enabled', true)->lazyById();
        foreach ($users as $user) {
            try {
                $local = $now->setTimezone($user->timezone);
                $sent['daily'] += (int) $this->remindDaily($user, $local);
                $sent['bills'] += $this->remindBills($user, $local);
            } catch (Throwable $e) { // one user's problem must not stop everybody else's reminders
                report($e);
            }
        }

        return $sent;
    }

    private function remindDaily(User $user, CarbonImmutable $local): bool
    {
        if (! $user->daily_log_reminder) {
            return false;
        }
        $minutesLate = $local->setTimeFromTimeString($user->daily_log_time)->diffInMinutes($local);
        if ($minutesLate < 0 || $minutesLate >= self::DAILY_WINDOW_MINUTES) {
            return false;
        }

        return (bool) $this->deliver($user, 'daily_log', 'Time to log your expenses',
            "Don't forget to record today's income and expenses so your budget stays accurate.",
            'daily:'.$local->toDateString());
    }

    private function remindBills(User $user, CarbonImmutable $local): int
    {
        $sent = 0;
        // calendar dates are compared as plain dates, so time zones cannot shift them
        $today = CarbonImmutable::parse($local->toDateString());

        foreach ($user->reminders()->where('is_active', true)->get() as $bill) {
            if ($bill->repeat === 'monthly' && $bill->due_date->lt($today)) {
                $bill->update(['due_date' => self::nextOccurrence($bill->due_day, $today)]);
            }
            if (! $user->bill_reminders || $local->hour < self::BILL_HOUR) {
                continue;
            }

            $daysLeft = (int) $today->diffInDays($bill->due_date);
            $isDueToday = $daysLeft === 0;
            if (! $isDueToday && ($daysLeft < 0 || $daysLeft !== $user->bill_notify_days_before)) {
                continue;
            }

            $amount = $bill->amount > 0 ? ' (amount: '.number_format($bill->amount, 2).')' : '';
            $date = $bill->due_date->toDateString();
            $sent += (int) (bool) $this->deliver($user, 'bill_due',
                $isDueToday ? "Bill due today: {$bill->title}" : "Bill due in {$daysLeft} day(s): {$bill->title}",
                $isDueToday ? "\"{$bill->title}\" is due today{$amount}." : "\"{$bill->title}\" is due on {$date}{$amount}.",
                "bill:{$bill->id}:{$date}:{$daysLeft}", $bill);
        }

        return $sent;
    }

    /**
     * Saves the notification and sends the e-mail.
     * Returns null if both channels are off, or if this reminder was already sent: the unique
     * (user_id, dedupe_key) index refuses a second row.
     */
    public function deliver(User $user, string $type, string $title, string $message, string $key, ?Reminder $bill = null): ?AppNotification
    {
        if (! $user->email_enabled && ! $user->push_enabled) {
            return null;
        }

        try {
            $notification = $user->appNotifications()->create([
                'reminder_id' => $bill?->id,
                'type' => $type,
                'title' => $title,
                'message' => $message,
                'in_app' => $user->push_enabled,
                'email_status' => 'not_requested',
                'dedupe_key' => $key,
            ]);
        } catch (UniqueConstraintViolationException) {
            return null;
        }

        if ($user->email_enabled) {
            try {
                Mail::to($user->email)->send(new ReminderMail($title, $message));
                $notification->update(['email_status' => 'sent']);
            } catch (Throwable $e) {
                report($e);
                $notification->update(['email_status' => 'failed']);
            }
        }

        return $notification;
    }

    public function sendTest(User $user): ?AppNotification
    {
        return $this->deliver($user, 'test', 'Test reminder',
            'This is a test reminder from your Finance Tracker. Everything is working!', 'test:'.Str::uuid());
    }

    /** Monthly bill: move to next month. One-time bill: switch the reminder off. */
    public function markPaid(Reminder $bill): void
    {
        if ($bill->repeat === 'monthly') {
            $nextMonth = $bill->due_date->toImmutable()->startOfMonth()->addMonth();
            $bill->update(['due_date' => self::onDay($nextMonth, $bill->due_day)]);
        } else {
            $bill->update(['is_active' => false]);
        }
    }

    /** First date from $today on that falls on $day */
    public static function nextOccurrence(int $day, CarbonImmutable $today): CarbonImmutable
    {
        $date = self::onDay($today, $day);

        return $date->gte($today) ? $date : self::onDay($today->startOfMonth()->addMonth(), $day);
    }

    /** Day 31 in a shorter month becomes its last day (31 Jan -> 28 Feb -> 31 Mar) */
    public static function onDay(CarbonImmutable $month, int $day): CarbonImmutable
    {
        return $month->startOfDay()->setDay(min($day, $month->daysInMonth));
    }
}
