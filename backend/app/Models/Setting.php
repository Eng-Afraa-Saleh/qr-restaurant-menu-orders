<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'restaurant_name_ar',
        'restaurant_name_en',
        'currency_code',
        'currency_symbol_ar',
        'currency_symbol_en',
        'water_tissues_name_ar',
        'water_tissues_name_en',
        'water_tissues_price',
        'tax_enabled',
        'tax_rate',
        'service_charge_enabled',
        'service_charge_rate',
        'server_base_url',
        'invoice_footer_ar',
        'invoice_footer_en',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'water_tissues_price' => 'decimal:2',
            'tax_enabled' => 'boolean',
            'tax_rate' => 'decimal:2',
            'service_charge_enabled' => 'boolean',
            'service_charge_rate' => 'decimal:2',
        ];
    }

    public static function current(): self
    {
        return static::query()->firstOrCreate(
    [],
            [
                'restaurant_name_ar' => (string) env('SEED_RESTAURANT_NAME_AR', 'مطعم الذوق الأصيل'),
                'restaurant_name_en' => (string) env('SEED_RESTAURANT_NAME_EN', 'Authentic Taste Restaurant'),
                'currency_code' => (string) env('SEED_CURRENCY_CODE', 'SAR'),
                'currency_symbol_ar' => 'ر.س',
                'currency_symbol_en' => 'SAR',
                'water_tissues_name_ar' => 'مياه ومناديل',
                'water_tissues_name_en' => 'Water & Tissues',
                'water_tissues_price' => (float) env('SEED_WATER_TISSUES_PRICE', 5.00),
                'tax_enabled' => false,
                'tax_rate' => 0.00,
                'service_charge_enabled' => false,
                'service_charge_rate' => 0.00,
                'server_base_url' => (string) env('FRONTEND_URL', 'http://192.168.1.50:5173'),
                'invoice_footer_ar' => 'شكراً لزيارتكم ونتمنى لكم وجبة شهية.',
                'invoice_footer_en' => 'Thank you for visiting. Enjoy your meal.',
            ]
        );
    }
}
