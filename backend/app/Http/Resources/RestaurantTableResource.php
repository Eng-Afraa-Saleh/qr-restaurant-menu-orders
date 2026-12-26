<?php

namespace App\Http\Resources;

use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\RestaurantTable
 */
class RestaurantTableResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $baseUrl = Setting::current()->server_base_url;

        return [
            'id' => $this->id,
            'table_number' => $this->table_number,
            'label_ar' => $this->label_ar,
            'label_en' => $this->label_en,
            'seats_count' => $this->seats_count,
            'qr_token' => $this->qr_token,
            'qr_url' => $this->buildQrUrl($baseUrl),
            'is_active' => $this->is_active,
            'has_open_session' => $this->whenLoaded('openSession', fn (): bool => $this->openSession !== null),
            'open_session_code' => $this->whenLoaded('openSession', fn (): ?string => $this->openSession?->session_code),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
