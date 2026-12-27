<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** R10: monthly spending limit of one category */
class Budget extends Model
{
    use BelongsToUser;

    protected $fillable = ['user_id', 'category_id', 'monthly_limit', 'month', 'year', 'notes'];

    protected $casts = ['monthly_limit' => 'float', 'month' => 'integer', 'year' => 'integer'];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }
}
