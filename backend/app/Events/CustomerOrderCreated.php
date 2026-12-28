<?php

namespace App\Events;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\RestaurantTable;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class CustomerOrderCreated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public ?string $tableQrToken;

    public function __construct(public Order $order)
    {
        $this->tableQrToken = RestaurantTable::query()
            ->whereKey($order->table_id)
            ->value('qr_token');
    }

    /** @return array<int, Channel> */
    public function broadcastOn(): array
    {
        $token = $this->tableQrToken;

        return is_string($token) && strlen($token) === 48
            ? [new Channel('table.'.$token)]
            : [];
    }

    public function broadcastAs(): string
    {
        return 'customer.order_created';
    }

    /** @return array<string, mixed> */
    public function broadcastWith(): array
    {
        return [
            'order_id' => $this->order->id,
            'order_number' => $this->order->order_number,
            'status' => $this->order->status instanceof OrderStatus
                ? $this->order->status->value
                : (string) $this->order->status,
            'created_at' => $this->order->created_at?->toIso8601String(),
        ];
    }
}
