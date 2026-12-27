<?php

namespace Tests\Feature;

use App\Models\User;
use Tests\TestCase;

/** Every page: guests, empty account, demo data */
class AllPagesTest extends TestCase
{
    public function test_guests_are_sent_to_the_login_page(): void
    {
        foreach (['accounts', 'expenses', 'income', 'categories', 'budgets', 'goals', 'recurring', 'split-bills', 'search', 'debts', 'reminders', 'analytics', 'reports', 'forecast', 'export', 'activity', 'profile'] as $page) {
            $this->get("/{$page}")->assertRedirect('/login');
        }
    }

    public function test_every_page_opens_for_a_new_user_and_with_demo_data(): void
    {
        $pages = ['accounts', 'expenses', 'income', 'categories', 'categories?type=Income', 'budgets', 'goals', 'recurring', 'split-bills', 'search', 'debts', 'reminders', 'analytics', 'analytics?period=all', 'analytics?period=1y', 'reports', 'forecast', 'export', 'export?dataset=summary', 'export?dataset=goals', 'export?dataset=budgets', 'activity', 'profile'];

        $this->actingAs($this->user());
        foreach ($pages as $page) {
            $this->get("/{$page}")->assertOk();
        }

        $this->seed();
        $this->actingAs(User::where('email', 'demo@example.com')->first());
        foreach ($pages as $page) {
            $this->get("/{$page}")->assertOk();
        }
    }
}
