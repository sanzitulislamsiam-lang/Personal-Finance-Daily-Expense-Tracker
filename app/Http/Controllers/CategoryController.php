<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/** R6: custom categories and subcategories */
class CategoryController extends Controller
{
    public function index(Request $request): View
    {
        $type = $request->query('type') === 'Income' ? 'Income' : 'Expense';
        $all = Category::visibleTo($request->user())->with('children', fn ($q) => $q->visibleTo($request->user()))
            ->orderBy('name')->get();

        return view('categories.index', [
            'type' => $type,
            'parents' => $all->where('type', $type)->whereNull('parent_id')->values(),
            'counts' => ['main' => $all->whereNull('parent_id')->count(), 'sub' => $all->whereNotNull('parent_id')->count()],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $category = $request->user()->categories()->create($this->validated($request));
        $this->audit('CREATE', 'Category', $category, 'category', $category->name);

        return back()->with('success', "Category \"{$category->name}\" created.");
    }

    public function update(Request $request, Category $category): RedirectResponse
    {
        $data = $this->validated($request, $category);
        unset($data['type']); // old transactions depend on the type, so it cannot be changed
        $category->update($data);
        $this->audit('UPDATE', 'Category', $category, 'category', $category->name);

        return back()->with('success', 'Category updated.');
    }

    /** Subcategories are deleted too. Old transactions stay and are shown as "Uncategorized". */
    public function destroy(Category $category): RedirectResponse
    {
        $category->delete();
        $this->audit('DELETE', 'Category', $category, 'category', $category->name);

        return back()->with('success', "Category \"{$category->name}\" deleted.");
    }

    private function validated(Request $request, ?Category $category = null): array
    {
        $type = $category->type ?? $request->input('type');
        $parentId = $request->input('parent_id') ?: null;

        return $request->validate([
            'type' => [$category ? 'nullable' : 'required', Rule::in(Category::TYPES)],
            'name' => ['required', 'string', 'max:60', $this->uniqueName($request, $type, $parentId, $category)],
            'color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'parent_id' => ['nullable', 'integer', $this->validParent($request, $type, $category)],
        ]);
    }

    private function uniqueName(Request $request, ?string $type, $parentId, ?Category $category): Closure
    {
        return function ($attribute, $value, $fail) use ($request, $type, $parentId, $category) {
            $exists = Category::visibleTo($request->user())
                ->where(['type' => $type, 'parent_id' => $parentId])
                ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($value))])
                ->when($category, fn ($q) => $q->whereKeyNot($category->id))
                ->exists();
            if ($exists) {
                $fail('A category with this name already exists.');
            }
        };
    }

    /** Only two levels: the parent must be a top-level category of the same type */
    private function validParent(Request $request, ?string $type, ?Category $category): Closure
    {
        return function ($attribute, $value, $fail) use ($request, $type, $category) {
            $ok = Category::visibleTo($request->user())->whereKey($value)->whereNull('parent_id')->where('type', $type)->exists();
            if (! $ok || $category?->id === (int) $value || $category?->children()->exists()) {
                $fail('This category cannot be placed under the selected parent.');
            }
        };
    }
}
