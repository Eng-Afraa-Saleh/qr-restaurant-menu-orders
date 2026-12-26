<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SettingRequest;
use App\Http\Resources\SettingResource;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;

class SettingController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json([
            'data' => new SettingResource(Setting::current()),
        ]);
    }

    public function update(SettingRequest $request): JsonResponse
    {
        $data = $request->validated();
        $setting = Setting::current();

        $taxEnabled = (bool) $data['tax_enabled'];
        $serviceEnabled = (bool) $data['service_charge_enabled'];

        $setting->update([
            'restaurant_name_ar' => $data['restaurant_name_ar'],
            'restaurant_name_en' => $data['restaurant_name_en'],
            'currency_code' => strtoupper(trim($data['currency_code'])),
            'currency_symbol_ar' => $data['currency_symbol_ar'],
            'currency_symbol_en' => $data['currency_symbol_en'],
            'water_tissues_name_ar' => $data['water_tissues_name_ar'],
            'water_tissues_name_en' => $data['water_tissues_name_en'],
            'water_tissues_price' => round((float) $data['water_tissues_price'], 2),
            'tax_enabled' => $taxEnabled,
            'tax_rate' => $taxEnabled ? round((float) $data['tax_rate'], 2) : 0.00,
            'service_charge_enabled' => $serviceEnabled,
            'service_charge_rate' => $serviceEnabled ? round((float) $data['service_charge_rate'], 2) : 0.00,
            'server_base_url' => rtrim(trim($data['server_base_url']), '/'),
            'invoice_footer_ar' => $data['invoice_footer_ar'] ?? null,
            'invoice_footer_en' => $data['invoice_footer_en'] ?? null,
        ]);

        return response()->json([
            'data' => new SettingResource($setting->fresh()),
        ]);
    }
}
