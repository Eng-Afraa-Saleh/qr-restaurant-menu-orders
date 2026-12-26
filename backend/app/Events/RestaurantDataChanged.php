<?php

namespace App\\Events;

use Illuminate\\Broadcasting\\Channel;
use Illuminate\\Broadcasting\\InteractsWithSockets;
use Illuminate\\Broadcasting\\PrivateChannel;
use Illuminate\\Contracts\\Broadcasting\\ShouldBroadcastNow;
use Illuminate\\Foundation\\Events\\Dispatchable;
use Illuminate\\Queue\\SerializesModels;

/**
 * Lightweight invalidation event. Clients refetch authoritative API data;
 * no menu, staff, settings, or customer data is exposed in the broadcast.
 */
class RestaurantDataChanged implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public string $resource,
        public string $action,
        public bool $menuChanged = false,
        public bool $tablesChanged = false,
    ) {}

    /** @return array<int, Channel> */
    public function broadcastOn(): array
    {
        $channels = [new PrivateChannel('admin.data')];

        if ($this->menuChanged) {
            $channels[] = new Channel('restaurant.menu');
        }

        if ($this->tablesChanged) {
            $channels[] = new PrivateChannel('cashier.tables');
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'restaurant.data.changed';
    }

    /** @return array<string, string> */
    public function broadcastWith(): array
    {
        return [
            'resource' => $this->resource,
            'action' => $this->action,
            'occurred_at' => now()->toIso8601String(),
        ];
    }
}
