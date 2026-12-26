<?php

namespace App\Http\Controllers\Api\V1\Customer;

use App\Http\Controllers\Controller;
use App\Http\Resources\MenuItemResource;
use App\Http\Resources\OrderResource;
use App\Models\Category;
use App\Models\RestaurantTable;
use App\Models\Setting;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;

class MenuController extends Controller
{
    public function show(string $qrToken): JsonResponse
    {
        $table = $this->resolveActiveTable($qrToken);
        $setting = Setting::current();
        $openSession = $table->openSession()->first();

        $categories = Category::query()
            ->active()
            ->ordered()
            ->with(['menuItems' => fn ($query) => $query->ordered()])
            ->get();

        return response()->json([
            'restaurant' => [
                'name_ar' => $setting->restaurant_name_ar,
                'name_en' => $setting->restaurant_name_en,
                'currency_code' => $setting->currency_code,
                'currency_symbol_ar' => $setting->currency_symbol_ar,
                'currency_symbol_en' => $setting->currency_symbol_en,
                'water_tissues_name_ar' => $setting->water_tissues_name_ar,
                'water_tissues_name_en' => $setting->water_tissues_name_en,
                'water_tissues_price' => (float) $setting->water_tissues_price,
                'tax_enabled' => $setting->tax_enabled,
                'tax_rate' => $setting->tax_enabled ? (float) $setting->tax_rate : 0.0,
                'service_charge_enabled' => $setting->service_charge_enabled,
                'service_charge_rate' => $setting->service_charge_enabled ? (float) $setting->service_charge_rate : 0.0,
            ],
            'table' => [
                'id' => $table->id,
                'table_number' => $table->table_number,
                'label_ar' => $table->label_ar,
                'label_en' => $table->label_en,
            ],
            'session' => [
                'has_open_session' => $openSession !== null,
                'session_code' => $openSession?->session_code,
                'water_tissues_charged' => $openSession?->water_tissues_charged ?? false,
                'water_tissues_price_snapshot' => (float) ($openSession?->water_tissues_price_snapshot ?? 0),
                'orders_count' => $openSession ? $openSession->orders()->count() : 0,
            ],
            'categories' => $categories->map(fn (Category $cat): array => [
                'id' => $cat->id,
                'name_ar' => $cat->name_ar,
                'name_en' => $cat->name_en,
                'description_ar' => $cat->description_ar,
                'description_en' => $cat->description_en,
                'sort_order' => $cat->sort_order,
                'items' => MenuItemResource::collection($cat->menuItems)->resolve(),
            ])->values(),
        ]);
    }

    public function session(string $qrToken, OrderService $orderService): JsonResponse
    {
        $table = $this->resolveActiveTable($qrToken);
        $openSession = $table->openSession()->first();

        if (! $openSession) {
            return response()->json([
                'has_open_session' => false,
                'session' => null,
                'orders' => [],
                'totals' => null,
            ]);
        }

        $orders = $openSession->orders()
            ->with(['items', 'table:id,table_number,label_ar,label_en'])
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'has_open_session' => true,
            'session' => [
                'id' => $openSession->id,
                'session_code' => $openSession->session_code,
                'status' => $openSession->status->value,
                'water_tissues_charged' => $openSession->water_tissues_charged,
                'water_tissues_price_snapshot' => (float) $openSession->water_tissues_price_snapshot,
                'opened_at' => $openSession->opened_at?->toIso8601String(),
            ],
            'orders' => OrderResource::collection($orders)->resolve(),
            'totals' => $orderService->calculateSessionTotals($openSession),
        ]);
    }

    private function resolveActiveTable(string $qrToken): RestaurantTable
    {
        $normalized = strtolower(trim($qrToken));
        abort_if(strlen($normalized) !== 48, 404, app()->getLocale() === 'ar' ? 'رمز الطاولة غير صالح.' : 'Invalid table QR token.');

        $table = RestaurantTable::query()
            ->where('qr_token', $normalized)
            ->where('is_active', true)
            ->first();

        abort_if(! $table, 404, app()->getLocale() === 'ar' ? 'الطاولة غير موجودة أو غير مفعّلة.' : 'Table not found or inactive.');

        return $table;
    }
}
