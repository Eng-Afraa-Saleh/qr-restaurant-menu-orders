<?php

namespace App\Http\Controllers\Api\V1\Operations;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Setting;
use App\Models\TableSession;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TableSessionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', TableSession::class);

        $setting = Setting::current();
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
                'totals' => $this->calculateTotals($session, $setting),
            ])->values(),
            'count' => $sessions->count(),
            'currency' => [
                'symbol_ar' => $setting->currency_symbol_ar,
                'symbol_en' => $setting->currency_symbol_en,
            ],
        ]);
    }

    /**
     * Calculate totals from eager-loaded orders to avoid per-table SQL queries.
     *
     * @return array<string, float>
     */
    private function calculateTotals(TableSession $session, Setting $setting): array
    {
        // Enum casts are objects; compare explicitly for reliable filtering.
        $activeOrders = $session->orders->filter(
            fn ($order): bool => $order->status->value !== 'cancelled'
        );

        $subtotalCents = (int) round($activeOrders->sum(
            fn ($order): float => (float) $order->items_subtotal * 100
        ));

        $waterCents = ($activeOrders->isNotEmpty() && $session->water_tissues_charged)
            ? (int) round((float) $session->water_tissues_price_snapshot * 100)
            : 0;

        $taxRate = $setting->tax_enabled ? (float) $setting->tax_rate : 0.0;
        $serviceRate = $setting->service_charge_enabled ? (float) $setting->service_charge_rate : 0.0;
        $taxableCents = $subtotalCents + $waterCents;
        $taxCents = (int) round($taxableCents * $taxRate / 100);
        $serviceCents = (int) round($taxableCents * $serviceRate / 100);

        return [
            'items_subtotal' => $subtotalCents / 100,
            'water_tissues_amount' => $waterCents / 100,
            'tax_rate' => $taxRate,
            'tax_amount' => $taxCents / 100,
            'service_charge_rate' => $serviceRate,
            'service_charge_amount' => $serviceCents / 100,
            'grand_total' => ($taxableCents + $taxCents + $serviceCents) / 100,
        ];
    }
}
