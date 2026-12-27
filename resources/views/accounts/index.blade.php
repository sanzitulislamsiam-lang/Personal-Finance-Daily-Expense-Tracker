@extends('layouts.app')
@section('title', 'Accounts & Balances')
@section('content')
<x-page-header title="Accounts & balances" text="Cash, bank deposits, mobile wallets and credit cards in one place.">
    <button class="btn primary" data-modal="account-modal" data-url="{{ route('accounts.store') }}" data-title="New account"><x-icon name="plus" /> New account</button>
</x-page-header>

<div class="grid">
    <x-stat label="Net worth" :money="$total" :hint="$accounts->count().' account(s)'" />
    @foreach (App\Models\Account::TYPES as $type)
        <x-stat :label="$type" :money="$byType[$type] ?? 0" />
    @endforeach
</div>

@if ($accounts->isEmpty())
    <div class="card empty">
        <h3>No accounts yet</h3>
        <p>Add your cash wallet, bank account or bKash wallet to start tracking.</p>
        <button class="btn primary" data-modal="account-modal" data-url="{{ route('accounts.store') }}" data-title="New account"><x-icon name="plus" /> Add your first account</button>
    </div>
@else
    <div class="grid wide">
        @foreach ($accounts as $account)
            <div class="card account-card {{ strtok($account->account_type, ' ') }}">
                <div class="row">
                    <div><span class="small">{{ $account->account_type }}</span><h3>{{ $account->name }}</h3></div>
                    <x-icon :name="['Bank' => 'landmark', 'Mobile Wallet' => 'smartphone', 'Credit Card' => 'credit-card'][$account->account_type] ?? 'wallet'" />
                </div>
                <div>
                    <div class="small">Balance</div>
                    <div class="balance"><x-money :value="$account->balance" /></div>
                    @if ($account->credit_limit > 0)<div class="small">Limit: <x-money :value="$account->credit_limit" /></div>@endif
                </div>
                <div class="row">
                    <span class="small">{{ collect([$account->institution_name, $account->account_number ? '•••• '.substr($account->account_number, -4) : null])->filter()->join(' · ') }}</span>
                    <div class="row-actions">
                        <button class="btn icon-only" title="Edit" aria-label="Edit {{ $account->name }}" data-modal="account-modal" data-method="PUT"
                            data-url="{{ route('accounts.update', $account) }}" data-title="Edit account"
                            data-values="{{ json_encode($account->only(['name', 'account_type', 'balance', 'institution_name', 'account_number', 'credit_limit', 'notes'])) }}"><x-icon name="pencil" /></button>
                        <x-delete-button :action="route('accounts.destroy', $account)" confirm="Delete account “{{ $account->name }}”? Its old transactions are kept." />
                    </div>
                </div>
            </div>
        @endforeach
    </div>
@endif

<x-modal id="account-modal" title="New account" :action="route('accounts.store')">
    <label class="field"><span>Account name</span><input name="name" maxlength="100" placeholder="e.g. Personal bKash" required></label>
    <div class="form-row">
        <label class="field"><span>Type</span><select name="account_type">@foreach (App\Models\Account::TYPES as $type)<option>{{ $type }}</option>@endforeach</select></label>
        <label class="field"><span>Current balance</span><input type="number" step="0.01" name="balance" placeholder="0.00" required></label>
    </div>
    <div class="form-row">
        <label class="field"><span>Bank / provider (optional)</span><input name="institution_name" maxlength="100" placeholder="e.g. BRAC Bank"></label>
        <label class="field"><span>Account number (optional)</span><input name="account_number" maxlength="50"></label>
    </div>
    <label class="field" data-show-when="account_type=Credit Card"><span>Credit limit</span><input type="number" step="0.01" min="0" name="credit_limit"></label>
    <label class="field"><span>Notes (optional)</span><textarea name="notes" rows="2" maxlength="500"></textarea></label>
</x-modal>
@endsection
