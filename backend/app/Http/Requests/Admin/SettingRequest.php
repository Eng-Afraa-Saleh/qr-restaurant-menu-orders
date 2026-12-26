<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class SettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'restaurant_name_ar' => ['required', 'string', 'max:150'],
            'restaurant_name_en' => ['required', 'string', 'max:150'],
            'currency_code' => ['required', 'string', 'max:10', 'regex:/^[A-Z0-9]{2,10}$/i'],
            'currency_symbol_ar' => ['required', 'string', 'max:20'],
            'currency_symbol_en' => ['required', 'string', 'max:20'],
            'water_tissues_name_ar' => ['required', 'string', 'max:120'],
            'water_tissues_name_en' => ['required', 'string', 'max:120'],
            'water_tissues_price' => ['required', 'numeric', 'min:0', 'max:9999.99'],
            'tax_enabled' => ['required', 'boolean'],
            'tax_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'service_charge_enabled' => ['required', 'boolean'],
            'service_charge_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'server_base_url' => ['required', 'url:http,https', 'max:255'],
            'invoice_footer_ar' => ['nullable', 'string', 'max:255'],
            'invoice_footer_en' => ['nullable', 'string', 'max:255'],
        ];
    }
}
