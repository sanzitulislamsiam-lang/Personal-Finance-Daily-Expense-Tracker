<?php

namespace App\Http\Controllers;

use App\Models\AppNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** R19: the bell in the top bar. public/js/app.js asks feed() for news once a minute. */
class NotificationController extends Controller
{
    public function feed(Request $request): JsonResponse
    {
        $mine = $request->user()->appNotifications()->where('in_app', true);

        return response()->json([
            'unread' => (clone $mine)->where('is_read', false)->count(),
            'items' => $mine->latest('id')->limit(15)->get()->map(fn (AppNotification $n) => [
                'id' => $n->id,
                'title' => $n->title,
                'message' => $n->message,
                'read' => $n->is_read,
                'time' => $n->created_at->diffForHumans(),
            ]),
        ]);
    }

    public function readAll(Request $request): RedirectResponse
    {
        $request->user()->appNotifications()->where('is_read', false)->update(['is_read' => true]);

        return back();
    }
}
