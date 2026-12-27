<?php

namespace App\Http\Controllers;

use App\Models\Goal;
use App\Services\GoalService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/** R12: savings goal tracker */
class GoalController extends Controller
{
    private const MONEY = ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:999999999'];

    public function __construct(private GoalService $service) {}

    public function index(Request $request): View
    {
        $goals = $request->user()->goals()->with('contributions.account')->orderBy('status')->latest('id')->get();

        return view('goals.index', [
            'goals' => $goals,
            'summary' => $this->service->summary($goals),
            'accounts' => $request->user()->accounts()->active()->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $initial = $request->validate(['initial_saved' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:999999999']]);
        $goal = $this->service->create($request->user(), $data, (float) ($initial['initial_saved'] ?? 0));
        $this->audit('CREATE', 'Goal', $goal, 'savings goal', $goal->name);

        return back()->with('success', "Goal \"{$goal->name}\" created.");
    }

    public function update(Request $request, Goal $goal): RedirectResponse
    {
        $goal->fill($this->validated($request));
        $goal->refreshStatus();
        $goal->save();
        $this->audit('UPDATE', 'Goal', $goal, 'savings goal', $goal->name);

        return back()->with('success', 'Goal updated.');
    }

    public function destroy(Goal $goal): RedirectResponse
    {
        $goal->delete();
        $this->audit('DELETE', 'Goal', $goal, 'savings goal', $goal->name);

        return back()->with('success', 'Goal deleted.');
    }

    public function contribute(Request $request, Goal $goal): RedirectResponse
    {
        $data = $request->validate([
            'amount' => self::MONEY,
            'account_id' => ['nullable', Rule::exists('accounts', 'id')->where('user_id', $request->user()->id)->where('is_active', true)],
            'date' => ['required', 'date_format:Y-m-d'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);
        $this->service->contribute($goal, $data);
        $this->audit('UPDATE', 'Goal', $goal->refresh(), 'contributions of goal', $goal->name);

        return back()->with('success', $goal->isCompleted()
            ? "Congratulations! You reached your \"{$goal->name}\" goal!"
            : "Contribution added to \"{$goal->name}\".");
    }

    public function removeContribution(Goal $goal, int $contribution): RedirectResponse
    {
        $this->service->removeContribution($goal, $goal->contributions()->findOrFail($contribution));
        $this->audit('UPDATE', 'Goal', $goal, 'contributions of goal', $goal->name);

        return back()->with('success', 'Contribution removed.');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'category' => ['required', Rule::in(Goal::CATEGORIES)],
            'target_amount' => self::MONEY,
            'target_date' => ['nullable', 'date_format:Y-m-d'],
            'notes' => ['nullable', 'string', 'max:250'],
        ]);
    }
}
