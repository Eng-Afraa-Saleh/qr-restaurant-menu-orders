<?php

namespace App\\Http\\Controllers\\Api\\V1\\Operations;

use App\\Http\\Controllers\\Controller;
use App\\Http\\Resources\\OrderResource;
use App\\Models\\Order;
use App\\Models\\TableSession;
use App\\Services\\OrderService;
use Illuminate\\Http\\JsonResponse;
use Illuminate\\Http\\Request;

class TableSessionController extends Controller
{
    public function index(Request $request, OrderService $orderService): JsonResponse
    {
        $this->authorize('viewAny', Order::class);

        $sessions = TableSession::query()
            ->open()
            ->with([
                'table:id,table_number,label_ar,label_en,seats_count,is_active',
                'orders' => fn ($query) => $query
                    ->with(['items', 'table:id,table_number,label_ar,label_en', 'tableSession:id,session_code,status,water_tissues_charged,water_tissues_price_snapshot'])
                    ->orderBy('created_at'),
            ])
            ->orderByDesc('opened_at')
            ->get();

        return response()->json([
            'data' => $sessions->map(fn (TableSession $session): array => [
                'id' => $session->id,
                'session_code' => $session->session_code,
                'status' => $session->status->value,
                'opened_at' => $session->opened_at?->toIso8601String(),
                'table' => [
                    'id' => $session->table->id,
                    'table_number' => $session->table->table_number,
                    'label_ar' => $session->table->label_ar,
                    'label_en' => $session->table->label_en,
                    'seats_count' => $session->table->seats_count,
                    'is_active' => $session->table->is_active,
                ],
                'orders' => OrderResource::collection($session->orders)->resolve(),
                'totals' => $orderService->calculateSessionTotals($session),
            ])->values(),
            'count' => $sessions->count(),
        ]);
    }
}
