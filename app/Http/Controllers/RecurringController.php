<?php

namespace App\Http\Controllers;

use App\Http\Requests\RecurringRequest;
use App\Models\RecurringTransaction;
use App\Services\RecurringService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** R8: recurring transactions */
class RecurringController extends Controller
{
    public function __construct(private RecurringService $service) {}

    public function index(Request $request): View
    {
        $user = $request->user();
        $all = $user->recurringTransactions()->with(['account', 'category.parent', 'executions'])->orderBy('next_due_date')->get();

        $search = mb_strtolower(trim((string) $request->query('q')));
        $schedules = $all
            ->when($request->query('type'), fn ($c, $v) => $c->where('type', $v))
            ->when($request->query('status'), fn ($c, $v) => $c->where('status', $v))
            ->when($request->query('frequency'), fn ($c, $v) => $c->where('frequency', $v))
            ->when($search !== '', fn ($c) => $c->filter(fn ($s) => str_contains(mb_strtolower("{$s->title} {$s->note}"), $search)));

        return view('recurring.index', [
            'schedules' => $schedules,
            'metrics' => $this->service->metrics($all),
            'accounts' => $user->accounts()->active()->orderBy('name')->get(),
            'categories' => $this->categoryOptions($user),
        ]);
    }

    public function store(RecurringRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $schedule = $request->user()->recurringTransactions()->create($data + ['start_date' => $data['next_due_date']]);
        $this->audit('CREATE', 'Recurring', $schedule, 'recurring schedule', $schedule->title);

        return back()->with('success', 'Schedule created.');
    }

    public function update(RecurringRequest $request, RecurringTransaction $recurring): RedirectResponse
    {
        $recurring->update($request->validated());
        $this->audit('UPDATE', 'Recurring', $recurring, 'recurring schedule', $recurring->title);

        return back()->with('success', 'Schedule updated.');
    }

    public function destroy(RecurringTransaction $recurring): RedirectResponse
    {
        $recurring->delete();
        $this->audit('DELETE', 'Recurring', $recurring, 'recurring schedule', $recurring->title);

        return back()->with('success', 'Schedule deleted. Transactions it already created are kept.');
    }

    /** Active <-> Paused. A schedule that is switched on again never starts in the past. */
    public function toggle(RecurringTransaction $recurring): RedirectResponse
    {
        $recurring->status = $recurring->status === 'Active' ? 'Paused' : 'Active';
        if ($recurring->status === 'Active' && $recurring->next_due_date->lt(today())) {
            $recurring->next_due_date = today();
        }
        $recurring->save();
        $this->audit('UPDATE', 'Recurring', $recurring, 'recurring schedule', $recurring->title);

        return back()->with('success', "\"{$recurring->title}\" is now {$recurring->status}.");
    }

    public function execute(RecurringTransaction $recurring): RedirectResponse
    {
        if ($recurring->status === 'Completed') {
            return back()->with('error', 'This schedule is already completed.');
        }
        $transaction = $this->service->execute($recurring);
        $this->audit('CREATE', 'Transaction', $transaction, 'recurring '.strtolower($recurring->type), $recurring->title);

        return back()->with('success', "\"{$recurring->title}\" was recorded.");
    }

    public function processDue(Request $request): RedirectResponse
    {
        $result = $this->service->processDue($request->user());

        return back()->with('success', "Due schedules processed: {$result['success']} recorded, {$result['failed']} failed.");
    }
}
