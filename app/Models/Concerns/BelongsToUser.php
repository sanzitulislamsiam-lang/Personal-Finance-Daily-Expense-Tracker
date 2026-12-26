<?php

namespace App\Models\Concerns;

use App\Models\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Shared by every model that is owned by one user.
 *
 * When a route contains the model (e.g. /accounts/{account}) Laravel looks it up through
 * resolveRouteBinding(). Adding the user_id condition here means that opening another
 * user's record always gives a 404, in every controller.
 */
trait BelongsToUser
{
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function resolveRouteBinding($value, $field = null)
    {
        return $this->where($field ?? $this->getRouteKeyName(), $value)
            ->where('user_id', auth()->id())
            ->firstOrFail();
    }
}
