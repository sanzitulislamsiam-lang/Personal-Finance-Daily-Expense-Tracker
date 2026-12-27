<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** R1 */
class ProfileTest extends TestCase
{
    public function test_profile_currency_photo_and_password(): void
    {
        Storage::fake();
        $user = $this->user();
        $this->actingAs($user)->put('/profile', [
            'name' => 'New Name', 'preferred_currency' => 'USD', 'mask_balances' => '1',
            'avatar' => UploadedFile::fake()->image('me.png'),
        ])->assertSessionHasNoErrors();
        $user->refresh();
        $this->assertSame(['New Name', 'USD', true], [$user->name, $user->preferred_currency, $user->mask_balances]);
        Storage::assertExists($user->avatar_path);
        $this->get('/profile/avatar')->assertOk();
        $this->get('/profile')->assertSee('class="dark masked"', false);

        $this->put('/profile', ['name' => 'A', 'preferred_currency' => 'EUR'])->assertSessionHasErrors('preferred_currency');
        $this->put('/profile/password', ['current_password' => 'nope', 'password' => 'another1', 'password_confirmation' => 'another1'])->assertSessionHasErrors('current_password');
        $this->put('/profile/password', ['current_password' => 'secret123', 'password' => 'another1', 'password_confirmation' => 'another1'])->assertSessionHasNoErrors();
        $this->assertTrue(Hash::check('another1', $user->refresh()->password));
    }
}
