<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** R13: one repayment */
class DebtPayment extends Model
{
    protected $fillable = ['account_id', 'amount', 'date', 'note'];

    protected $casts = ['amount' => 'float', 'date' => 'date'];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }
}
