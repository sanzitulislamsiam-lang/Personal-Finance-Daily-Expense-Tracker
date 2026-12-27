<?php

namespace Tests\Feature;

use App\Models\Debt;
use Tests\TestCase;

/** R13 */
class DebtTest extends TestCase
{
    public function test_debt_lifecycle(): void
    {
        $user = $this->user();
        $account = $this->account($user, 1000);
        $this->actingAs($user);
        $lend = ['type' => 'Lent', 'person_name' => 'Rahim', 'amount' => 600, 'date' => today()->toDateString(), 'account_id' => $account->id, 'move_money' => 1];
        $this->post('/debts', ['amount' => 1001] + $lend)->assertSessionHasErrors('account_id');
        $this->assertDatabaseCount('debts', 0);
        $this->post('/debts', $lend)->assertSessionHasNoErrors();
        $this->assertSame(400.0, $account->refresh()->balance);

        $debt = Debt::first();
        $this->post("/debts/{$debt->id}/payments", ['amount' => 600.01])->assertSessionHasErrors('amount');
        $this->post("/debts/{$debt->id}/payments", ['amount' => 200, 'account_id' => $account->id, 'move_money' => 1])->assertSessionHasNoErrors();
        $this->assertSame(['Partial', 600.0], [$debt->refresh()->status, $account->refresh()->balance]);
        $this->put("/debts/{$debt->id}", ['amount' => 100] + $lend)->assertSessionHasErrors('amount');

        $this->post("/debts/{$debt->id}/payments"); // settle
        $this->assertSame(['Settled', 600.0, 600.0], [$debt->refresh()->status, $debt->paid_amount, $account->refresh()->balance]);
        $this->post("/debts/{$debt->id}/payments", ['amount' => 1])->assertSessionHasErrors('amount');

        $this->post('/debts', ['type' => 'Borrowed', 'person_name' => 'Karim', 'due_date' => today()->subDay()->toDateString(), 'date' => today()->subWeek()->toDateString()] + $lend);
        $this->assertSame(1200.0, $account->refresh()->balance);
        $this->get('/debts?status=Overdue')->assertSee('Karim')->assertDontSee('<h3>Rahim', false);
    }
}
