<?php

namespace App\Http\Controllers;

use App\Http\Requests\SearchRequest;
use App\Models\Account;
use App\Services\SearchService;
use Illuminate\View\View;

/** R15: advanced search & filter */
class SearchController extends Controller
{
    public function index(SearchRequest $request, SearchService $search): View
    {
        $user = $request->user();
        $filters = $request->validated();
        [$column, $direction] = explode('_', $filters['sort'] ?? 'date_desc');

        $totals = $search->query($user, $filters)
            ->selectRaw('type, COUNT(*) as count, SUM(amount) as total')->groupBy('type')->get()->keyBy('type');

        return view('search.index', [
            'transactions' => $search->query($user, $filters)->with(['account', 'category.parent'])
                ->orderBy($column, $direction)->orderByDesc('id')->paginate(20)->withQueryString(),
            'income' => (float) ($totals['Income']->total ?? 0),
            'expense' => (float) ($totals['Expense']->total ?? 0),
            'filtersUsed' => collect($filters)->except('sort')->filter(fn ($v) => $v !== null && $v !== [])->count(),
            'accounts' => $user->accounts()->orderBy('name')->get(),
            'categories' => $this->categoryOptions($user),
            'paymentTypes' => Account::TYPES,
        ]);
    }
}
