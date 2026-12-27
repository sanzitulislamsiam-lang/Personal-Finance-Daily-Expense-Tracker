<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** R8: a schedule that creates a transaction again and again */
class RecurringTransaction extends Model
{
    use BelongsToUser;

    public const FREQUENCIES = ['Daily', 'Weekly', 'Monthly', 'Yearly'];

    protected $fillable = [
        'account_id', 'category_id', 'title', 'type', 'amount', 'frequency',
        'start_date', 'next_due_date', 'end_date', 'auto_process', 'status', 'note',
    ];

    protected $casts = [
        'amount' => 'float',
        'start_date' => 'date',
        'next_due_date' => 'date',
        'end_date' => 'date',
        'auto_process' => 'boolean',
    ];

    protected $attributes = ['status' => 'Active'];

    public function account(): BelongsTo { return $this->belongsTo(Account::class); }
    public function category(): BelongsTo { return $this->belongsTo(Category::class); }
    public function executions(): HasMany { return $this->hasMany(RecurringExecution::class)->latest('id'); }

    /** The amount converted to "per month", used for the commitment totals */
    public function monthlyEquivalent(): float
    {
        return match ($this->frequency) {
            'Daily' => $this->amount * 30,
            'Weekly' => $this->amount * 4.33,
            'Yearly' => $this->amount / 12,
            default => $this->amount,
        };
    }
}
