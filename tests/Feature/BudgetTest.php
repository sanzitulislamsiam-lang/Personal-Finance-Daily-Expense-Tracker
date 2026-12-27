<?php

namespace Tests\Feature;

use App\Services\BudgetService;
use Tests\TestCase;

/** R10 */
class BudgetTest extends TestCase
{
    public function test_budget_counts_subcategories_and_saving_twice_replaces_the_limit(): void
    {
        $user = $this->user();
        $food = $this->category('Food & Dining');
        $snacks = $user->categories()->create(['name' => 'Snacks', 'type' => 'Expense', 'parent_id' => $food->id]);
        $this->actingAs($user);
        $data = ['category_id' => $food->id, 'month' => now()->month, 'year' => now()->year];
        $this->post('/budgets', $data + ['monthly_limit' => 100]);
        $this->post('/budgets', $data + ['monthly_limit' => 200]);
        $this->assertSame([200.0], $user->budgets()->pluck('monthly_limit')->all());

        $user->transactions()->create(['account_id' => $this->account($user)->id, 'category_id' => $snacks->id, 'type' => 'Expense', 'amount' => 170, 'date' => today(), 'time' => '10:00']);
        $this->assertSame([170.0], app(BudgetService::class)->forMonth($user, now()->month, now()->year)->pluck('spent')->all());
        $this->post('/budgets', $data + ['monthly_limit' => 0])->assertSessionHasErrors('monthly_limit');
        $this->get('/budgets?month=13&year=abc')->assertOk();
    }
}
