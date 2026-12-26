<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\Order
 */
class OrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'table_session_id' => $this->table_session_id,
            'table_id' => $this->table_id,
            'table' => $this->whenLoaded('table', fn (): array => [
                'id' => $this->table->id,
                'table_number' => $this->table->table_number,
                'label_ar' => $this->table->label_ar,
                'label_en' => $this->table->label_en,
            ]),
            'session_code' => $this->whenLoaded('tableSession', fn (): ?string => $this->tableSession?->session_code),
            'idempotency_key' => $this->idempotency_key,
            'status' => $this->status->value,
            'status_label_ar' => $this->status->labelAr(),
            'status_label_en' => $this->status->labelEn(),
            'includes_water_tissues' => $this->includes_water_tissues,
            'water_tissues_amount' => (float) $this->water_tissues_amount,
            'items_subtotal' => (float) $this->items_subtotal,
            'order_total' => (float) $this->order_total,
            'customer_notes' => $this->customer_notes,
            'cancel_reason' => $this->cancel_reason,
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item): array => [
                'id' => $item->id,
                'menu_item_id' => $item->menu_item_id,
                'name_ar' => $item->item_name_ar_snapshot,
                'name_en' => $item->item_name_en_snapshot,
                'unit_price' => (float) $item->unit_price_snapshot,
                'quantity' => $item->quantity,
                'line_total' => (float) $item->line_total,
                'is_mandatory_addon' => $item->is_mandatory_addon,
                'notes' => $item->notes,
            ])->values()),
            'preparing_at' => $this->preparing_at?->toIso8601String(),
            'ready_at' => $this->ready_at?->toIso8601String(),
            'served_at' => $this->served_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
