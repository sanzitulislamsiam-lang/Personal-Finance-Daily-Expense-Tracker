<?php

namespace App\Http\Controllers;

use App\Http\Requests\SearchRequest;
use App\Http\Requests\TransactionRequest;
use App\Models\Transaction;
use App\Services\BudgetAlertService;
use App\Services\PinService;
use App\Services\SearchService;
use App\Services\TransactionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

/**
 * Expenses and incomes are listed, saved and deleted in the same way, so the shared code is here.
 * ExpenseController (R4) and IncomeController (R5) say which type they handle.
 */
abstract class TransactionController extends Controller
{
    protected string $type;

    public function __construct(
        protected TransactionService $transactions,
        protected SearchService $search,
        protected BudgetAlertService $budgets,
        protected PinService $pins,
    ) {}

    public function index(SearchRequest $request): View
    {
        $user = $request->user();
        $filters = ['type' => $this->type] + $request->validated();
        $mine = fn () => $user->transactions()->where('type', $this->type);

        return view('transactions.index', [
            'type' => $this->type,
            'route' => $this->routeName(),
            'transactions' => $this->search->query($user, $filters)->with(['account', 'category.parent'])
                ->orderByDesc('date')->orderByDesc('time')->orderByDesc('id')
                ->paginate(15)->withQueryString(),
            'today' => $mine()->whereDate('date', today())->sum('amount'),
            'thisMonth' => $mine()->between(now()->startOfMonth(), now()->endOfMonth())->sum('amount'),
            'filteredTotal' => $this->search->query($user, $filters)->sum('amount'),
            'accounts' => $user->accounts()->active()->orderBy('name')->get(),
            'categories' => $this->categoryOptions($user, $this->type),
            'alerts' => $this->type === 'Expense' && ! $this->pins->isLocked($user, 'budgets')
                ? $this->budgets->alerts($user) : collect(),
        ]);
    }

    public function store(TransactionRequest $request): RedirectResponse
    {
        $transaction = $this->transactions->create(
            $request->user(), $this->type, $request->columns(), $request->file('receipt')
        );
        $this->audit('CREATE', 'Transaction', $transaction, strtolower($this->type), $transaction->category?->name);

        return back()->with('success', "{$this->type} saved and account balance updated.")
            ->with('warning', $this->budgetWarning($transaction));
    }

    public function update(TransactionRequest $request, Transaction $transaction): RedirectResponse
    {
        $this->ensureType($transaction);
        $this->transactions->update($transaction, $request->columns(), $request->file('receipt'));
        $this->audit('UPDATE', 'Transaction', $transaction, strtolower($this->type), $transaction->category?->name);

        return back()->with('success', "{$this->type} updated.")
            ->with('warning', $this->budgetWarning($transaction));
    }

    public function destroy(Transaction $transaction): RedirectResponse
    {
        $this->ensureType($transaction);
        $this->transactions->delete($transaction);
        $this->audit('DELETE', 'Transaction', $transaction, strtolower($this->type), $transaction->category?->name);

        return back()->with('success', "{$this->type} deleted and account balance restored.");
    }

    protected function routeName(): string
    {
        return $this->type === 'Income' ? 'income' : 'expenses';
    }

    /** An income cannot be edited through the expense URL and the other way round */
    private function ensureType(Transaction $transaction): void
    {
        abort_unless($transaction->type === $this->type, 404);
    }

    /** R11: tell the user right away when this expense pushed a budget to 80% or 100% */
    private function budgetWarning(Transaction $transaction): ?string
    {
        if ($this->type !== 'Expense' || $this->pins->isLocked($transaction->user, 'budgets')) {
            return null;
        }

        return $this->budgets->messageFor($transaction->load('category'));
    }
}
