<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Model;

/** R19: one delivered reminder (shown in the bell) */
class AppNotification extends Model
{
    use BelongsToUser;

    protected $fillable = [
        'reminder_id', 'type', 'title', 'message', 'in_app', 'is_read', 'email_status', 'dedupe_key',
    ];

    protected $casts = ['in_app' => 'boolean', 'is_read' => 'boolean'];
}
