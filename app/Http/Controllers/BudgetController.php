<?php

namespace App\Http\Controllers;

use App\Models\Budget;
use App\Models\Category;
use App\Services\BudgetService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** R10: monthly budgets */
class BudgetController extends Controller
{
    private const LIMIT = ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:999999999'];

    public function index(Request $request, BudgetService $service): View
    {
        $month = $this->selectedMonth($request);
        $budgets = $service->forMonth($request->user(), $month->month, $month->year);

        return view('budgets.index', [
            'month' => $month,
            'budgets' => $budgets,
            'summary' => $service->summary($budgets),
            'categories' => $this->categoryOptions($request->user(), 'Expense'),
        ]);
    }

    /** One budget per category and month: saving the same category again changes its limit */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'category_id' => ['required', 'integer', function ($attribute, $value, $fail) use ($request) {
                if (! Category::visibleTo($request->user())->where('type', 'Expense')->whereKey($value)->exists()) {
                    $fail('Please select a valid expense category.');
                }
            }],
            'monthly_limit' => self::LIMIT,
            'month' => ['required', 'integer', 'between:1,12'],
            'year' => ['required', 'integer', 'between:2000,2100'],
            'notes' => ['nullable', 'string', 'max:250'],
        ]);

        $budget = $request->user()->budgets()->updateOrCreate(
            ['category_id' => $data['category_id'], 'month' => $data['month'], 'year' => $data['year']],
            ['monthly_limit' => $data['monthly_limit'], 'notes' => $data['notes'] ?? null],
        );
        $this->audit($budget->wasRecentlyCreated ? 'CREATE' : 'UPDATE', 'Budget', $budget, 'budget', $budget->category->name);

        return back()->with('success', "Budget for {$budget->category->name} saved.");
    }

    public function update(Request $request, Budget $budget): RedirectResponse
    {
        $budget->update($request->validate(['monthly_limit' => self::LIMIT, 'notes' => ['nullable', 'string', 'max:250']]));
        $this->audit('UPDATE', 'Budget', $budget, 'budget', $budget->category->name);

        return back()->with('success', 'Budget updated.');
    }

    public function destroy(Budget $budget): RedirectResponse
    {
        $budget->delete();
        $this->audit('DELETE', 'Budget', $budget, 'budget', $budget->category->name);

        return back()->with('success', 'Budget removed.');
    }
}
