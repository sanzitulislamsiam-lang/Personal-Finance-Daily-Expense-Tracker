<?php

namespace Tests\Feature;

use Tests\TestCase;

/** R4 */
class ExpenseTest extends TestCase
{
    public function test_expense_validation(): void
    {
        $user = $this->user();
        $account = $this->account($user, 100);
        $this->actingAs($user);

        foreach ([0, -5, 'abc', '1.999'] as $bad) {
            $this->post('/expenses', $this->form($account, 'Groceries', $bad))->assertSessionHasErrors('amount');
        }
        $this->post('/expenses', $this->form($account, 'Groceries', '100.01'))->assertSessionHasErrors('amount'); // not enough money
        $this->post('/expenses', $this->form($account, 'Salary', 10))->assertSessionHasErrors('category_id'); // income category
        $this->assertDatabaseCount('transactions', 0);
        $this->assertSame(100.0, $account->refresh()->balance);

        $this->post('/expenses', $this->form($account, 'Groceries', 100))->assertSessionHasNoErrors(); // boundary
        $this->assertSame(0.0, $account->refresh()->balance);
    }

    public function test_credit_card_may_go_below_zero(): void
    {
        $user = $this->user();
        $card = $this->account($user, 0, 'Credit Card');
        $this->actingAs($user)->post('/expenses', $this->form($card, 'Shopping', 300))->assertSessionHasNoErrors();
        $this->assertSame(-300.0, $card->refresh()->balance);
    }

    public function test_editing_and_deleting_correct_the_balances(): void
    {
        $user = $this->user();
        [$a, $b] = [$this->account($user, 1000), $this->account($user, 200)];
        $t = $this->transaction($user, $a, 'Expense', 300, today()->toDateString(), 'Groceries');
        $this->actingAs($user);

        $this->put("/expenses/{$t->id}", $this->form($a, 'Groceries', 400));
        $this->assertSame(600.0, $a->refresh()->balance);

        $this->put("/expenses/{$t->id}", $this->form($b, 'Groceries', 250))->assertSessionHasErrors('amount');
        $this->assertSame([600.0, 200.0], [$a->refresh()->balance, $b->refresh()->balance]); // nothing half-saved

        $this->put("/expenses/{$t->id}", $this->form($b, 'Groceries', 150));
        $this->assertSame([1000.0, 50.0], [$a->refresh()->balance, $b->refresh()->balance]);

        $this->delete("/expenses/{$t->id}");
        $this->assertSame(200.0, $b->refresh()->balance);
    }

    public function test_other_users_records_cannot_be_used_seen_or_changed(): void
    {
        [$me, $other] = [$this->user(), $this->user()];
        $mine = $this->account($me);
        $theirs = $this->account($other);
        $t = $this->transaction($other, $theirs, 'Expense', 10, today()->toDateString(), 'Groceries');
        $theirCategory = $other->categories()->create(['name' => 'Private', 'type' => 'Expense']);
        $this->actingAs($me);

        $this->put("/accounts/{$theirs->id}", ['name' => 'x', 'account_type' => 'Cash', 'balance' => 0])->assertNotFound();
        $this->delete("/accounts/{$theirs->id}")->assertNotFound();
        $this->put("/expenses/{$t->id}", $this->form($mine, 'Groceries', 1))->assertNotFound();
        $this->delete("/expenses/{$t->id}")->assertNotFound();
        $this->delete("/categories/{$theirCategory->id}")->assertNotFound();
        $this->post('/expenses', $this->form($theirs, 'Groceries', 5))->assertSessionHasErrors('account_id');
        $this->post('/expenses', ['category_id' => $theirCategory->id] + $this->form($mine, 'Groceries', 5))->assertSessionHasErrors('category_id');
        $this->assertSame(990.0, $theirs->refresh()->balance);
    }
}
