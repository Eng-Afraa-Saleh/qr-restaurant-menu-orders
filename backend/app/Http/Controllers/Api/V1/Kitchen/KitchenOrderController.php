<?php

namespace App\Http\Controllers\Api\V1\Kitchen;

use App\Enums\OrderStatus;
use App\Events\OrderStatusUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Kitchen\UpdateOrderStatusRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Support\SafeBroadcast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KitchenOrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Order::class);

        $scope = strtolower(trim($request->string('scope', 'active')->toString()));
        $statusFilter = OrderStatus::tryFrom(strtolower(trim($request->string('status')->toString())));

        $query = Order::query()
            ->with([
                'items',
                'table:id,table_number,label_ar,label_en',
                'tableSession:id,session_code,status,water_tissues_charged,water_tissues_price_snapshot',
            ]);

        if ($statusFilter !== null) {
            $query->where('status', $statusFilter->value);
        } elseif ($scope === 'today') {
            $query->whereDate('created_at', today());
        } else {
            // Default active queue for kitchen screen
            $query->whereIn('status', [
                OrderStatus::New->value,
                OrderStatus::Preparing->value,
                OrderStatus::Ready->value,
            ]);
        }

        $orders = $query
            ->orderByRaw("CASE status WHEN 'new' THEN 1 WHEN 'preparing' THEN 2 WHEN 'ready' THEN 3 WHEN 'served' THEN 4 ELSE 5 END")
            ->orderBy('created_at')
            ->get();

        $counts = Order::query()
            ->where(function ($q): void {
                $q->whereIn('status', [
                    OrderStatus::New->value,
                    OrderStatus::Preparing->value,
                    OrderStatus::Ready->value,
                ])->orWhereDate('created_at', today());
            })
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        return response()->json([
            'data' => OrderResource::collection($orders),
            'counts' => [
                'new' => (int) ($counts[OrderStatus::New->value] ?? 0),
                'preparing' => (int) ($counts[OrderStatus::Preparing->value] ?? 0),
                'ready' => (int) ($counts[OrderStatus::Ready->value] ?? 0),
                'served' => (int) ($counts[OrderStatus::Served->value] ?? 0),
                'cancelled' => (int) ($counts[OrderStatus::Cancelled->value] ?? 0),
            ],
        ]);
    }

    public function updateStatus(UpdateOrderStatusRequest $request, Order $order): JsonResponse
    {
        $this->authorize('updateStatus', $order);

        $isArabic = app()->getLocale() === 'ar';
        $data = $request->validated();
        $nextStatus = OrderStatus::from($data['status']);
        $cancelReason = isset($data['cancel_reason']) ? trim((string) $data['cancel_reason']) : null;
        $cancelReason = $cancelReason !== '' ? $cancelReason : null;

        $updatedOrder = DB::transaction(function () use ($order, $nextStatus, $cancelReason, $request, $isArabic): Order {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            $currentStatus = $locked->status;

            if ($currentStatus === $nextStatus) {
                return $locked;
            }

            if (! $currentStatus->canTransitionTo($nextStatus)) {
                $fromLabel = $currentStatus->label($isArabic ? 'ar' : 'en');
                $toLabel = $nextStatus->label($isArabic ? 'ar' : 'en');

                throw ValidationException::withMessages([
                    'status' => [
                        $isArabic
                            ? "لا يمكن تغيير حالة الطلب من \"{$fromLabel}\" إلى \"{$toLabel}\"."
                            : "Cannot change order status from \"{$fromLabel}\" to \"{$toLabel}\".",
                    ],
                ]);
            }

            $updates = [
                'status' => $nextStatus,
                'status_updated_by' => $request->user()->id,
            ];

            if ($nextStatus === OrderStatus::Preparing && ! $locked->preparing_at) {
                $updates['preparing_at'] = now();
            } elseif ($nextStatus === OrderStatus::Ready && ! $locked->ready_at) {
                $updates['ready_at'] = now();
            } elseif ($nextStatus === OrderStatus::Served && ! $locked->served_at) {
                $updates['served_at'] = now();
            } elseif ($nextStatus === OrderStatus::Cancelled) {
                $updates['cancelled_at'] = now();
                $updates['cancel_reason'] = $cancelReason;
            }

            $locked->forceFill($updates)->save();

            OrderStatusLog::query()->create([
                'order_id' => $locked->id,
                'from_status' => $currentStatus,
                'to_status' => $nextStatus,
                'changed_by' => $request->user()->id,
                'reason' => $nextStatus === OrderStatus::Cancelled ? $cancelReason : null,
                'created_at' => now(),
            ]);

            DB::afterCommit(function () use ($locked): void {
                SafeBroadcast::run(
                    fn () => event(new OrderStatusUpdated($locked)),
                    OrderStatusUpdated::class
                );
            });

            return $locked;
        });

        $updatedOrder->load([
            'items',
            'table:id,table_number,label_ar,label_en',
            'tableSession:id,session_code,status,water_tissues_charged,water_tissues_price_snapshot',
        ]);

        return response()->json([
            'data' => new OrderResource($updatedOrder),
        ]);
    }
}
