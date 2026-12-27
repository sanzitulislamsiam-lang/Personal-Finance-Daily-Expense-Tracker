<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** R18: a bill shared by several people */
class SplitBill extends Model
{
    use BelongsToUser;

    public const METHODS = ['Equal', 'Exact', 'Percentage'];
    public const STATUSES = ['Pending', 'Partial', 'Settled'];

    protected $fillable = [
        'account_id', 'title', 'category', 'total_amount', 'split_method',
        'paid_by', 'date', 'due_date', 'status', 'note',
    ];

    protected $casts = ['total_amount' => 'float', 'date' => 'date', 'due_date' => 'date'];

    public function account(): BelongsTo { return $this->belongsTo(Account::class); }
    public function participants(): HasMany { return $this->hasMany(SplitParticipant::class)->orderBy('id'); }

    public function paidByMe(): bool
    {
        return mb_strtolower(trim($this->paid_by)) === 'me';
    }
}
