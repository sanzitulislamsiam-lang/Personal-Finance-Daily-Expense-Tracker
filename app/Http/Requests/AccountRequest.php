<?php

namespace App\Http\Requests;

use App\Models\Account;
use Illuminate\Validation\Rule;

class AccountRequest extends BaseRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'account_type' => ['required', Rule::in(Account::TYPES)],
            'balance' => ['required', 'numeric', 'decimal:0,2', 'between:-999999999,999999999'],
            'institution_name' => ['nullable', 'string', 'max:100'],
            'account_number' => ['nullable', 'string', 'max:50'],
            'credit_limit' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:999999999'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
