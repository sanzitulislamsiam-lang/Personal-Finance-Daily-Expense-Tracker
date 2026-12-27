<?php

namespace App\Services;

use App\Models\Category;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** R15 (and the filters on the expense / income pages): builds the transaction query */
class SearchService
{
    /** @param array $f validated filters: q, type, from, to, min, max, category_id, account_id, payment_types */
    public function query(User $user, array $f): HasMany
    {
        return $user->transactions()
            ->when($f['type'] ?? null, fn ($q, $type) => $q->where('type', $type))
            ->between($f['from'] ?? null, $f['to'] ?? null)
            ->when(isset($f['min']), fn ($q) => $q->where('amount', '>=', $f['min']))
            ->when(isset($f['max']), fn ($q) => $q->where('amount', '<=', $f['max']))
            ->when($f['account_id'] ?? null, fn ($q, $id) => $q->where('account_id', $id))
            // a parent category also finds its subcategories
            ->when($f['category_id'] ?? null, fn ($q, $id) => $q->whereIn('category_id', Category::idsWithChildren($id)))
            // payment type = type of the account the money moved through
            ->when($f['payment_types'] ?? null, fn ($q, $types) => $q->whereHas('account', fn ($a) => $a->whereIn('account_type', $types)))
            ->when($f['q'] ?? null, fn ($q, $text) => $this->keyword($q, $text));
    }

    /** Looks in the note, tags, category name, account name and bank name */
    private function keyword($query, string $text): void
    {
        // "%" and "_" are wildcards in LIKE, so they are escaped to be searched as normal characters
        $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $text).'%';
        $match = fn ($q, string $column, string $or = 'or') => $q->whereRaw("{$column} LIKE ? ESCAPE '!'", [$like], $or);

        $query->where(function (Builder $q) use ($match) {
            $match($q, 'note');
            $match($q, 'tags');
            $q->orWhereHas('category', fn ($c) => $match($c, 'categories.name', 'and'));
            $q->orWhereHas('account', fn ($a) => $a->where(function ($a) use ($match) {
                $match($a, 'accounts.name');
                $match($a, 'accounts.institution_name');
            }));
        });
    }
}
