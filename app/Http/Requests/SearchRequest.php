<?php

namespace App\Http\Requests;

use App\Models\Account;
use App\Models\Transaction;
use Illuminate\Validation\Rule;

/** R15: filters of the advanced search. Also used by the lists (R4, R5) and the export (R17). */
class SearchRequest extends BaseRequest
{
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'type' => ['nullable', Rule::in(Transaction::TYPES)],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', ...($this->filled('from') ? ['after_or_equal:from'] : [])],
            'min' => ['nullable', 'numeric', 'min:0'],
            'max' => ['nullable', 'numeric', 'min:0', ...($this->filled('min') ? ['gte:min'] : [])],
            'category_id' => ['nullable', 'integer'],
            'account_id' => ['nullable', 'integer'],
            'payment_types' => ['nullable', 'array'],
            'payment_types.*' => [Rule::in(Account::TYPES)],
            'sort' => ['nullable', Rule::in(['date_desc', 'date_asc', 'amount_desc', 'amount_asc'])],
        ];
    }

    public function messages(): array
    {
        return [
            'to.after_or_equal' => 'The end date cannot be before the start date.',
            'max.gte' => 'The maximum amount cannot be less than the minimum amount.',
        ];
    }

    /** A wrong filter in the address bar must not redirect back to itself forever */
    protected function getRedirectUrl(): string
    {
        return $this->url();
    }
}
