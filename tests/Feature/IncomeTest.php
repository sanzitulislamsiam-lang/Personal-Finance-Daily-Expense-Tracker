<?php

namespace Tests\Feature;

use Tests\TestCase;

/** R5 */
class IncomeTest extends TestCase
{
    public function test_income_raises_the_balance_and_can_be_edited_and_deleted(): void
    {
        $user = $this->user();
        $a = $this->account($user, 1000);
        $this->actingAs($user);
        $this->post('/income', $this->form($a, 'Salary', 0))->assertSessionHasErrors('amount');
        $this->post('/income', $this->form($a, 'Groceries', 500))->assertSessionHasErrors('category_id'); // expense category
        $this->post('/income', $this->form($a, 'Salary', 500))->assertSessionHasNoErrors();
        $this->assertSame(1500.0, $a->refresh()->balance);

        $income = $user->transactions()->first();
        $this->put("/income/{$income->id}", $this->form($a, 'Salary', 700));
        $this->assertSame(1700.0, $a->refresh()->balance);
        $this->put("/expenses/{$income->id}", $this->form($a, 'Groceries', 1))->assertNotFound();
        $this->delete("/income/{$income->id}");
        $this->assertSame(1000.0, $a->refresh()->balance);
    }
}
