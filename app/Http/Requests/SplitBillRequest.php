<?php

namespace App\Http\Requests;

use App\Models\SplitBill;
use Closure;
use Illuminate\Validation\Rule;

class SplitBillRequest extends BaseRequest
{
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:120'],
            'category' => ['required', 'string', 'max:60'],
            'total_amount' => self::MONEY,
            'split_method' => ['required', Rule::in(SplitBill::METHODS)],
            'paid_by' => ['required', 'string', 'max:80', $this->payerIsParticipant()],
            'account_id' => ['nullable', 'integer', $this->ownedAccount()],
            'date' => ['required', 'date_format:Y-m-d'],
            'due_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date'],
            'note' => ['nullable', 'string', 'max:500'],

            'participants' => ['required', 'array', 'min:2', 'max:30'],
            'participants.*.name' => ['required', 'string', 'max:80'],
            'participants.*.contact_info' => ['nullable', 'string', 'max:120'],
            'participants.*.is_owner' => ['nullable', 'boolean'],
            'participants.*.share_amount' => ['nullable', 'required_if:split_method,Exact', 'numeric', 'min:0', 'max:999999999'],
            'participants.*.percentage' => ['nullable', 'required_if:split_method,Percentage', 'numeric', 'between:0,100'],
        ];
    }

    public function messages(): array
    {
        return [
            'participants.min' => 'Add at least one more person to split the bill with.',
            'participants.*.name.required' => 'Every participant must have a name.',
            'participants.*.share_amount.*' => 'Enter a share of zero or more for every participant.',
            'participants.*.percentage.*' => 'Enter a percentage from 0 to 100 for every participant.',
        ];
    }

    private function payerIsParticipant(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) {
            $names = collect($this->input('participants', []))->map(fn ($p) => mb_strtolower(trim((string) ($p['name'] ?? ''))));
            if (mb_strtolower(trim($value)) !== 'me' && ! $names->contains(mb_strtolower(trim($value)))) {
                $fail('The payer must be "Me" or one of the participants.');
            }
        };
    }
}
