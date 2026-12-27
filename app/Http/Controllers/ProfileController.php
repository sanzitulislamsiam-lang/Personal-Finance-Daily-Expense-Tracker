<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** R1: profile management */
class ProfileController extends Controller
{
    public function edit(Request $request): View
    {
        return view('profile.edit', ['user' => $request->user()]);
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'preferred_currency' => ['required', Rule::in(array_keys(User::CURRENCIES))],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_avatar' => ['nullable', 'boolean'],
        ]);

        $user->fill(['name' => $data['name'], 'preferred_currency' => $data['preferred_currency']]);

        $oldAvatar = $user->avatar_path;
        if ($request->hasFile('avatar')) {
            $user->avatar_path = $request->file('avatar')->store('avatars');
        } elseif ($request->boolean('remove_avatar')) {
            $user->avatar_path = null;
        }
        $user->mask_balances = $request->boolean('mask_balances'); // R3
        $user->save();

        if ($oldAvatar && $oldAvatar !== $user->avatar_path) {
            Storage::delete($oldAvatar);
        }
        $this->audit('UPDATE', 'Profile', $user, 'profile');

        return back()->with('success', 'Profile updated.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'string', 'min:6', 'max:72', 'confirmed'],
        ]);
        $request->user()->update(['password' => $data['password']]);
        $this->audit('UPDATE', 'Profile', $request->user(), 'password');

        return back()->with('success', 'Password changed.');
    }

    public function avatar(Request $request): StreamedResponse
    {
        abort_unless($request->user()->avatar_path && Storage::exists($request->user()->avatar_path), 404);

        return Storage::response($request->user()->avatar_path);
    }
}
