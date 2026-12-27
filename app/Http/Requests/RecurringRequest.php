<?php

namespace App\Http\Requests;

use App\Models\RecurringTransaction;
use App\Models\Transaction;
use Illuminate\Validation\Rule;

class RecurringRequest extends BaseRequest
{
    protected function prepareForValidation(): void
    {
        $this->merge(['auto_process' => $this->boolean('auto_process')]);
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:100'],
            'type' => ['required', Rule::in(Transaction::TYPES)],
            'amount' => self::MONEY,
            'account_id' => ['required', 'integer', $this->ownedAccount()],
            'category_id' => ['required', 'integer', $this->categoryOfType($this->input('type'))],
            'frequency' => ['required', Rule::in(RecurringTransaction::FREQUENCIES)],
            'next_due_date' => ['required', 'date_format:Y-m-d', 'after:1999-12-31', 'before:2101-01-01'],
            'end_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:next_due_date'],
            'auto_process' => ['boolean'],
            'note' => ['nullable', 'string', 'max:300'],
        ];
    }
}
