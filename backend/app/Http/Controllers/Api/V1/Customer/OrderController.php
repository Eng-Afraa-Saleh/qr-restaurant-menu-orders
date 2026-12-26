<?php

namespace App\Http\Controllers\Api\V1\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\PlaceOrderRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\RestaurantTable;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;

class OrderController extends Controller
{
    public function store(
        PlaceOrderRequest $request,
        string $qrToken,
        OrderService $orderService
    ): JsonResponse {
        $table = $this->resolveActiveTable($qrToken);
        $data = $request->validated();

        $result = $orderService->placeOrder(
            table: $table,
            itemsPayload: $data['items'],
            customerNotes: $data['customer_notes'] ?? null,
            idempotencyKey: $data['idempotency_key']
        );

        return response()->json([
            'duplicate' => $result['duplicate'],
            'data' => new OrderResource($result['order']),
        ], $result['duplicate'] ? 200 : 201);
    }

    public function show(string $qrToken, int $orderId): JsonResponse
    {
        $table = $this->resolveActiveTable($qrToken);

        $order = Order::query()
            ->with(['items', 'table:id,table_number,label_ar,label_en', 'tableSession:id,session_code,status,water_tissues_charged,water_tissues_price_snapshot'])
            ->where('id', $orderId)
            ->where('table_id', $table->id)
            ->first();

        abort_if(
            ! $order,
            404,
            app()->getLocale() === 'ar' ? 'الطلب غير موجود لهذه الطاولة.' : 'Order not found for this table.'
        );

        return response()->json([
            'data' => new OrderResource($order),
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
