<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OrderStatusUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public Order $order)
    {
        $this->order->loadMissing('table:id,table_number,qr_token');
    }

    /**
     * Broadcast status updates to staff private channels and the guest's
     * unguessable 48-character table channel.
     *
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel('kitchen.orders'),
            new PrivateChannel('cashier.tables'),
            new PrivateChannel('admin.data'),
        ];

        $qrToken = $this->order->table?->qr_token;
        if (is_string($qrToken) && strlen($qrToken) === 48) {
            $channels[] = new Channel('table.'.$qrToken);
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'order.status_updated';
    }

    /**
     * Minimal payload with no internal staff details or sensitive fields.
     *
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'order_id' => $this->order->id,
            'order_number' => $this->order->order_number,
            'table_id' => $this->order->table_id,
            'table_number' => $this->order->table?->table_number,
            'table_session_id' => $this->order->table_session_id,
            'status' => $this->order->status->value,
            'status_label_ar' => $this->order->status->labelAr(),
            'status_label_en' => $this->order->status->labelEn(),
            'cancel_reason' => $this->order->cancel_reason,
            'preparing_at' => $this->order->preparing_at?->toIso8601String(),
            'ready_at' => $this->order->ready_at?->toIso8601String(),
            'served_at' => $this->order->served_at?->toIso8601String(),
            'cancelled_at' => $this->order->cancelled_at?->toIso8601String(),
            'updated_at' => $this->order->updated_at?->toIso8601String(),
        ];
    }
}
