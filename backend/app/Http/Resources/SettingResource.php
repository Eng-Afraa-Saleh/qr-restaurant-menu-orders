<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\Setting
 */
class SettingResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'restaurant_name_ar' => $this->restaurant_name_ar,
            'restaurant_name_en' => $this->restaurant_name_en,
            'currency_code' => $this->currency_code,
            'currency_symbol_ar' => $this->currency_symbol_ar,
            'currency_symbol_en' => $this->currency_symbol_en,
            'water_tissues_name_ar' => $this->water_tissues_name_ar,
            'water_tissues_name_en' => $this->water_tissues_name_en,
            'water_tissues_price' => (float) $this->water_tissues_price,
            'tax_enabled' => $this->tax_enabled,
            'tax_rate' => (float) $this->tax_rate,
            'service_charge_enabled' => $this->service_charge_enabled,
            'service_charge_rate' => (float) $this->service_charge_rate,
            'server_base_url' => $this->server_base_url,
            'invoice_footer_ar' => $this->invoice_footer_ar,
            'invoice_footer_en' => $this->invoice_footer_en,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
