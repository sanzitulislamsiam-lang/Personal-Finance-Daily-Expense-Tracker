<?php

namespace Tests\Feature;

use App\Mail\ReminderMail;
use App\Models\User;
use App\Services\ReminderService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** R19 */
class ReminderTest extends TestCase
{
    private function runAt(string $time): array
    {
        return app(ReminderService::class)->run(CarbonImmutable::parse($time, 'Asia/Dhaka'));
    }

    private function bill(User $user, string $due, string $repeat = 'none')
    {
        return $user->reminders()->create(['title' => 'Rent', 'amount' => 500, 'due_date' => $due, 'due_day' => (int) substr($due, 8), 'repeat' => $repeat]);
    }

    public function test_daily_reminder_goes_out_once_in_its_time_window(): void
    {
        Mail::fake();
        $this->user(['daily_log_reminder' => true, 'daily_log_time' => '20:00', 'email_enabled' => true]);
        $this->assertSame(0, $this->runAt('2026-05-01 19:59')['daily']);
        $this->assertSame(1, $this->runAt('2026-05-01 20:00')['daily']);
        $this->assertSame(0, $this->runAt('2026-05-01 20:01')['daily']); // same day: not again
        $this->assertSame(0, $this->runAt('2026-05-02 20:05')['daily']); // too late
        $this->assertSame(1, $this->runAt('2026-05-02 20:04')['daily']);
        Mail::assertSent(ReminderMail::class, 2);
    }

    public function test_the_users_own_time_zone_is_used(): void
    {
        $this->user(['daily_log_reminder' => true, 'daily_log_time' => '20:00', 'timezone' => 'Europe/London']);
        $this->assertSame(0, $this->runAt('2026-01-10 20:00')['daily']);
        $this->assertSame(1, $this->runAt('2026-01-11 02:00')['daily']); // 20:00 in London
    }

    public function test_bill_reminder_two_days_before_and_on_the_day(): void
    {
        $user = $this->user();
        $this->bill($user, '2026-05-10');
        $this->assertSame(0, $this->runAt('2026-05-08 08:59')['bills']);
        $this->assertSame(1, $this->runAt('2026-05-08 09:00')['bills']);
        $this->assertSame(0, $this->runAt('2026-05-08 10:00')['bills']);
        $this->assertSame(0, $this->runAt('2026-05-09 10:00')['bills']);
        $this->assertSame(1, $this->runAt('2026-05-10 23:00')['bills']);
        $this->assertSame(0, $this->runAt('2026-05-11 10:00')['bills']);
        $this->assertSame(['Bill due in 2 day(s): Rent', 'Bill due today: Rent'], $user->appNotifications()->orderBy('id')->pluck('title')->all());
    }

    public function test_monthly_bills_keep_their_day(): void
    {
        $bill = $this->bill($this->user(), '2026-01-31', 'monthly');
        $this->runAt('2026-02-01 00:10');
        $this->assertSame('2026-02-28', $bill->refresh()->due_date->toDateString());
        app(ReminderService::class)->markPaid($bill);
        $this->assertSame('2026-03-31', $bill->refresh()->due_date->toDateString());
    }

    public function test_channels(): void
    {
        Mail::fake();
        $service = app(ReminderService::class);
        $this->assertNull($service->sendTest($this->user(['push_enabled' => false])));

        $mailOnly = $this->user(['push_enabled' => false, 'email_enabled' => true]);
        $this->assertSame('sent', $service->sendTest($mailOnly)->email_status);
        $this->actingAs($mailOnly)->getJson('/notifications')->assertJson(['unread' => 0, 'items' => []]);
    }

    public function test_a_broken_mail_server_is_recorded_and_does_not_crash(): void
    {
        Mail::shouldReceive('to->send')->andThrow(new \RuntimeException('no connection'));
        $user = $this->user(['email_enabled' => true]);
        $this->actingAs($user)->post('/reminders/test')->assertSessionHas('error');
        $this->assertSame('failed', $user->appNotifications()->first()->email_status);
    }

    public function test_the_email_escapes_html(): void
    {
        $html = (new ReminderMail('<script>x</script>', 'a & b'))->render();
        $this->assertStringNotContainsString('<script>', $html);
    }

    public function test_pages_and_bell(): void
    {
        $user = $this->user();
        $this->actingAs($user);
        $this->post('/reminders', ['title' => 'Gas', 'due_date' => '2026-02-30', 'repeat' => 'none'])->assertSessionHasErrors('due_date');
        $this->post('/reminders', ['title' => 'Gas', 'due_date' => today()->toDateString(), 'repeat' => 'none'])->assertSessionHasNoErrors();
        $bill = $user->reminders()->first();
        $this->post("/reminders/{$bill->id}/paid");
        $this->assertFalse($bill->refresh()->is_active);

        $this->put('/reminders/settings', ['daily_log_time' => '25:00', 'bill_notify_days_before' => 31, 'timezone' => 'Mars'])->assertSessionHasErrors(['daily_log_time', 'bill_notify_days_before', 'timezone']);
        $this->put('/reminders/settings', ['push_enabled' => 1, 'daily_log_reminder' => 1, 'daily_log_time' => '21:30', 'bill_notify_days_before' => 5, 'timezone' => 'Asia/Dhaka'])->assertSessionHasNoErrors();
        $this->assertSame([true, false, '21:30'], [$user->refresh()->daily_log_reminder, $user->bill_reminders, $user->daily_log_time]);

        $this->post('/reminders/test');
        $this->getJson('/notifications')->assertJson(['unread' => 1]);
        $this->post('/notifications/read-all');
        $this->getJson('/notifications')->assertJson(['unread' => 0]);
        $this->actingAs($this->user())->delete("/reminders/{$bill->id}")->assertNotFound();
    }
}
