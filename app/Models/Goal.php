<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** R12: a savings goal */
class Goal extends Model
{
    use BelongsToUser;

    public const CATEGORIES = ['Emergency Fund', 'Travel', 'Gadget', 'Education', 'Home', 'Investment', 'Other'];

    protected $fillable = ['name', 'category', 'target_amount', 'current_amount', 'target_date', 'status', 'notes'];

    protected $casts = ['target_amount' => 'float', 'current_amount' => 'float', 'target_date' => 'date'];

    protected $attributes = ['current_amount' => 0, 'status' => 'active'];

    public function contributions(): HasMany
    {
        return $this->hasMany(GoalContribution::class)->orderByDesc('date')->orderByDesc('id');
    }

    public function percentage(): float
    {
        return $this->target_amount > 0
            ? min(100, round($this->current_amount / $this->target_amount * 100, 1))
            : 0;
    }

    public function remaining(): float
    {
        return max(0, round($this->target_amount - $this->current_amount, 2));
    }

    public function isCompleted(): bool
    {
        return $this->current_amount >= $this->target_amount;
    }

    public function refreshStatus(): void
    {
        $this->status = $this->isCompleted() ? 'completed' : 'active';
    }
}
