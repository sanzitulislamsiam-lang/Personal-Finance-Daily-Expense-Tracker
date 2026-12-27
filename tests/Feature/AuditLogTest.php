<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use LogicException;
use Tests\TestCase;

/** R20 */
class AuditLogTest extends TestCase
{
    public function test_actions_are_recorded_without_values(): void
    {
        $user = $this->user();
        $this->post('/login', ['email' => $user->email, 'password' => 'wrong']);
        $this->assertDatabaseCount('audit_logs', 0);
        $this->post('/login', ['email' => $user->email, 'password' => 'secret123']);

        $this->post('/accounts', ['name' => 'Cash', 'account_type' => 'Cash', 'balance' => 98765]);
        $account = $user->accounts()->first();
        $this->put("/accounts/{$account->id}", ['name' => 'Cash', 'account_type' => 'Cash', 'balance' => 43210]);
        $this->post('/expenses', $this->form($account, 'Groceries', 77.77));
        $this->post('/expenses', $this->form($account, 'Groceries', 9999999)); // refused, so not recorded
        $this->put('/security/pin', ['new_pin' => '4821', 'new_pin_confirmation' => '4821']);
        $this->delete("/accounts/{$account->id}");

        $this->assertSame(
            ['Logged in', 'Created account "Cash"', 'Updated account "Cash"', 'Created expense "Groceries"', 'Created security PIN', 'Deleted account "Cash"'],
            AuditLog::orderBy('id')->pluck('description')->all()
        );
        $this->assertSame(['balance'], AuditLog::where('action', 'UPDATE')->first()->changed_fields);
        $this->assertDoesNotMatchRegularExpression('/98765|43210|77\.77|4821/', AuditLog::all()->makeHidden(['created_at'])->toJson());
    }

    public function test_goals_debts_and_split_bills_are_recorded(): void
    {
        $this->actingAs($this->user());
        $day = today()->toDateString();
        $this->post('/goals', ['name' => 'Trip', 'category' => 'Travel', 'target_amount' => 10]);
        $this->post('/debts', ['type' => 'Lent', 'person_name' => 'Rahim', 'amount' => 10, 'date' => $day]);
        $this->post('/split-bills', ['title' => 'Tea', 'category' => 'Food', 'total_amount' => 10, 'split_method' => 'Equal', 'paid_by' => 'Me', 'date' => $day, 'participants' => [['name' => 'Me', 'is_owner' => 1], ['name' => 'B']]]);
        $this->assertSame(['Goal', 'Debt', 'SplitBill'], AuditLog::orderBy('id')->pluck('entity_type')->all());
    }

    public function test_history_is_private_filterable_and_read_only(): void
    {
        [$me, $other] = [$this->user(), $this->user()];
        $me->auditLogs()->create(['action' => 'CREATE', 'entity_type' => 'Goal', 'description' => 'Created goal "Mine 100%"']);
        $me->auditLogs()->create(['action' => 'DELETE', 'entity_type' => 'Debt', 'description' => 'Deleted record']);
        $other->auditLogs()->create(['action' => 'CREATE', 'entity_type' => 'Goal', 'description' => 'Secret of another user']);
        $this->actingAs($me);

        $this->get('/activity')->assertSee('Mine 100%')->assertSee('Deleted record')->assertDontSee('Secret');
        $this->get('/activity?action=DELETE')->assertDontSee('Mine 100%');
        $this->get('/activity?entity=Goal')->assertDontSee('Deleted record');
        $this->get('/activity?q=mine+100%25')->assertSee('Mine 100%')->assertDontSee('Deleted record');
        $this->get('/activity?from=2000-01-01&to=2000-01-02')->assertSee('No activity matches');
        $this->delete('/activity')->assertStatus(405);

        $this->expectException(LogicException::class);
        AuditLog::first()->update(['description' => 'changed']);
    }
}
