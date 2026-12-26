<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\User;
use App\Services\AuditLogger;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

abstract class Controller
{
    /** R20: write to the activity history */
    protected function audit(string $action, string $entity, ?Model $model, string $noun, ?string $label = null): void
    {
        app(AuditLogger::class)->record(auth()->user(), $action, $entity, $model, $noun, $label);
    }

    /** Options for the category dropdowns: every parent followed by its subcategories */
    protected function categoryOptions(User $user, ?string $type = null): Collection
    {
        return Category::visibleTo($user)
            ->when($type, fn ($q) => $q->where('type', $type))
            ->whereNull('parent_id')
            ->with(['children' => fn ($q) => $q->visibleTo($user)])
            ->orderBy('name')->get()
            ->flatMap(fn (Category $parent) => [$parent, ...$parent->children->each->setRelation('parent', $parent)]);
    }

    /** First day of the month in ?month=&year=. A missing or impossible value means the current month. */
    protected function selectedMonth(Request $request): CarbonImmutable
    {
        $month = (int) $request->query('month');
        $year = (int) $request->query('year');

        return CarbonImmutable::create(
            $year >= 2000 && $year <= 2100 ? $year : now()->year,
            $month >= 1 && $month <= 12 ? $month : now()->month,
            1,
        );
    }
}
