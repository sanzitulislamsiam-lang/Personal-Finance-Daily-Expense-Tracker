<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\User;
use App\Services\DebtService;
use App\Services\GoalService;
use App\Services\SplitBillService;
use App\Services\TransactionService;
use Illuminate\Database\Seeder;

/** Made-up data for trying out the app. Login: demo@example.com / password */
class DatabaseSeeder extends Seeder
{
    public function run(
        TransactionService $transactions, GoalService $goals, DebtService $debts, SplitBillService $splits,
    ): void {
        if (User::where('email', 'demo@example.com')->exists()) {
            return;
        }

        mt_srand(470); // the same "random" data every time
        $user = User::create(['name' => 'Demo User', 'email' => 'demo@example.com', 'password' => 'password'])->refresh();

        $cash = $user->accounts()->create(['name' => 'Pocket Cash', 'account_type' => 'Cash', 'balance' => 15000]);
        $bank = $user->accounts()->create(['name' => 'BRAC Bank', 'account_type' => 'Bank', 'balance' => 60000, 'institution_name' => 'BRAC Bank', 'account_number' => '1501004123']);
        $bkash = $user->accounts()->create(['name' => 'Personal bKash', 'account_type' => 'Mobile Wallet', 'balance' => 12000, 'institution_name' => 'bKash']);
        $user->accounts()->create(['name' => 'City Amex', 'account_type' => 'Credit Card', 'balance' => 0, 'credit_limit' => 50000]);

        $category = Category::whereNull('user_id')->pluck('id', 'name');
        $snacks = $user->categories()->create(['parent_id' => $category['Food & Dining'], 'name' => 'Snacks', 'type' => 'Expense', 'color' => '#FB923C']);

        // six months of transactions, up to today
        $plan = [
            ['Food & Dining', 180, 650, [2, 5, 9, 13, 17, 21, 25], $cash, 'Lunch'],
            ['Groceries', 700, 1800, [3, 11, 19, 27], $bkash, 'Weekly groceries'],
            ['Transportation', 60, 320, [1, 4, 8, 12, 16, 20, 24, 28], $cash, 'CNG / bus'],
            ['Entertainment', 300, 900, [14], $bkash, 'Movie'],
            ['Shopping', 800, 2600, [18], $bank, 'Clothes'],
        ];
        for ($m = 5; $m >= 0; $m--) {
            $month = now()->startOfMonth()->subMonths($m);
            $add = function (string $type, int $day, float $amount, $account, int $categoryId, string $note) use ($transactions, $user, $month) {
                $date = $month->copy()->day($day);
                if ($date->lte(today())) {
                    $transactions->create($user, $type, [
                        'account_id' => $account->id, 'category_id' => $categoryId, 'amount' => $amount,
                        'date' => $date, 'time' => sprintf('%02d:%02d', mt_rand(9, 21), mt_rand(0, 59)), 'note' => $note, 'tags' => [],
                    ]);
                }
            };
            $add('Income', 1, 35000, $bank, $category['Salary'], 'Monthly salary');
            $add('Income', 1, 6000, $cash, $category['Gifts & Allowance'], 'Family allowance');
            $add('Income', 2, 7000, $bkash, $category['Freelancing'], 'Website project');
            $add('Expense', 1, 12000, $bank, $category['Housing & Rent'], 'House rent');
            foreach ($plan as [$name, $min, $max, $days, $account, $note]) {
                foreach ($days as $day) {
                    $add('Expense', $day, mt_rand($min, $max), $account, $category[$name], $note);
                }
            }
            $add('Expense', 6, mt_rand(80, 200), $cash, $snacks->id, 'Tea and singara');
        }

        foreach (['Food & Dining' => 3000, 'Groceries' => 6000, 'Transportation' => 2500, 'Shopping' => 2000] as $name => $limit) {
            $user->budgets()->create(['category_id' => $category[$name], 'monthly_limit' => $limit, 'month' => now()->month, 'year' => now()->year]);
        }

        $laptop = $goals->create($user, ['name' => 'New laptop', 'category' => 'Gadget', 'target_amount' => 80000, 'target_date' => now()->addMonths(8)], 15000);
        $goals->contribute($laptop, ['amount' => 5000, 'account_id' => $bank->id, 'date' => today(), 'note' => 'From salary']);
        $goals->create($user, ['name' => 'Emergency fund', 'category' => 'Emergency Fund', 'target_amount' => 50000], 22000);

        $rahim = $debts->create($user, ['type' => 'Lent', 'person_name' => 'Rahim', 'amount' => 3000, 'date' => today()->subDays(20), 'due_date' => today()->addDays(10)], false);
        $debts->pay($rahim, ['amount' => 1000, 'date' => today()->subDays(5), 'note' => 'Paid via bKash'], false);
        $debts->create($user, ['type' => 'Borrowed', 'person_name' => 'Karim', 'amount' => 2000, 'date' => today()->subDays(30), 'due_date' => today()->subDays(2)], false);

        $splits->create($user, [
            'title' => 'Team dinner', 'category' => 'Food', 'total_amount' => 2500, 'split_method' => 'Equal', 'paid_by' => 'Me', 'date' => today()->subDays(3),
        ], [['name' => 'Me', 'is_owner' => true], ['name' => 'Nadia'], ['name' => 'Tarek']], false);

        foreach ([['Internet bill', 1000, 'Bills & Utilities', $bkash, 3], ['Streaming subscription', 450, 'Entertainment', $bank, 12]] as [$title, $amount, $name, $account, $days]) {
            $user->recurringTransactions()->create([
                'title' => $title, 'type' => 'Expense', 'amount' => $amount, 'category_id' => $category[$name], 'account_id' => $account->id,
                'frequency' => 'Monthly', 'start_date' => today()->addDays($days), 'next_due_date' => today()->addDays($days), 'auto_process' => true,
            ]);
        }
        $due = today()->addDays(2);
        $user->reminders()->create(['title' => 'Electricity bill', 'amount' => 1800, 'due_date' => $due, 'due_day' => $due->day, 'repeat' => 'monthly']);
    }
}
