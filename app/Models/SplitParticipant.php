<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** R18: one person's share of a split bill */
class SplitParticipant extends Model
{
    protected $fillable = [
        'name', 'contact_info', 'is_owner', 'share_amount', 'percentage',
        'paid_amount', 'status', 'settled_at',
    ];

    protected $casts = [
        'is_owner' => 'boolean',
        'share_amount' => 'float',
        'percentage' => 'float',
        'paid_amount' => 'float',
        'settled_at' => 'datetime',
    ];

    public function pending(): float
    {
        return max(0, round($this->share_amount - $this->paid_amount, 2));
    }
}
