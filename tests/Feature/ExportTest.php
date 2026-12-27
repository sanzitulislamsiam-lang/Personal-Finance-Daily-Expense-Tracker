<?php

namespace Tests\Feature;

use App\Services\ExportService;
use Tests\InsightsTestCase;

/** R17 */
class ExportTest extends InsightsTestCase
{
    public function test_exports(): void
    {
        $csv = $this->get('/export/csv?dataset=transactions&type=Expense')->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8')->getContent();
        $this->assertSame(4, substr_count($csv, "\n")); // heading + 3 expenses
        $this->assertStringContainsString('2026-08-31,Expense,Shopping,"My bKash","Mobile Wallet",700,"Eid 50% sale","ঈদ; gift"', $csv);

        foreach (array_keys(ExportService::DATASETS) as $dataset) {
            $this->assertStringStartsWith('%PDF', $this->get("/export/pdf?dataset={$dataset}")->assertOk()->getContent());
            $this->assertIsArray(json_decode($this->get("/export/json?dataset={$dataset}")->assertOk()->getContent(), true)['rows']);
        }
        $this->get('/export/exe')->assertNotFound();
        $this->assertStringContainsString("'=SUM(A1)", app(ExportService::class)->csv(['a'], [['=SUM(A1)']]));
    }
}
