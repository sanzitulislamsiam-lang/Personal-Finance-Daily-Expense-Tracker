<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** R13: money lent to someone or borrowed from someone */
class Debt extends Model
{
    use BelongsToUser;

    public const TYPES = ['Lent', 'Borrowed'];
    public const STATUSES = ['Pending', 'Partial', 'Settled'];

    protected $fillable = [
        'account_id', 'type', 'person_name', 'contact_info', 'amount',
        'paid_amount', 'date', 'due_date', 'status', 'note',
    ];

    protected $casts = [
        'amount' => 'float',
        'paid_amount' => 'float',
        'date' => 'date',
        'due_date' => 'date',
    ];

    protected $attributes = ['paid_amount' => 0, 'status' => 'Pending'];

    public function account(): BelongsTo { return $this->belongsTo(Account::class); }
    public function payments(): HasMany { return $this->hasMany(DebtPayment::class)->orderByDesc('date')->orderByDesc('id'); }

    public function remaining(): float
    {
        return max(0, round($this->amount - $this->paid_amount, 2));
    }

    public function refreshStatus(): void
    {
        $this->status = match (true) {
            $this->remaining() <= 0 => 'Settled',
            $this->paid_amount > 0 => 'Partial',
            default => 'Pending',
        };
    }

    public function isOverdue(): bool
    {
        return $this->status !== 'Settled' && $this->due_date !== null && $this->due_date->lt(today());
    }
}
