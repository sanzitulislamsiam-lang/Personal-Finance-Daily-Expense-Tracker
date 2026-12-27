<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use LogicException;

/** R20: one thing the user did. Rows can be added but never changed or deleted. */
class AuditLog extends Model
{
    public const UPDATED_AT = null;

    public const ACTIONS = ['CREATE', 'UPDATE', 'DELETE', 'LOGIN'];

    public const ENTITIES = [
        'Account', 'Transaction', 'Category', 'Budget', 'Recurring', 'Goal',
        'Debt', 'SplitBill', 'Reminder', 'Profile', 'Security', 'Auth',
    ];

    protected $fillable = ['action', 'entity_type', 'entity_id', 'description', 'changed_fields', 'ip_address'];

    protected $casts = ['changed_fields' => 'array'];

    protected static function booted(): void
    {
        $refuse = fn () => throw new LogicException('Audit logs are read-only and cannot be modified or deleted');
        static::updating($refuse);
        static::deleting($refuse);
    }
}
