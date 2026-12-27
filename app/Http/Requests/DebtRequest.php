<?php

namespace App\Http\Requests;

use App\Models\Debt;
use Illuminate\Validation\Rule;

class DebtRequest extends BaseRequest
{
    public function rules(): array
    {
        return [
            'type' => ['required', Rule::in(Debt::TYPES)],
            'person_name' => ['required', 'string', 'max:100'],
            'contact_info' => ['nullable', 'string', 'max:120'],
            'amount' => self::MONEY,
            'account_id' => ['nullable', 'integer', $this->ownedAccount()],
            'date' => ['required', 'date_format:Y-m-d'],
            'due_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date'],
            'note' => ['nullable', 'string', 'max:500'],
        ];
    }
}
