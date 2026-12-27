<?php

namespace App\Http\Controllers;

use App\Http\Requests\DebtRequest;
use App\Models\Debt;
use App\Services\DebtService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/** R13: lend & borrow tracker */
class DebtController extends Controller
{
    public function __construct(private DebtService $service) {}

    public function index(Request $request): View
    {
        $all = $request->user()->debts()->with(['account', 'payments.account'])->latest('date')->latest('id')->get();

        $search = mb_strtolower(trim((string) $request->query('q')));
        $debts = $all
            ->when($request->query('type'), fn ($c, $v) => $c->where('type', $v))
            ->when($request->query('status'), fn ($c, $v) => $v === 'Overdue' ? $c->filter->isOverdue() : $c->where('status', $v))
            ->when($search !== '', fn ($c) => $c->filter(
                fn ($d) => str_contains(mb_strtolower("{$d->person_name} {$d->contact_info} {$d->note}"), $search)
            ));

        return view('debts.index', [
            'debts' => $debts,
            'summary' => $this->service->summary($all),
            'accounts' => $request->user()->accounts()->active()->orderBy('name')->get(),
        ]);
    }

    public function store(DebtRequest $request): RedirectResponse
    {
        $debt = $this->service->create($request->user(), $request->validated(), $request->boolean('move_money'));
        $this->audit('CREATE', 'Debt', $debt, strtolower($debt->type).' record', $debt->person_name);

        return back()->with('success', 'Record created.');
    }

    public function update(DebtRequest $request, Debt $debt): RedirectResponse
    {
        $this->service->update($debt, $request->validated());
        $this->audit('UPDATE', 'Debt', $debt, strtolower($debt->type).' record', $debt->person_name);

        return back()->with('success', 'Record updated.');
    }

    public function destroy(Debt $debt): RedirectResponse
    {
        $debt->delete();
        $this->audit('DELETE', 'Debt', $debt, strtolower($debt->type).' record', $debt->person_name);

        return back()->with('success', 'Record deleted.');
    }

    /** An empty amount means "settle": pay everything that is left */
    public function pay(Request $request, Debt $debt): RedirectResponse
    {
        $data = $request->validate([
            'amount' => ['nullable', 'numeric', 'decimal:0,2', 'gt:0'],
            'account_id' => ['nullable', Rule::exists('accounts', 'id')->where('user_id', $request->user()->id)->where('is_active', true)],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);
        $data['date'] ??= today();

        $debt = $this->service->pay($debt, $data, $request->boolean('move_money'));
        $this->audit('UPDATE', 'Debt', $debt, strtolower($debt->type).' record', $debt->person_name);

        return back()->with('success', $debt->status === 'Settled'
            ? "\"{$debt->person_name}\" is fully settled!"
            : 'Repayment recorded.');
    }
}
