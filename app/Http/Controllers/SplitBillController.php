<?php

namespace App\Http\Controllers;

use App\Http\Requests\SplitBillRequest;
use App\Models\SplitBill;
use App\Services\SplitBillService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** R18: split bill & shared expense tracker */
class SplitBillController extends Controller
{
    public function __construct(private SplitBillService $service) {}

    public function index(Request $request): View
    {
        $all = $request->user()->splitBills()->with(['participants', 'account'])->latest('date')->latest('id')->get();

        $search = mb_strtolower(trim((string) $request->query('q')));
        $bills = $all
            ->when($request->query('status'), fn ($c, $v) => $c->where('status', $v))
            ->when($search !== '', fn ($c) => $c->filter(fn ($b) => str_contains(
                mb_strtolower("{$b->title} {$b->category} {$b->note} ".$b->participants->pluck('name')->join(' ')), $search
            )));

        return view('split-bills.index', [
            'bills' => $bills,
            'summary' => $this->service->summary($all),
            'accounts' => $request->user()->accounts()->active()->orderBy('name')->get(),
        ]);
    }

    public function store(SplitBillRequest $request): RedirectResponse
    {
        $data = $request->safe()->except('participants');
        $bill = $this->service->create($request->user(), $data, $request->validated('participants'), $request->boolean('log_as_expense'));
        $this->audit('CREATE', 'SplitBill', $bill, 'split bill', $bill->title);

        return back()->with('success', 'Split bill created.');
    }

    public function update(SplitBillRequest $request, SplitBill $splitBill): RedirectResponse
    {
        $this->service->update($splitBill, $request->safe()->except('participants'), $request->validated('participants'));
        $this->audit('UPDATE', 'SplitBill', $splitBill, 'split bill', $splitBill->title);

        return back()->with('success', 'Split bill updated.');
    }

    public function destroy(SplitBill $splitBill): RedirectResponse
    {
        $splitBill->delete();
        $this->audit('DELETE', 'SplitBill', $splitBill, 'split bill', $splitBill->title);

        return back()->with('success', 'Split bill deleted.');
    }

    /** An empty amount means "settle": the whole pending share is paid */
    public function pay(Request $request, SplitBill $splitBill, int $participant): RedirectResponse
    {
        $data = $request->validate(['amount' => ['nullable', 'numeric', 'decimal:0,2', 'gt:0']]);
        $person = $splitBill->participants()->findOrFail($participant);
        $this->service->pay($splitBill, $person, isset($data['amount']) ? (float) $data['amount'] : null);
        $this->audit('UPDATE', 'SplitBill', $splitBill, 'split bill', $splitBill->title);

        return back()->with('success', "Payment from {$person->name} recorded.");
    }

    public function settle(SplitBill $splitBill): RedirectResponse
    {
        $this->service->settleAll($splitBill);
        $this->audit('UPDATE', 'SplitBill', $splitBill, 'split bill', $splitBill->title);

        return back()->with('success', "\"{$splitBill->title}\" is completely settled.");
    }
}
