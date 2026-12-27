<?php

namespace Tests\Feature;

use App\Services\ReportService;
use Tests\InsightsTestCase;

/** R16 */
class ReportTest extends InsightsTestCase
{
    public function test_monthly_report(): void
    {
        $this->me->budgets()->create(['category_id' => $this->category('Shopping')->id, 'monthly_limit' => 500, 'month' => 8, 'year' => 2026]);
        $report = app(ReportService::class)->monthly($this->me, 8, 2026);
        $this->assertSame([2000.0, 1000.0], [$report['totals']['income'], $report['totals']['expense']]);
        $this->assertSame(150.0, $report['changes']['expense']); // 400 -> 1000
        $this->assertNull($report['changes']['income']); // nothing in July
        $this->assertSame([70, 'Good'], [$report['health']['score'], $report['health']['rating']]); // 45 + 25 + 0

        $history = app(ReportService::class)->history($this->me, 8, 2026);
        $this->assertSame([0.0, 0.0, 0.0, 0.0, 400.0, 1000.0], $history->pluck('expense')->all());
        $this->get('/reports?month=8&year=2026')->assertOk()->assertSee('Limit reached');
        $this->get('/reports?month=99')->assertOk();
    }
}
