<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\PinService;
use Tests\TestCase;

/** R3: PIN and section locks */
class PinLockTest extends TestCase
{
    private function lockedUser(array $sections): User
    {
        $user = $this->user();
        app(PinService::class)->setPin($user, '1234');
        $user->forceFill(['locked_sections' => $sections])->save();
        $this->actingAs($user);

        return $user;
    }

    public function test_each_locked_section_answers_423_and_others_stay_open(): void
    {
        $pages = [
            'accounts' => ['accounts'],
            'transactions' => ['expenses', 'income', 'recurring', 'search', 'split-bills'],
            'budgets' => ['budgets'],
            'goals' => ['goals'],
            'debts' => ['debts'],
            'analytics' => ['analytics', 'reports', 'forecast', 'export', 'export/csv'],
        ];
        foreach ($pages as $section => $urls) {
            $this->lockedUser([$section]);
            foreach ($urls as $url) {
                $this->get("/{$url}")->assertStatus(423)->assertSee('Enter your 4-digit PIN');
            }
            $this->get($section === 'accounts' ? '/expenses' : '/accounts')->assertOk();
        }
    }

    public function test_a_locked_section_also_blocks_saving(): void
    {
        $this->lockedUser(['accounts']);
        $this->post('/accounts', ['name' => 'X', 'account_type' => 'Cash', 'balance' => 5])->assertStatus(423);
        $this->assertDatabaseCount('accounts', 0);
    }

    public function test_correct_pin_opens_for_ten_minutes_and_lock_now_closes(): void
    {
        $this->lockedUser(['accounts', 'goals']);
        $this->get('/goals');
        $this->post('/security/unlock', ['pin' => '1234'])->assertRedirect('/goals');
        $this->get('/accounts')->assertOk()->assertSee('Lock now');

        $this->travel(9)->minutes();
        $this->get('/accounts')->assertOk();
        $this->travel(2)->minutes();
        $this->get('/accounts')->assertStatus(423);

        $this->post('/security/unlock', ['pin' => '1234']);
        $this->post('/security/lock');
        $this->get('/accounts')->assertStatus(423);
    }

    public function test_five_wrong_pins_lock_the_user_out_even_with_the_right_pin(): void
    {
        $this->lockedUser(['accounts']);
        for ($left = 4; $left >= 1; $left--) {
            $this->post('/security/unlock', ['pin' => '0000'])->assertSessionHasErrors(['pin' => "Incorrect PIN. {$left} attempt(s) left."]);
        }
        $this->post('/security/unlock', ['pin' => '0000'])->assertSessionHasErrors('pin');
        $this->post('/security/unlock', ['pin' => '1234'])->assertSessionHasErrors(['pin' => 'Too many wrong PIN attempts. Try again in 5 minute(s).']);
        $this->get('/accounts')->assertStatus(423);

        $this->travel(6)->minutes();
        $this->post('/security/unlock', ['pin' => '1234'])->assertSessionHasNoErrors();
        $this->get('/accounts')->assertOk();
    }

    public function test_create_change_and_remove_pin(): void
    {
        $user = $this->user();
        $this->actingAs($user);
        $this->put('/security/pin', ['new_pin' => '12a4', 'new_pin_confirmation' => '12a4'])->assertSessionHasErrors('new_pin');
        $this->put('/security/pin', ['new_pin' => '1234', 'new_pin_confirmation' => '1234'])->assertSessionHasNoErrors();
        $this->put('/security/pin', ['new_pin' => '9999', 'new_pin_confirmation' => '9999'])->assertSessionHasErrors('current_pin');
        $this->put('/security/pin', ['current_pin' => '1234', 'new_pin' => '9999', 'new_pin_confirmation' => '9999'])->assertSessionHasNoErrors();

        $this->put('/security/sections', ['sections' => ['goals'], 'sections_pin' => '1234'])->assertSessionHasErrors('sections_pin');
        $this->put('/security/sections', ['sections' => ['nonsense'], 'sections_pin' => '9999'])->assertSessionHasErrors('sections.0');
        $this->put('/security/sections', ['sections' => ['goals'], 'sections_pin' => '9999'])->assertSessionHasNoErrors();
        $this->assertSame(['goals'], $user->refresh()->locked_sections);

        $this->delete('/security/pin', ['remove_pin' => '9999'])->assertSessionHasNoErrors();
        $this->assertFalse($user->refresh()->hasPin());
        $this->get('/goals')->assertOk();
    }
}
