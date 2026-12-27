<?php

namespace App\Http\Controllers;

use App\Http\Requests\AccountRequest;
use App\Models\Account;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** R2: multi-account support */
class AccountController extends Controller
{
    public function index(Request $request): View
    {
        $accounts = $request->user()->accounts()->active()->latest('id')->get();

        return view('accounts.index', [
            'accounts' => $accounts,
            'total' => $accounts->sum('balance'),
            'byType' => $accounts->groupBy('account_type')->map->sum('balance'),
        ]);
    }

    public function store(AccountRequest $request): RedirectResponse
    {
        $account = $request->user()->accounts()->create($this->columns($request) + [
            'currency' => $request->user()->preferred_currency,
        ]);
        $this->audit('CREATE', 'Account', $account, 'account', $account->name);

        return back()->with('success', 'Account created.');
    }

    public function update(AccountRequest $request, Account $account): RedirectResponse
    {
        $account->update($this->columns($request));
        $this->audit('UPDATE', 'Account', $account, 'account', $account->name);

        return back()->with('success', 'Account updated.');
    }

    /** The account is only hidden, so old transactions stay complete */
    public function destroy(Account $account): RedirectResponse
    {
        $account->is_active = false;
        $account->save();
        $this->audit('DELETE', 'Account', $account, 'account', $account->name);

        return back()->with('success', "Account \"{$account->name}\" deleted.");
    }

    private function columns(AccountRequest $request): array
    {
        $data = $request->validated();
        $data['credit_limit'] ??= 0;

        return $data;
    }
}
