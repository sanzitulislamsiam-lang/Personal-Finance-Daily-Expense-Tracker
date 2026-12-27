<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/** R3: 4-digit PIN, section locks and brute-force protection */
class PinService
{
    public const MAX_ATTEMPTS = 5;
    public const LOCKOUT_MINUTES = 5;
    public const UNLOCK_MINUTES = 10;

    private const SESSION_KEY = 'pin_unlocked_until';

    /** Is this section locked by the user and not opened with the PIN yet? */
    public function isLocked(User $user, string $section): bool
    {
        return $user->hasPin()
            && in_array($section, $user->locked_sections ?? [], true)
            && ! $this->isUnlocked();
    }

    public function isUnlocked(): bool
    {
        return session(self::SESSION_KEY, 0) > now()->timestamp;
    }

    public function unlock(User $user, ?string $pin): void
    {
        $this->verify($user, $pin);
        session([self::SESSION_KEY => now()->addMinutes(self::UNLOCK_MINUTES)->timestamp]);
    }

    public function lockNow(): void
    {
        session()->forget(self::SESSION_KEY);
    }

    public function setPin(User $user, string $pin): void
    {
        $user->forceFill([
            'pin_hash' => Hash::make($pin),
            'pin_failed_attempts' => 0,
            'pin_locked_until' => null,
        ])->save();
    }

    public function removePin(User $user): void
    {
        $user->forceFill([
            'pin_hash' => null,
            'locked_sections' => [],
            'pin_failed_attempts' => 0,
            'pin_locked_until' => null,
        ])->save();
        $this->lockNow();
    }

    /**
     * Throws a validation error unless the PIN is correct.
     *
     * The attempt is used up BEFORE the PIN is compared, with a single conditional UPDATE.
     * So many requests sent at the same moment still get only MAX_ATTEMPTS guesses.
     */
    public function verify(User $user, ?string $pin, string $field = 'pin'): void
    {
        $row = fn () => User::whereKey($user->id);

        // 1. forget a lock-out that is already over
        $row()->where('pin_locked_until', '<=', now())
            ->update(['pin_failed_attempts' => 0, 'pin_locked_until' => null]);

        // 2. use up one attempt (matches no row when the user is locked out)
        $reserved = $row()->whereNull('pin_locked_until')
            ->where('pin_failed_attempts', '<', self::MAX_ATTEMPTS)
            ->increment('pin_failed_attempts');

        if (! $reserved) {
            $this->failLockedOut($user, $field);
        }

        $user->refresh();

        // 3. compare
        if ($user->hasPin() && Hash::check((string) $pin, $user->pin_hash)) {
            $row()->update(['pin_failed_attempts' => 0]);

            return;
        }

        $left = self::MAX_ATTEMPTS - $user->pin_failed_attempts;
        if ($left <= 0) {
            $this->failLockedOut($user, $field);
        }

        throw ValidationException::withMessages([$field => "Incorrect PIN. {$left} attempt(s) left."]);
    }

    private function failLockedOut(User $user, string $field): never
    {
        User::whereKey($user->id)->whereNull('pin_locked_until')
            ->update(['pin_locked_until' => now()->addMinutes(self::LOCKOUT_MINUTES)]);

        $minutes = max(1, (int) ceil(now()->diffInSeconds($user->refresh()->pin_locked_until) / 60));

        throw ValidationException::withMessages([
            $field => "Too many wrong PIN attempts. Try again in {$minutes} minute(s).",
        ]);
    }
}
