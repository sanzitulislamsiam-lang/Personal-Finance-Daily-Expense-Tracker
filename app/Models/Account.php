<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** R2: a place where the user keeps money */
class Account extends Model
{
    use BelongsToUser;

    public const TYPES = ['Cash', 'Bank', 'Mobile Wallet', 'Credit Card'];

    protected $fillable = [
        'name', 'account_type', 'balance', 'currency', 'account_number',
        'institution_name', 'credit_limit', 'notes',
    ];

    protected $casts = ['balance' => 'float', 'credit_limit' => 'float', 'is_active' => 'boolean'];

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true);
    }

    /** A credit card may go below zero, every other account may not. */
    public function canPay(float $amount): bool
    {
        return $this->account_type === 'Credit Card' || $this->balance >= $amount;
    }

    /** Add (positive) or take away (negative) money and save. */
    public function adjustBalance(float $delta): void
    {
        $this->balance = round($this->balance + $delta, 2);
        $this->save();
    }
}
