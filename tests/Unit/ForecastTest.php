<?php

namespace Tests\Unit;

use App\Models\Budget;
use App\Models\Category;
use App\Models\RecurringTransaction;
use App\Models\Transaction;
use App\Services\ForecastService;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** R9: the calculation only, with hand-made data for 10 June 2026 (30 days) */
class ForecastTest extends TestCase
{
    private function build(array $expenses, array $schedules = [], array $budgets = [], string $now = '2026-06-10 15:00'): array
    {
        return app(ForecastService::class)->build(
            CarbonImmutable::parse($now),
            collect($expenses)->map(fn ($e) => new Transaction(['amount' => $e[0], 'date' => $e[1], 'category_id' => 1, 'is_recurring' => $e[2] ?? false])),
            collect($schedules)->map(fn ($s) => new RecurringTransaction($s + ['title' => 'Bill', 'category_id' => 1, 'frequency' => 'Monthly'])),
            collect($budgets)->map(fn ($limit) => new Budget(['category_id' => 1, 'monthly_limit' => $limit])),
            collect([1 => (new Category)->forceFill(['id' => 1, 'parent_id' => null, 'name' => 'Food', 'color' => '#000000'])->setRelation('parent', null)]),
        );
    }

    public function test_formula(): void
    {
        // everyday 1000 in 10 days = 100 a day; rent 500 was paid automatically; 300 is logged for the 20th
        $f = $this->build(
            [[400, '2026-06-01'], [600, '2026-06-08'], [500, '2026-06-02', true], [300, '2026-06-20']],
            [['amount' => 200, 'next_due_date' => '2026-06-25']],
            [4000],
        );
        $this->assertSame([1500.0, 100.0, 20], [$f['spent'], $f['velocity'], $f['days_remaining']]);
        $this->assertSame(1500.0 + 100 * 20 + 200 + 300, $f['projected']); // 4000
        $this->assertSame(4000.0, end($f['series']['projected'])); // the chart ends at the same number
        $this->assertSame(1500.0, $f['series']['actual'][9]);
        $this->assertNull($f['series']['actual'][10]);
        $this->assertSame([4000.0, 'watch'], [$f['budgets'][0]['projected'], $f['budgets'][0]['status']]);
        $this->assertSame(100.0, $f['budgets'][0]['safe_daily']); // (4000 - 1500 - 500) / 20
    }

    public function test_nothing_logged_and_last_day_of_the_month(): void
    {
        $this->assertSame(0.0, $this->build([])['projected']);
        $f = $this->build([[90, '2026-06-01']], [], [], '2026-06-30 23:00');
        $this->assertSame([0, 90.0], [$f['days_remaining'], $f['projected']]);
    }

    public function test_upcoming_bills(): void
    {
        $dates = fn (array $s) => app(ForecastService::class)->upcomingBills(
            collect([new RecurringTransaction($s + ['title' => 'B', 'amount' => 1])]), CarbonImmutable::parse('2026-06-10')
        )->map(fn ($b) => $b['date']->toDateString().($b['overdue'] ? ' overdue' : ''))->all();

        $this->assertSame(['2026-06-12', '2026-06-19', '2026-06-26'], $dates(['frequency' => 'Weekly', 'next_due_date' => '2026-06-12']));
        $this->assertSame(['2026-06-12', '2026-06-19'], $dates(['frequency' => 'Weekly', 'next_due_date' => '2026-06-12', 'end_date' => '2026-06-20']));
        $this->assertSame(['2026-06-10 overdue'], $dates(['frequency' => 'Monthly', 'next_due_date' => '2026-06-05']));
        $this->assertSame([], $dates(['frequency' => 'Monthly', 'next_due_date' => '2026-07-01']));
    }

    #[DataProvider('trends')]
    public function test_trend(float $recent, float $average, string $expected): void
    {
        $this->assertSame($expected, app(ForecastService::class)->trend($recent, $average));
    }

    public static function trends(): array
    {
        return [[120, 100, 'rising'], [80, 100, 'falling'], [110, 100, 'steady'], [50, 0, 'steady']];
    }

    public function test_recent_velocity_does_not_look_into_the_previous_month(): void
    {
        $service = app(ForecastService::class);
        $expenses = collect([new Transaction(['amount' => 90, 'date' => '2026-06-02'])]);
        $this->assertSame(30.0, (float) $service->recentVelocity($expenses, CarbonImmutable::parse('2026-06-03'))); // 3 days, not 7
        $this->assertSame(0.0, (float) $service->recentVelocity($expenses, CarbonImmutable::parse('2026-06-09')));
    }
}
