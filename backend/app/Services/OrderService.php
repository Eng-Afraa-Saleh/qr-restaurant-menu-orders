<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\SessionStatus;
use App\Events\CustomerOrderCreated;
use App\Events\OrderCreated;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Models\RestaurantTable;
use App\Models\Setting;
use App\Models\TableSession;
use App\Support\SafeBroadcast;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class OrderService
{
    /**
     * Place an order strictly calculating prices on the server, adding mandatory
     * water & tissues once per open table session, and guaranteeing idempotency.
     *
     * @param  list<array{menu_item_id: int, quantity: int, notes?: string|null}>  $itemsPayload
     * @return array{order: Order, duplicate: bool}
     */
    public function placeOrder(
        RestaurantTable $table,
        array $itemsPayload,
        ?string $customerNotes,
        string $idempotencyKey
    ): array {
        $isArabic = app()->getLocale() === 'ar';

        // Fast idempotency check before entering heavy transaction
        $existingOrder = Order::query()
            ->with(['items', 'table:id,table_number,label_ar,label_en', 'tableSession:id,session_code,status,water_tissues_charged,water_tissues_price_snapshot'])
            ->where('idempotency_key', $idempotencyKey)
            ->first();

        if ($existingOrder) {
            if ($existingOrder->table_id !== $table->id) {
                throw new ConflictHttpException(
                    $isArabic
                        ? 'مفتاح الطلب مستخدم بالفعل لطاولة أخرى.'
                        : 'This order key is already associated with another table.'
                );
            }

            return ['order' => $existingOrder, 'duplicate' => true];
        }

        try {
            return DB::transaction(function () use ($table, $itemsPayload, $customerNotes, $idempotencyKey, $isArabic): array {
                // Serialize concurrent orders for the same table
                $lockedTable = RestaurantTable::query()
                    ->whereKey($table->id)
                    ->where('is_active', true)
                    ->lockForUpdate()
                    ->firstOrFail();

                // Re-check idempotency inside lock
                $duplicate = Order::query()
                    ->with(['items', 'table:id,table_number,label_ar,label_en', 'tableSession:id,session_code,status,water_tissues_charged,water_tissues_price_snapshot'])
                    ->where('idempotency_key', $idempotencyKey)
                    ->first();

                if ($duplicate) {
                    if ($duplicate->table_id !== $lockedTable->id) {
                        throw new ConflictHttpException(
                            $isArabic
                                ? 'مفتاح الطلب مستخدم بالفعل لطاولة أخرى.'
                                : 'This order key is already associated with another table.'
                        );
                    }

                    return ['order' => $duplicate, 'duplicate' => true];
                }

                // Resolve or create the open session for this table
                $session = TableSession::query()
                    ->where('table_id', $lockedTable->id)
                    ->where('status', SessionStatus::Open->value)
                    ->lockForUpdate()
                    ->first();

                if (! $session) {
                    $session = TableSession::query()->create([
                        'table_id' => $lockedTable->id,
                        'session_code' => TableSession::generateSessionCode(),
                        'status' => SessionStatus::Open,
                        'water_tissues_charged' => false,
                        'water_tissues_price_snapshot' => 0.00,
                        'opened_at' => now(),
                    ]);
                }

                // Fetch authoritative menu items from database (ignore any client-sent prices)
                $itemIds = array_values(array_unique(array_map(
                    fn (array $row): int => (int) $row['menu_item_id'],
                    $itemsPayload
                )));

                $menuItems = MenuItem::query()
                    ->with('category:id,is_active')
                    ->whereIn('id', $itemIds)
                    ->get()
                    ->keyBy('id');

                $lineSnapshots = [];
                $itemsSubtotalCents = 0;

                foreach ($itemsPayload as $row) {
                    $itemId = (int) $row['menu_item_id'];
                    $qty = (int) $row['quantity'];
                    $note = isset($row['notes']) ? trim((string) $row['notes']) : null;
                    $note = $note !== '' ? $note : null;

                    /** @var MenuItem|null $menuItem */
                    $menuItem = $menuItems->get($itemId);

                    if (! $menuItem || ! $menuItem->category || ! $menuItem->category->is_active) {
                        throw ValidationException::withMessages([
                            'items' => [
                                $isArabic
                                    ? 'إحدى المواد المختارة غير موجودة أو غير متاحة في القائمة.'
                                    : 'One of the selected items is not available on the menu.',
                            ],
                        ]);
                    }

                    if (! $menuItem->is_available) {
                        $label = $isArabic ? $menuItem->name_ar : $menuItem->name_en;
                        throw ValidationException::withMessages([
                            'items' => [
                                $isArabic
                                    ? "المادة \"{$label}\" غير متوفرة حالياً. يرجى إزالتها من السلة."
                                    : "\"{$label}\" is currently unavailable. Please remove it from your cart.",
                            ],
                        ]);
                    }

                    $unitPriceCents = (int) round(((float) $menuItem->price) * 100);
                    $lineTotalCents = $unitPriceCents * $qty;
                    $itemsSubtotalCents += $lineTotalCents;

                    $lineSnapshots[] = [
                        'menu_item_id' => $menuItem->id,
                        'item_name_ar_snapshot' => $menuItem->name_ar,
                        'item_name_en_snapshot' => $menuItem->name_en,
                        'unit_price_snapshot' => $unitPriceCents / 100,
                        'quantity' => $qty,
                        'line_total' => $lineTotalCents / 100,
                        'is_mandatory_addon' => false,
                        'notes' => $note,
                    ];
                }

                // Mandatory water & tissues: automatically added ONCE per open table session
                $setting = Setting::current();
                $includesWater = false;
                $waterAmountCents = 0;

                if (! $session->water_tissues_charged) {
                    $waterAmountCents = (int) round(max(0, (float) $setting->water_tissues_price) * 100);
                    $includesWater = true;

                    $session->forceFill([
                        'water_tissues_charged' => true,
                        'water_tissues_price_snapshot' => $waterAmountCents / 100,
                    ])->save();
                }

                $itemsSubtotal = $itemsSubtotalCents / 100;
                $waterAmount = $waterAmountCents / 100;
                $orderTotal = ($itemsSubtotalCents + $waterAmountCents) / 100;

                $cleanedNotes = $customerNotes !== null ? trim($customerNotes) : null;
                $cleanedNotes = $cleanedNotes !== '' ? $cleanedNotes : null;

                $order = Order::query()->create([
                    'order_number' => Order::generateOrderNumber(),
                    'table_session_id' => $session->id,
                    'table_id' => $lockedTable->id,
                    'idempotency_key' => $idempotencyKey,
                    'status' => OrderStatus::New,
                    'includes_water_tissues' => $includesWater,
                    'water_tissues_amount' => $waterAmount,
                    'items_subtotal' => $itemsSubtotal,
                    'order_total' => $orderTotal,
                    'customer_notes' => $cleanedNotes,
                ]);

                if ($includesWater) {
                    OrderItem::query()->create([
                        'order_id' => $order->id,
                        'menu_item_id' => null,
                        'item_name_ar_snapshot' => $setting->water_tissues_name_ar,
                        'item_name_en_snapshot' => $setting->water_tissues_name_en,
                        'unit_price_snapshot' => $waterAmount,
                        'quantity' => 1,
                        'line_total' => $waterAmount,
                        'is_mandatory_addon' => true,
                        'notes' => null,
                    ]);
                }

                foreach ($lineSnapshots as $snapshot) {
                    OrderItem::query()->create($snapshot + ['order_id' => $order->id]);
                }

                OrderStatusLog::query()->create([
                    'order_id' => $order->id,
                    'from_status' => null,
                    'to_status' => OrderStatus::New,
                    'changed_by' => null,
                    'reason' => null,
                    'created_at' => now(),
                ]);

                $order->load([
                    'items',
                    'table:id,table_number,label_ar,label_en',
                    'tableSession:id,session_code,status,water_tissues_charged,water_tissues_price_snapshot',
                ]);

                DB::afterCommit(function () use ($order): void {
                    SafeBroadcast::run(
                        fn () => event(new OrderCreated($order)),
                        OrderCreated::class
                    );
                    SafeBroadcast::run(
                        fn () => event(new CustomerOrderCreated($order)),
                        CustomerOrderCreated::class
                    );
                });

                return ['order' => $order, 'duplicate' => false];
            });
        } catch (QueryException $e) {
            // Gracefully handle concurrent duplicate submission hitting UNIQUE(idempotency_key)
            $replayed = Order::query()
                ->with(['items', 'table:id,table_number,label_ar,label_en', 'tableSession:id,session_code,status,water_tissues_charged,water_tissues_price_snapshot'])
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($replayed && $replayed->table_id === $table->id) {
                return ['order' => $replayed, 'duplicate' => true];
            }

            throw $e;
        }
    }

    /**
     * Compute estimated consolidated totals for an open table session.
     *
     * @return array<string, float>
     */
    public function calculateSessionTotals(TableSession $session): array
    {
        $nonCancelledOrders = $session->orders()
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->get(['items_subtotal', 'water_tissues_amount']);

        $itemsSubtotalCents = 0;
        foreach ($nonCancelledOrders as $order) {
            $itemsSubtotalCents += (int) round(((float) $order->items_subtotal) * 100);
        }

        // Only charge water & tissues if at least one non-cancelled order remains
        $hasActiveOrder = $nonCancelledOrders->isNotEmpty();
        $waterCents = ($hasActiveOrder && $session->water_tissues_charged)
            ? (int) round(((float) $session->water_tissues_price_snapshot) * 100)
            : 0;

        $taxableCents = $itemsSubtotalCents + $waterCents;
        $setting = Setting::current();

        $taxRate = $setting->tax_enabled ? (float) $setting->tax_rate : 0.0;
        $serviceRate = $setting->service_charge_enabled ? (float) $setting->service_charge_rate : 0.0;

        $taxCents = (int) round($taxableCents * ($taxRate / 100));
        $serviceCents = (int) round($taxableCents * ($serviceRate / 100));
        $grandTotalCents = $taxableCents + $taxCents + $serviceCents;

        return [
            'items_subtotal' => $itemsSubtotalCents / 100,
            'water_tissues_amount' => $waterCents / 100,
            'tax_rate' => $taxRate,
            'tax_amount' => $taxCents / 100,
            'service_charge_rate' => $serviceRate,
            'service_charge_amount' => $serviceCents / 100,
            'grand_total' => $grandTotalCents / 100,
        ];
    }
}
