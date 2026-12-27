<?php

namespace App\Http\Controllers;

use App\Http\Requests\SearchRequest;
use App\Services\ExportService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\View\View;

/** R17: export data as CSV, PDF or JSON */
class ExportController extends Controller
{
    public function __construct(private ExportService $service) {}

    public function index(SearchRequest $request): View
    {
        $dataset = $this->datasetName($request);

        return view('exports.index', [
            'dataset' => $dataset,
            'data' => $this->service->dataset($request->user(), $dataset, $request->validated()),
        ]);
    }

    public function download(SearchRequest $request, string $format): Response
    {
        return $this->service->download($request->user(), $this->datasetName($request), $format, $request->validated());
    }

    private function datasetName(Request $request): string
    {
        $name = (string) $request->query('dataset');

        return isset(ExportService::DATASETS[$name]) ? $name : 'transactions';
    }
}
