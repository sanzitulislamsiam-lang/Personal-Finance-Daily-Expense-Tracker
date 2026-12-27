<?php

namespace App\Http\Requests;

/** R4 / R5 / R7: the expense and income form */
class TransactionRequest extends BaseRequest
{
    public function rules(): array
    {
        $type = $this->routeIs('income.*') ? 'Income' : 'Expense';

        // when editing, the record may keep its old account even if that account was deleted later
        $keepsAccount = $this->route('transaction')?->account_id === (int) $this->account_id;

        return [
            'amount' => self::MONEY,
            'account_id' => ['required', 'integer', ...($keepsAccount ? [] : [$this->ownedAccount()])],
            'category_id' => ['required', 'integer', $this->categoryOfType($type)],
            'date' => ['required', 'date_format:Y-m-d', 'after:1999-12-31', 'before:2101-01-01'],
            'time' => ['required', 'date_format:H:i'],
            'note' => ['nullable', 'string', 'max:500'],
            'tags' => ['nullable', 'string', 'max:200'],
            'receipt' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }

    public function messages(): array
    {
        return [
            'account_id.*' => 'Please select an account.',
            'receipt.*' => 'The receipt must be a JPG, PNG or WEBP image of at most 5 MB.',
        ];
    }

    /** Database columns only. "food, lunch" becomes ["food", "lunch"]. */
    public function columns(): array
    {
        $data = $this->safe()->except(['receipt', 'tags']);
        $data['tags'] = array_values(array_filter(array_map('trim', explode(',', (string) $this->tags)), 'strlen'));

        return $data;
    }
}
