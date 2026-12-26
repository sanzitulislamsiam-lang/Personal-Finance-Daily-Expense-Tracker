<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/** Register, login, guests */
class AuthTest extends TestCase
{
    public function test_register_stores_a_bcrypt_hash_and_signs_in(): void
    {
        $this->post('/register', [
            'name' => 'Siam', 'email' => 'siam@example.com', 'password' => 'secret123', 'password_confirmation' => 'secret123', 'preferred_currency' => 'BDT',
        ])->assertRedirect('/');

        $this->assertAuthenticated();
        $hash = User::first()->password;
        $this->assertStringStartsWith('$2y$', $hash);
        $this->assertTrue(Hash::check('secret123', $hash));
    }

    public function test_same_email_and_wrong_password_are_refused(): void
    {
        $user = $this->user();
        $this->post('/register', ['name' => 'X', 'email' => $user->email, 'password' => 'secret123', 'password_confirmation' => 'secret123', 'preferred_currency' => 'BDT'])
            ->assertSessionHasErrors('email');
        $this->post('/login', ['email' => $user->email, 'password' => 'wrong'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }
}
