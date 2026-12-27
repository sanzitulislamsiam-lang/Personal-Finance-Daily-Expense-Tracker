<?php

namespace Tests\Feature;

use App\Models\Transaction;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** R7 */
class ReceiptTest extends TestCase
{
    public function test_receipt_upload_view_remove_and_privacy(): void
    {
        Storage::fake();
        $user = $this->user();
        $account = $this->account($user);
        $this->actingAs($user);

        $this->post('/expenses', $this->form($account, 'Groceries', 10, ['receipt' => UploadedFile::fake()->create('virus.pdf', 10, 'application/pdf')]))->assertSessionHasErrors('receipt');
        $this->post('/expenses', $this->form($account, 'Groceries', 10, ['receipt' => UploadedFile::fake()->image('big.jpg')->size(5121)]))->assertSessionHasErrors('receipt');
        $this->post('/expenses', $this->form($account, 'Groceries', 10, ['receipt' => UploadedFile::fake()->image('r.jpg')]))->assertSessionHasNoErrors();

        $t = Transaction::first();
        Storage::assertExists($t->receipt_path);
        $this->get("/receipts/{$t->id}")->assertOk();
        $this->actingAs($this->user())->get("/receipts/{$t->id}")->assertNotFound();

        $this->actingAs($user)->delete("/receipts/{$t->id}");
        Storage::assertMissing($t->receipt_path);
        $this->assertNull($t->refresh()->receipt_path);
    }
}
