<?php

namespace Tests;

use App\Models\Account;
use App\Models\Category;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    protected function user(array $data = []): User
    {
        static $n = 0;
        $n++;

        return User::create($data + ['name' => "User {$n}", 'email' => "user{$n}@example.com", 'password' => 'secret123'])->refresh();
    }

    protected function account(User $user, float $balance = 1000, string $type = 'Cash', string $name = 'Wallet'): Account
    {
        return $user->accounts()->create(['name' => $name, 'account_type' => $type, 'balance' => $balance]);
    }

    protected function category(string $name): Category
    {
        return Category::whereNull('user_id')->where('name', $name)->firstOrFail();
    }

    protected function transaction(User $user, Account $account, string $type, float $amount, string $date, string $category): Transaction
    {
        $transaction = $user->transactions()->create([
            'type' => $type, 'account_id' => $account->id, 'category_id' => $this->category($category)->id,
            'amount' => $amount, 'date' => $date, 'time' => '10:00', 'tags' => [],
        ]);
        $account->adjustBalance($transaction->balanceEffect());

        return $transaction;
    }

    /** What the expense / income form sends */
    protected function form(Account $account, string $category, float|string $amount, array $more = []): array
    {
        return $more + [
            'account_id' => $account->id, 'category_id' => $this->category($category)->id,
            'amount' => $amount, 'date' => today()->toDateString(), 'time' => '10:00',
        ];
    }
}
