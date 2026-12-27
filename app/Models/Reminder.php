<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Model;

/** R19: a bill the user wants to be reminded about */
class Reminder extends Model
{
    use BelongsToUser;

    protected $fillable = ['title', 'amount', 'due_date', 'due_day', 'repeat', 'notes', 'is_active'];

    protected $casts = ['amount' => 'float', 'due_date' => 'date', 'due_day' => 'integer', 'is_active' => 'boolean'];
}
