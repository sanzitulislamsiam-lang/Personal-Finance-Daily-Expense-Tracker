<?php

namespace App\Http\Controllers;

use App\Models\Reminder;
use App\Services\ReminderService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/** R19: automated reminders */
class ReminderController extends Controller
{
    public function __construct(private ReminderService $service) {}

    public function index(Request $request): View
    {
        $user = $request->user();

        return view('reminders.index', [
            'user' => $user,
            'bills' => $user->reminders()->orderByDesc('is_active')->orderBy('due_date')->get(),
            'today' => CarbonImmutable::parse(now($user->timezone)->toDateString()),
            'timezones' => timezone_identifiers_list(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $bill = $request->user()->reminders()->create($this->validated($request));
        $this->audit('CREATE', 'Reminder', $bill, 'bill reminder', $bill->title);

        return back()->with('success', 'Bill reminder added.');
    }

    public function update(Request $request, Reminder $reminder): RedirectResponse
    {
        $reminder->update($this->validated($request));
        $this->audit('UPDATE', 'Reminder', $reminder, 'bill reminder', $reminder->title);

        return back()->with('success', 'Bill reminder updated.');
    }

    public function destroy(Reminder $reminder): RedirectResponse
    {
        $reminder->delete();
        $this->audit('DELETE', 'Reminder', $reminder, 'bill reminder', $reminder->title);

        return back()->with('success', 'Bill reminder deleted.');
    }

    public function toggle(Reminder $reminder): RedirectResponse
    {
        $reminder->update(['is_active' => ! $reminder->is_active]);
        $this->audit('UPDATE', 'Reminder', $reminder, 'bill reminder', $reminder->title);

        return back()->with('success', $reminder->is_active ? 'Reminder switched on.' : 'Reminder paused.');
    }

    public function markPaid(Reminder $reminder): RedirectResponse
    {
        $this->service->markPaid($reminder);
        $this->audit('UPDATE', 'Reminder', $reminder, 'bill reminder', $reminder->title);

        return back()->with('success', $reminder->is_active
            ? "Marked as paid. Next due date: {$reminder->due_date->format('j M Y')}."
            : 'Marked as paid.');
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'daily_log_time' => ['required', 'date_format:H:i'],
            'bill_notify_days_before' => ['required', 'integer', 'between:0,30'],
            'timezone' => ['required', 'timezone'],
        ]);
        foreach (['email_enabled', 'push_enabled', 'daily_log_reminder', 'bill_reminders'] as $switch) {
            $data[$switch] = $request->boolean($switch);
        }
        $request->user()->update($data);
        $this->audit('UPDATE', 'Reminder', $request->user(), 'reminder settings');

        return back()->with('success', 'Reminder settings saved.');
    }

    public function sendTest(Request $request): RedirectResponse
    {
        $notification = $this->service->sendTest($request->user());

        return match (true) {
            $notification === null => back()->with('error', 'Turn on e-mail or in-app notifications first, then send a test.'),
            $notification->email_status === 'failed' => back()->with('error', 'The e-mail could not be sent. Check the MAIL_ settings in .env.'),
            default => back()->with('success', 'Test reminder sent.'),
        };
    }

    private function validated(Request $request): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:100'],
            'amount' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:999999999'],
            'due_date' => ['required', 'date_format:Y-m-d'],
            'repeat' => ['required', Rule::in(['none', 'monthly'])],
            'notes' => ['nullable', 'string', 'max:300'],
        ]);

        return ['amount' => $data['amount'] ?? 0, 'due_day' => (int) substr($data['due_date'], 8)] + $data;
    }
}
