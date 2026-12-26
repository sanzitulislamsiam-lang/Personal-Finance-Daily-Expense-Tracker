<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    use HasFactory;

    public const CURRENCIES = ['BDT' => '৳', 'USD' => '$'];

    /** R3: sections that can be protected with the PIN */
    public const LOCKABLE_SECTIONS = [
        'accounts' => 'Accounts & Balances',
        'transactions' => 'Transactions',
        'budgets' => 'Budgets',
        'goals' => 'Savings Goals',
        'debts' => 'Lend & Borrow',
        'analytics' => 'Analytics & Reports',
    ];

    protected $fillable = [
        'name', 'email', 'password', 'preferred_currency', 'mask_balances',
        'email_enabled', 'push_enabled', 'daily_log_reminder', 'daily_log_time',
        'bill_reminders', 'bill_notify_days_before', 'timezone',
    ];

    protected $hidden = ['password', 'remember_token', 'pin_hash', 'pin_failed_attempts', 'pin_locked_until'];

    protected $attributes = ['preferred_currency' => 'BDT'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed', // bcrypt
            'mask_balances' => 'boolean',
            'locked_sections' => 'array',
            'pin_locked_until' => 'datetime',
            'email_enabled' => 'boolean',
            'push_enabled' => 'boolean',
            'daily_log_reminder' => 'boolean',
            'bill_reminders' => 'boolean',
        ];
    }

    public function accounts(): HasMany { return $this->hasMany(Account::class); }
    public function categories(): HasMany { return $this->hasMany(Category::class); }
    public function transactions(): HasMany { return $this->hasMany(Transaction::class); }
    public function recurringTransactions(): HasMany { return $this->hasMany(RecurringTransaction::class); }
    public function budgets(): HasMany { return $this->hasMany(Budget::class); }
    public function goals(): HasMany { return $this->hasMany(Goal::class); }
    public function debts(): HasMany { return $this->hasMany(Debt::class); }
    public function splitBills(): HasMany { return $this->hasMany(SplitBill::class); }
    public function reminders(): HasMany { return $this->hasMany(Reminder::class); }
    public function appNotifications(): HasMany { return $this->hasMany(AppNotification::class); }
    public function auditLogs(): HasMany { return $this->hasMany(AuditLog::class); }

    public function hasPin(): bool
    {
        return $this->pin_hash !== null;
    }

    public function currencySymbol(): string
    {
        return self::CURRENCIES[$this->preferred_currency] ?? '';
    }

    public function initials(): string
    {
        $parts = preg_split('/\s+/', trim($this->name));
        $letters = mb_substr($parts[0], 0, 1).(count($parts) > 1 ? mb_substr(end($parts), 0, 1) : '');

        return mb_strtoupper($letters);
    }
}
