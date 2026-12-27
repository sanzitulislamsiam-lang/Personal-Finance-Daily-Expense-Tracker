<?php

namespace Tests\Feature;

use Tests\TestCase;

/** R2 */
class AccountTest extends TestCase
{
    public function test_account_create_update_and_soft_delete(): void
    {
        $user = $this->user();
        $this->actingAs($user);
        $this->post('/accounts', ['name' => 'bKash', 'account_type' => 'Mobile Wallet', 'balance' => '500.50'])->assertSessionHasNoErrors();
        $account = $user->accounts()->first();
        $this->assertSame(500.5, $account->balance);
        $this->post('/accounts', ['name' => '', 'account_type' => 'Gold', 'balance' => 'x'])->assertSessionHasErrors(['name', 'account_type', 'balance']);

        $this->put("/accounts/{$account->id}", ['name' => 'My bKash', 'account_type' => 'Mobile Wallet', 'balance' => 600])->assertSessionHasNoErrors();
        $this->delete("/accounts/{$account->id}");
        $this->assertFalse($account->refresh()->is_active);
        $this->get('/accounts')->assertDontSee('My bKash</h3>', false);
    }
}
