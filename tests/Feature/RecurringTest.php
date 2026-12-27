<?php

namespace Tests\Feature;

use App\Models\RecurringTransaction;
use App\Models\User;
use App\Services\RecurringService;
use Carbon\CarbonImmutable;
use Tests\TestCase;

/** R8 */
class RecurringTest extends TestCase
{
    private function schedule(User $user, array $more = []): RecurringTransaction
    {
        return $user->recurringTransactions()->create($more + [
            'title' => 'Rent', 'type' => 'Expense', 'amount' => 100, 'frequency' => 'Monthly', 'account_id' => $this->account($user)->id,
            'category_id' => $this->category('Housing & Rent')->id, 'start_date' => today(), 'next_due_date' => today(), 'auto_process' => true,
        ]);
    }

    public function test_next_date(): void
    {
        $next = fn ($d, $f) => RecurringService::nextDate(CarbonImmutable::parse($d), $f)->toDateString();
        $this->assertSame('2026-02-28', $next('2026-01-31', 'Monthly'));
        $this->assertSame('2027-01-15', $next('2026-12-15', 'Monthly'));
        $this->assertSame('2026-03-01', $next('2026-02-28', 'Daily'));
        $this->assertSame('2026-01-08', $next('2026-01-01', 'Weekly'));
        $this->assertSame('2025-02-28', $next('2024-02-29', 'Yearly'));
    }

    public function test_the_scheduler_runs_a_due_schedule_exactly_once(): void
    {
        $user = $this->user();
        $s = $this->schedule($user);
        $this->schedule($user, ['title' => 'Later', 'next_due_date' => today()->addDay()]);
        $this->schedule($user, ['title' => 'Paused', 'status' => 'Paused']);
        $this->schedule($user, ['title' => 'Manual', 'auto_process' => false]);

        $this->artisan('app:process-recurring')->assertSuccessful();
        $this->artisan('app:process-recurring')->assertSuccessful();

        $this->assertDatabaseCount('transactions', 1);
        $this->assertSame(900.0, $s->account->refresh()->balance);
        $this->assertTrue($s->refresh()->next_due_date->equalTo(today()->addMonthNoOverflow()));
        $this->assertSame('Success', $s->executions()->first()->status);
        $this->assertTrue($user->transactions()->first()->is_recurring);
    }

    public function test_schedule_is_completed_after_its_end_date(): void
    {
        $s = $this->schedule($this->user(), ['end_date' => today()->addDays(5)]);
        app(RecurringService::class)->execute($s);
        $this->assertSame('Completed', $s->refresh()->status);
    }

    public function test_pages_create_pause_execute_delete(): void
    {
        $user = $this->user();
        $account = $this->account($user);
        $this->actingAs($user);
        $data = ['title' => 'Salary', 'type' => 'Income', 'amount' => 500, 'account_id' => $account->id, 'category_id' => $this->category('Salary')->id, 'frequency' => 'Monthly', 'next_due_date' => today()->toDateString()];
        $this->post('/recurring', ['type' => 'Expense'] + $data)->assertSessionHasErrors('category_id');
        $this->post('/recurring', $data)->assertSessionHasNoErrors();
        $s = RecurringTransaction::first();
        $this->assertFalse($s->auto_process); // unticked checkbox

        $this->post("/recurring/{$s->id}/execute");
        $this->assertSame(1500.0, $account->refresh()->balance);
        $this->patch("/recurring/{$s->id}/toggle");
        $this->assertSame('Paused', $s->refresh()->status);
        $this->actingAs($this->user())->delete("/recurring/{$s->id}")->assertNotFound();
        $this->actingAs($user)->delete("/recurring/{$s->id}");
        $this->assertDatabaseCount('recurring_transactions', 0);
        $this->assertDatabaseCount('transactions', 1);
    }
}
