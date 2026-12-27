<?php

namespace Tests\Unit;

use App\Services\SplitBillService;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/** R18: share calculation */
class SplitSharesTest extends TestCase
{
    private function shares(float $total, string $method, array $values, string $paidBy = 'Me'): array
    {
        $people = collect($values)->map(fn ($v, $i) => ['name' => "P{$i}", 'is_owner' => $i === 0, 'share_amount' => $v, 'percentage' => $v])->all();

        return array_column(app(SplitBillService::class)->calculateShares($total, $method, $people, $paidBy), 'share_amount');
    }

    public function test_equal_shares_always_add_up(): void
    {
        $this->assertSame([33.34, 33.33, 33.33], $this->shares(100, 'Equal', [0, 0, 0]));
        foreach ([0.05, 10, 99.99, 1234.57] as $total) {
            $this->assertEqualsWithDelta($total, array_sum($this->shares($total, 'Equal', array_fill(0, 7, 0))), 0.0001);
        }
    }

    public function test_exact_shares(): void
    {
        $this->assertSame([10.1, 20.2], $this->shares(30.3, 'Exact', [10.1, 20.2]));
        $this->expectException(ValidationException::class);
        $this->shares(30.3, 'Exact', [10, 20]);
    }

    public function test_percentage_shares(): void
    {
        $this->assertSame([50.0, 30.0, 20.0], $this->shares(100, 'Percentage', [50, 30, 20]));
        $this->assertEqualsWithDelta(100, array_sum($this->shares(100, 'Percentage', [33.33, 33.33, 33.33])), 0.0001);
        $this->expectException(ValidationException::class);
        $this->shares(100, 'Percentage', [50, 30]);
    }

    public function test_two_people_with_the_same_name_are_refused(): void
    {
        $this->expectException(ValidationException::class);
        app(SplitBillService::class)->calculateShares(10, 'Equal', [['name' => 'Rafi'], ['name' => ' rafi ']], 'Me');
    }
}
