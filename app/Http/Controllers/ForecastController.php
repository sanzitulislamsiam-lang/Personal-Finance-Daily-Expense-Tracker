<?php

namespace App\Http\Controllers;

use App\Services\ForecastService;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** R9: predictive expense forecasting */
class ForecastController extends Controller
{
    public function index(Request $request, ForecastService $service): View
    {
        return view('forecast.index', ['f' => $service->forUser($request->user())]);
    }
}
