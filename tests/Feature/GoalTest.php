<?php

namespace Tests\Feature;

use App\Models\Goal;
use Tests\TestCase;

/** R12 */
class GoalTest extends TestCase
{
    public function test_goal_contributions_move_money_and_are_refunded(): void
    {
        $user = $this->user();
        $account = $this->account($user, 500);
        $this->actingAs($user);
        $this->post('/goals', ['name' => 'Trip', 'category' => 'Travel', 'target_amount' => 1000, 'initial_saved' => 600])->assertSessionHasNoErrors();
        $goal = Goal::first();
        $this->assertSame([600.0, 1], [$goal->current_amount, $goal->contributions()->count()]);

        $pay = ['account_id' => $account->id, 'date' => today()->toDateString()];
        $this->post("/goals/{$goal->id}/contributions", $pay + ['amount' => 501])->assertSessionHasErrors('account_id');
        $this->post("/goals/{$goal->id}/contributions", $pay + ['amount' => 400])->assertSessionHasNoErrors();
        $this->assertSame([1000.0, 'completed', 100.0], [$goal->refresh()->current_amount, $goal->status, $account->refresh()->balance]);

        $contribution = $goal->contributions()->whereNotNull('account_id')->first();
        $this->delete("/goals/{$goal->id}/contributions/{$contribution->id}");
        $this->assertSame([600.0, 'active', 500.0], [$goal->refresh()->current_amount, $goal->status, $account->refresh()->balance]);
    }
}
