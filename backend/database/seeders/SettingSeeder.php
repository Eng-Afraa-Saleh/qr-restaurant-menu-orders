<?php

namespace Database\Seeders;

use App\Models\Setting;
use Illuminate\Database\Seeder;

class SettingSeeder extends Seeder
{
    public function run(): void
    {
        Setting::query()->updateOrCreate(
            ['id' => 1],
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
                'invoice_footer_ar' => 'شكراً لزيارتكم، نتمنى لكم وجبة شهية.',
                'invoice_footer_en' => 'Thank you for visiting. Enjoy your meal.',
            ]
        );
    }
}
