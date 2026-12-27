<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** R12: money put aside for a goal */
class GoalContribution extends Model
{
    protected $fillable = ['account_id', 'amount', 'date', 'note'];

    protected $casts = ['amount' => 'float', 'date' => 'date'];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }
}
