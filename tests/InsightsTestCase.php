<?php

namespace Tests;

use App\Models\User;

/** The same sample transactions for search (R15), analytics (R14), reports (R16) and export (R17). "Today" is 15 August 2026. */
abstract class InsightsTestCase extends TestCase
{
    protected User $me;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-08-15 12:00');
        $this->me = $this->user();
        $cash = $this->account($this->me, 10000, 'Cash', 'Pocket');
        $bkash = $this->account($this->me, 10000, 'Mobile Wallet', 'My bKash');
        $this->transaction($this->me, $cash, 'Income', 2000, '2026-08-01', 'Salary');
        $this->transaction($this->me, $cash, 'Expense', 300, '2026-08-05', 'Groceries');
        $this->transaction($this->me, $bkash, 'Expense', 700, '2026-08-31', 'Shopping')->update(['note' => 'Eid 50% sale', 'tags' => ['ঈদ', 'gift']]);
        $this->transaction($this->me, $cash, 'Expense', 400, '2026-07-10', 'Groceries');
        $other = $this->user();
        $this->transaction($other, $this->account($other), 'Expense', 999, '2026-08-05', 'Groceries');
        $this->actingAs($this->me);
    }
}
