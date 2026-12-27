<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** R8: result of running a schedule once */
class RecurringExecution extends Model
{
    protected $fillable = ['transaction_id', 'amount', 'status', 'message'];

    protected $casts = ['amount' => 'float'];
}
