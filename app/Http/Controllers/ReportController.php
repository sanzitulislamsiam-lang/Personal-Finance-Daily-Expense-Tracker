<?php

namespace App\Http\Controllers;

use App\Services\ReportService;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** R16: monthly summary reports */
class ReportController extends Controller
{
    public function index(Request $request, ReportService $service): View
    {
        $date = $this->selectedMonth($request);

        return view('reports.index', $service->monthly($request->user(), $date->month, $date->year) + [
            'history' => $service->history($request->user(), $date->month, $date->year),
        ]);
    }
}
