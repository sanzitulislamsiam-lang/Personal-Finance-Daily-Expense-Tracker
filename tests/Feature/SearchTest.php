<?php

namespace Tests\Feature;

use App\Services\SearchService;
use Tests\InsightsTestCase;

/** R15 */
class SearchTest extends InsightsTestCase
{
    private function find(array $filters): array
    {
        return app(SearchService::class)->query($this->me, $filters)->orderBy('amount')->pluck('amount')->all();
    }

    public function test_search_filters(): void
    {
        $this->assertSame([300.0, 400.0, 700.0, 2000.0], $this->find([])); // never the other user's 999
        $this->assertSame([300.0, 700.0, 2000.0], $this->find(['from' => '2026-08-01', 'to' => '2026-08-31'])); // both ends included
        $this->assertSame([400.0, 700.0], $this->find(['min' => 400, 'max' => 700]));
        $this->assertSame([700.0], $this->find(['payment_types' => ['Mobile Wallet']]));
        $this->assertSame([300.0, 400.0], $this->find(['category_id' => $this->category('Groceries')->id]));
        $this->assertSame([300.0], $this->find(['q' => 'grocer', 'from' => '2026-08-01']));
        $this->assertSame([700.0], $this->find(['q' => 'BKASH']));
        $this->assertSame([700.0], $this->find(['q' => 'ঈদ']));
        $this->assertSame([700.0], $this->find(['q' => '50%'])); // % is a normal character, not a wildcard
        $this->assertSame([], $this->find(['q' => '3%0']));
        $this->assertSame([], $this->find(['q' => '_____________']));
    }

    public function test_search_page_and_bad_filters(): void
    {
        $this->get('/search?type=Expense&sort=amount_desc')->assertOk()->assertSeeInOrder(['700.00', '400.00', '300.00']);
        $this->get('/search?from=2026-08-10&to=2026-08-01')->assertRedirect('/search')->assertSessionHasErrors('to');
        $this->get('/search?min=10&max=5')->assertSessionHasErrors('max');
        $this->get('/search?type=Nonsense')->assertSessionHasErrors('type');
    }
}
