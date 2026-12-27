<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** R20: activity history. Read-only on purpose: there is no route to change or delete a row. */
class AuditLogController extends Controller
{
    public function index(Request $request): View
    {
        $valid = fn (string $key, array $allowed) => in_array($request->query($key), $allowed, true) ? $request->query($key) : null;
        $date = fn (string $key) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $request->query($key)) ? $request->query($key) : null;
        $search = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_substr(trim((string) $request->query('q')), 0, 100));

        return view('audit.index', [
            'logs' => $request->user()->auditLogs()
                ->when($valid('action', AuditLog::ACTIONS), fn ($q, $v) => $q->where('action', $v))
                ->when($valid('entity', AuditLog::ENTITIES), fn ($q, $v) => $q->where('entity_type', $v))
                ->when($date('from'), fn ($q, $v) => $q->whereDate('created_at', '>=', $v))
                ->when($date('to'), fn ($q, $v) => $q->whereDate('created_at', '<=', $v))
                ->when($search !== '', fn ($q) => $q->whereRaw("description LIKE ? ESCAPE '!'", ["%{$search}%"]))
                ->latest('id')->paginate(20)->withQueryString(),
        ]);
    }
}
