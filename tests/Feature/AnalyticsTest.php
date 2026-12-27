<?php

namespace Tests\Feature;

use App\Services\AnalyticsService;
use Tests\InsightsTestCase;

/** R14 */
class AnalyticsTest extends InsightsTestCase
{
    public function test_analytics_numbers(): void
    {
        $service = app(AnalyticsService::class);
        $data = $service->dashboard($this->me, 'custom', '2026-08-01', '2026-08-31', null);
        $this->assertSame([2000.0, 1000.0, 1000.0, 50.0], [$data['summary']['income'], $data['summary']['expense'], $data['summary']['net'], $data['summary']['savings_rate']]);
        $this->assertSame([70.0, 30.0], $data['expenses']->pluck('percentage')->all());
        $this->assertCount(31, $data['trend']['labels']);
        $this->assertSame(700.0, $data['trend']['expense'][30]);

        $this->assertSame('2026-08-09', $service->range('7d')[0]->toDateString());
        $this->assertSame('2026-03-01', $service->range('6m')[0]->toDateString());
        $year = $service->dashboard($this->me, '1y', null, null, null)['trend'];
        $this->assertCount(12, $year['labels']);
        $this->assertSame([400.0, 300.0], array_slice($year['expense'], -2));
        $this->get('/analytics?period=custom&from=2026-08-10&to=2026-08-01')->assertOk()->assertSee('Showing the last 30 days');
    }
}
