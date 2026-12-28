<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Events\OrderStatusUpdated;
use App\Models\Order;
use App\Models\RestaurantTable;
use Tests\TestCase;

class OrderStatusUpdatedBroadcastTest extends TestCase
{
    public function test_preparation_status_event_reaches_staff_and_the_matching_guest_table(): void
    {
        $token = str_repeat('a', 48);
        $table = new RestaurantTable([
            'table_number' => 'T-12',
            'qr_token' => $token,
        ]);
        $order = new Order([
            'id' => 41,
            'order_number' => 'ORD-TEST-0041',
            'table_id' => 12,
            'table_session_id' => 7,
            'status' => OrderStatus::Preparing,
        ]);
        $order->setRelation('table', $table);

        $event = new OrderStatusUpdated($order);
        $channelNames = array_map(
            static fn ($channel): string => $channel->name,
            $event->broadcastOn()
        );

        $this->assertSame([
            'private-kitchen.orders',
            'private-cashier.tables',
            'private-admin.data',
            'table.'.$token,
        ], $channelNames);
        $this->assertSame('preparing', $event->broadcastWith()['status']);
        $this->assertSame('T-12', $event->broadcastWith()['table_number']);
    }

    public function test_invalid_table_token_does_not_create_a_guest_broadcast_channel(): void
    {
        $table = new RestaurantTable([
            'table_number' => 'T-13',
            'qr_token' => 'invalid',
        ]);
        $order = new Order([
            'id' => 42,
            'order_number' => 'ORD-TEST-0042',
            'table_id' => 13,
            'table_session_id' => 8,
            'status' => OrderStatus::Preparing,
        ]);
        $order->setRelation('table', $table);

        $channelNames = array_map(
            static fn ($channel): string => $channel->name,
            (new OrderStatusUpdated($order))->broadcastOn()
        );

        $this->assertSame([
            'private-kitchen.orders',
            'private-cashier.tables',
            'private-admin.data',
        ], $channelNames);
    }
}
