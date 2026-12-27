<?php

namespace App\Http\Controllers;

use App\Models\Transaction;
use App\Services\TransactionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * R7: receipt images. (Uploading is part of the expense / income form.)
 * The files are in storage/app/private, so they can only be opened through this controller,
 * and only by their owner.
 */
class ReceiptController extends Controller
{
    public function show(Transaction $transaction): StreamedResponse
    {
        abort_unless($transaction->receipt_path && Storage::exists($transaction->receipt_path), 404);

        return Storage::response($transaction->receipt_path);
    }

    public function destroy(Transaction $transaction, TransactionService $transactions): RedirectResponse
    {
        abort_unless($transaction->receipt_path, 404);

        $transactions->removeReceipt($transaction);
        $this->audit('DELETE', 'Transaction', $transaction, 'transaction receipt', $transaction->category?->name);

        return back()->with('success', 'Receipt removed.');
    }
}
