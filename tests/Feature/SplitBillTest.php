<?php

namespace Tests\Feature;

use App\Models\SplitBill;
use Tests\TestCase;

/** R18 */
class SplitBillTest extends TestCase
{
    private function bill(array $more = []): array
    {
        return $more + [
            'title' => 'Dinner', 'category' => 'Food', 'total_amount' => 100, 'split_method' => 'Equal', 'paid_by' => 'Me', 'date' => today()->toDateString(),
            'participants' => [['name' => 'Me', 'is_owner' => 1], ['name' => 'Nadia', 'is_owner' => 0], ['name' => 'Tarek', 'is_owner' => 0]],
        ];
    }

    public function test_split_bill_payments_and_status(): void
    {
        $user = $this->user();
        $account = $this->account($user, 1000);
        $this->actingAs($user);
        $this->post('/split-bills', $this->bill(['account_id' => $account->id, 'log_as_expense' => 1]))->assertSessionHasNoErrors();
        $this->assertSame(900.0, $account->refresh()->balance);

        $bill = SplitBill::first();
        [$me, $nadia, $tarek] = $bill->participants;
        $this->assertSame([33.34, 33.33, 33.33], [$me->share_amount, $nadia->share_amount, $tarek->share_amount]);
        $this->assertSame(['Settled', 'Pending', 'Pending'], [$me->status, $nadia->status, $bill->status]);

        $this->post("/split-bills/{$bill->id}/participants/{$nadia->id}/pay", ['amount' => 33.34])->assertSessionHasErrors('amount');
        $this->post("/split-bills/{$bill->id}/participants/{$nadia->id}/pay", ['amount' => 10]);
        $this->assertSame('Partial', $bill->refresh()->status);

        // an edit keeps what Nadia already paid
        $this->put("/split-bills/{$bill->id}", $this->bill(['total_amount' => 300]))->assertSessionHasNoErrors();
        $this->assertSame(10.0, $bill->participants()->where('name', 'Nadia')->first()->paid_amount);

        $this->patch("/split-bills/{$bill->id}/settle");
        $this->assertSame('Settled', $bill->refresh()->status);
    }

    public function test_split_bill_paid_by_somebody_else(): void
    {
        $user = $this->user();
        $this->actingAs($user);
        $this->post('/split-bills', $this->bill());
        $bill = SplitBill::first();

        // the payer is corrected to Nadia: now I am the one who owes money
        $this->put("/split-bills/{$bill->id}", $this->bill(['paid_by' => 'Nadia']));
        $status = $bill->participants()->pluck('status', 'name');
        $this->assertSame(['Pending', 'Settled'], [$status['Me'], $status['Nadia']]);
        $this->get('/split-bills')->assertSee('you owe');

        $this->post('/split-bills', $this->bill(['paid_by' => 'Stranger']))->assertSessionHasErrors('paid_by');
        $this->post('/split-bills', $this->bill(['participants' => [['name' => 'Me', 'is_owner' => 1]]]))->assertSessionHasErrors('participants');
    }
}
