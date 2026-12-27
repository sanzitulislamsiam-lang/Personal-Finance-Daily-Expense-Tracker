<?php

namespace App\Services;

use App\Models\Account;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * R4 / R5 / R7: keeps transactions and account balances in step.
 *
 * Each change runs inside a database transaction and locks the account row, so either
 * both the record and the balance are saved or neither is.
 */
class TransactionService
{
    public function create(User $user, string $type, array $data, ?UploadedFile $receipt = null): Transaction
    {
        return DB::transaction(function () use ($user, $type, $data, $receipt) {
            $transaction = new Transaction($data);
            $transaction->user_id = $user->id;
            $transaction->type = $type;

            $account = $this->lockAccount($user, $transaction->account_id);
            $this->ensureEnoughMoney($account, $transaction);
            $account->adjustBalance($transaction->balanceEffect());

            $transaction->receipt_path = $receipt?->store('receipts');
            $transaction->save();

            return $transaction;
        });
    }

    public function update(Transaction $transaction, array $data, ?UploadedFile $receipt = null): Transaction
    {
        $oldReceipt = null;

        DB::transaction(function () use ($transaction, $data, $receipt, &$oldReceipt) {
            $transaction->refresh();

            $oldEffect = $transaction->balanceEffect();
            $oldAccountId = $transaction->account_id;

            // 1. take the old amount out of the old account
            $this->lockAccount($transaction->user, $oldAccountId)->adjustBalance(-$oldEffect);

            // 2. apply the new amount to the (possibly different) new account
            $transaction->fill($data);
            $account = $this->lockAccount($transaction->user, $transaction->account_id);

            $spendsMore = $account->id !== $oldAccountId || $transaction->balanceEffect() < $oldEffect;
            if ($spendsMore) {
                $this->ensureEnoughMoney($account, $transaction);
            }
            $account->adjustBalance($transaction->balanceEffect());

            if ($receipt) {
                $oldReceipt = $transaction->receipt_path;
                $transaction->receipt_path = $receipt->store('receipts');
            }
            $transaction->save();
        });

        $this->deleteFile($oldReceipt);

        return $transaction;
    }

    /** Deletes the record and reverses its effect on the balance */
    public function delete(Transaction $transaction): void
    {
        DB::transaction(function () use ($transaction) {
            $this->lockAccount($transaction->user, $transaction->account_id)
                ->adjustBalance(-$transaction->balanceEffect());
            $transaction->delete();
        });

        $this->deleteFile($transaction->receipt_path);
    }

    public function removeReceipt(Transaction $transaction): void
    {
        $path = $transaction->receipt_path;
        $transaction->update(['receipt_path' => null]);
        $this->deleteFile($path);
    }

    private function lockAccount(User $user, int $accountId): Account
    {
        return $user->accounts()->lockForUpdate()->findOrFail($accountId);
    }

    private function ensureEnoughMoney(Account $account, Transaction $transaction): void
    {
        if ($transaction->type === 'Expense' && ! $account->canPay($transaction->amount)) {
            throw ValidationException::withMessages([
                'amount' => sprintf(
                    'Insufficient funds in %s. Available: %s, required: %s.',
                    $account->name,
                    number_format($account->balance, 2),
                    number_format($transaction->amount, 2),
                ),
            ]);
        }
    }

    private function deleteFile(?string $path): void
    {
        if ($path) {
            Storage::delete($path);
        }
    }
}
