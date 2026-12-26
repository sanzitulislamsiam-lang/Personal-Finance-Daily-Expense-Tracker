<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** R6: a spending / income category. With a parent_id it is a subcategory. */
class Category extends Model
{
    public const TYPES = ['Expense', 'Income'];

    /** Built-in categories, inserted by the migration (user_id = NULL) */
    public const DEFAULTS = [
        ['name' => 'Food & Dining', 'type' => 'Expense', 'color' => '#F97316'],
        ['name' => 'Groceries', 'type' => 'Expense', 'color' => '#10B981'],
        ['name' => 'Transportation', 'type' => 'Expense', 'color' => '#3B82F6'],
        ['name' => 'Housing & Rent', 'type' => 'Expense', 'color' => '#6366F1'],
        ['name' => 'Bills & Utilities', 'type' => 'Expense', 'color' => '#F59E0B'],
        ['name' => 'Entertainment', 'type' => 'Expense', 'color' => '#EC4899'],
        ['name' => 'Healthcare', 'type' => 'Expense', 'color' => '#EF4444'],
        ['name' => 'Shopping', 'type' => 'Expense', 'color' => '#8B5CF6'],
        ['name' => 'Education', 'type' => 'Expense', 'color' => '#06B6D4'],
        ['name' => 'Personal Care', 'type' => 'Expense', 'color' => '#D946EF'],
        ['name' => 'Other Expense', 'type' => 'Expense', 'color' => '#64748B'],
        ['name' => 'Salary', 'type' => 'Income', 'color' => '#10B981'],
        ['name' => 'Freelancing', 'type' => 'Income', 'color' => '#06B6D4'],
        ['name' => 'Business / Profit', 'type' => 'Income', 'color' => '#3B82F6'],
        ['name' => 'Investments & Dividends', 'type' => 'Income', 'color' => '#8B5CF6'],
        ['name' => 'Gifts & Allowance', 'type' => 'Income', 'color' => '#EC4899'],
        ['name' => 'Other Income', 'type' => 'Income', 'color' => '#64748B'],
    ];

    protected $fillable = ['user_id', 'parent_id', 'name', 'type', 'color'];

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')->orderBy('name');
    }

    /** Built-in categories plus the user's own ones */
    public function scopeVisibleTo(Builder $query, User $user): void
    {
        $query->where(fn (Builder $q) => $q->whereNull('user_id')->orWhere('user_id', $user->id));
    }

    public function isDefault(): bool
    {
        return $this->user_id === null;
    }

    /** "Food & Dining › Snacks" for a subcategory, otherwise just the name */
    public function fullName(): string
    {
        return $this->parent ? "{$this->parent->name} › {$this->name}" : $this->name;
    }

    /** Only the user's own categories can be opened through a URL. Built-in ones give a 404. */
    public function resolveRouteBinding($value, $field = null)
    {
        return $this->where('id', $value)->where('user_id', auth()->id())->firstOrFail();
    }

    /** This category and all of its subcategories */
    public static function idsWithChildren(int $id): array
    {
        return [$id, ...self::where('parent_id', $id)->pluck('id')->all()];
    }
}
