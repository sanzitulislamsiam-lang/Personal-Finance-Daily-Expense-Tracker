<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\PinService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** R3: PIN and section locks */
class SecurityController extends Controller
{
    public function __construct(private PinService $pins) {}

    /** Creates the PIN, or changes it (then the current PIN is needed) */
    public function setPin(Request $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'new_pin' => ['required', 'digits:4', 'confirmed'],
            'current_pin' => [Rule::requiredIf($user->hasPin()), 'nullable', 'digits:4'],
        ]);

        $isChange = $user->hasPin();
        if ($isChange) {
            $this->pins->verify($user, $data['current_pin'], 'current_pin');
        }
        $this->pins->setPin($user, $data['new_pin']);
        $this->audit($isChange ? 'UPDATE' : 'CREATE', 'Security', $user, 'security PIN');

        return back()->with('success', $isChange ? 'PIN changed.' : 'PIN created. Now choose the sections to lock.');
    }

    public function removePin(Request $request): RedirectResponse
    {
        abort_unless($request->user()->hasPin(), 404);

        $this->pins->verify($request->user(), $request->input('remove_pin'), 'remove_pin');
        $this->pins->removePin($request->user());
        $this->audit('DELETE', 'Security', $request->user(), 'security PIN');

        return back()->with('success', 'PIN removed. Every section is unlocked.');
    }

    public function updateSections(Request $request): RedirectResponse
    {
        abort_unless($request->user()->hasPin(), 404);

        $data = $request->validate([
            'sections' => ['nullable', 'array'],
            'sections.*' => [Rule::in(array_keys(User::LOCKABLE_SECTIONS))],
            'sections_pin' => ['required', 'digits:4'],
        ]);
        $this->pins->verify($request->user(), $data['sections_pin'], 'sections_pin');

        $request->user()->forceFill(['locked_sections' => array_values(array_unique($data['sections'] ?? []))])->save();
        $this->audit('UPDATE', 'Security', $request->user(), 'locked sections');

        return back()->with('success', 'Locked sections saved.');
    }

    /** The PIN page (shown by the RequirePin middleware) posts here */
    public function unlock(Request $request): RedirectResponse
    {
        $returnTo = session('pin_return_to', route('accounts.index'));
        $request->validate(['pin' => ['required', 'digits:4']]);
        $this->pins->unlock($request->user(), $request->input('pin'));
        session()->forget('pin_return_to');

        return redirect()->to($returnTo);
    }

    public function lockNow(): RedirectResponse
    {
        $this->pins->lockNow();

        return back()->with('success', 'Protected sections are locked again.');
    }
}
