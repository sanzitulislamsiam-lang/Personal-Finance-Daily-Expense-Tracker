<?php

namespace App\Http\Controllers;

use App\Services\AnalyticsService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/** R14: visual analytics dashboard */
class AnalyticsController extends Controller
{
    public function index(Request $request, AnalyticsService $service): View
    {
        $data = validator($request->query(), [
            'period' => ['nullable', Rule::in(array_keys(AnalyticsService::PERIODS))],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', ...($request->filled('from') ? ['after_or_equal:from'] : [])],
            'account_id' => ['nullable', 'integer'],
        ]);
        $error = $data->errors()->first();
        $filters = $data->fails() ? [] : $data->validated();
        $period = $filters['period'] ?? '30d';

        return view('analytics.index', $service->dashboard(
            $request->user(), $period, $filters['from'] ?? null, $filters['to'] ?? null, $filters['account_id'] ?? null
        ) + [
            'period' => $period,
            'filterError' => $error,
            'accountList' => $request->user()->accounts()->active()->orderBy('name')->get(),
        ]);
    }
}
