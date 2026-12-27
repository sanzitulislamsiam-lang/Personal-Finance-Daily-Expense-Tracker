<?php

namespace Tests\Feature;

use App\Services\BudgetAlertService;
use Tests\TestCase;

/** R11 */
class BudgetAlertTest extends TestCase
{
    public function test_alert_at_80_and_100_percent(): void
    {
        $user = $this->user();
        $account = $this->account($user, 5000);
        $budget = $user->budgets()->create(['category_id' => $this->category('Groceries')->id, 'monthly_limit' => 1000, 'month' => now()->month, 'year' => now()->year]);
        $this->actingAs($user);
        $spend = fn (float $amount) => app(BudgetAlertService::class)->messageFor($user->transactions()->create([
            'account_id' => $account->id, 'category_id' => $budget->category_id, 'type' => 'Expense', 'amount' => $amount, 'date' => today(), 'time' => '10:00',
        ]));

        $this->assertNull($spend(799.99)); // 79.999% must not be rounded up to 80%
        $this->get('/budgets')->assertDontSee('close to the limit');
        $this->assertStringContainsString('at 80%', $spend(0.01));
        $this->get('/budgets')->assertSee('close to the limit');
        $this->assertStringContainsString('limit reached', $spend(200));
        $this->get('/budgets')->assertSee('limit reached');
    }
}
