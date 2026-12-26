<?php

namespace App\Services;

use App\Models\Account;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/** Used by goals (R12), debts (R13) and split bills (R18) to move money in or out of a linked account */
class LinkedAccountService
{
    /** Call inside DB::transaction() so the row lock is held until everything is saved */
    public function move(User $user, int $accountId, float $delta): Account
    {
        $account = $user->accounts()->lockForUpdate()->findOrFail($accountId);

        if ($delta < 0 && ! $account->canPay(-$delta)) {
            throw ValidationException::withMessages([
                'account_id' => "Insufficient balance in \"{$account->name}\" (available: ".number_format($account->balance, 2).').',
            ]);
        }
        $account->adjustBalance($delta);

        return $account;
    }
}
