<?php

namespace App\Http\Requests;

use App\Models\Category;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;

/** Rules shared by several forms. They stop a user from using somebody else's account or category id. */
abstract class BaseRequest extends FormRequest
{
    protected const MONEY = ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:999999999'];

    public function authorize(): bool
    {
        return true; // routes are already behind the "auth" middleware
    }

    protected function ownedAccount(): Exists
    {
        return Rule::exists('accounts', 'id')->where('user_id', $this->user()->id)->where('is_active', true);
    }

    protected function categoryOfType(?string $type): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) use ($type) {
            if (! Category::visibleTo($this->user())->where('type', $type)->whereKey($value)->exists()) {
                $fail('Please select a valid '.strtolower((string) $type).' category.');
            }
        };
    }
}
