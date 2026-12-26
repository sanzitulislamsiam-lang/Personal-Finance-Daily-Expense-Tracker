<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** R4 / R5: one expense or income */
class Transaction extends Model
{
    use BelongsToUser;

    public const TYPES = ['Expense', 'Income'];

    protected $fillable = [
        'user_id', 'account_id', 'category_id', 'type', 'amount', 'date', 'time',
        'note', 'tags', 'receipt_path', 'is_recurring',
    ];

    protected $casts = [
        'amount' => 'float',
        'date' => 'date',
        'tags' => 'json:unicode',
        'is_recurring' => 'boolean',
    ];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function scopeBetween(Builder $query, $start, $end): void
    {
        if ($start) {
            $query->whereDate('date', '>=', $start);
        }
        if ($end) {
            $query->whereDate('date', '<=', $end);
        }
    }

    /** What this transaction does to the account balance */
    public function balanceEffect(): float
    {
        return $this->type === 'Income' ? $this->amount : -$this->amount;
    }

    public function categoryName(): string
    {
        return $this->category?->fullName() ?? 'Uncategorized';
    }
}
