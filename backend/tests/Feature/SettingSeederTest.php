<?php

namespace Tests\Feature;

use App\Models\Setting;
use Database\Seeders\SettingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SettingSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_reseeding_does_not_overwrite_existing_restaurant_settings(): void
    {
        $seeder = new SettingSeeder();

        $seeder->run();

        $setting = Setting::query()->firstOrFail();
        $setting->update([
            'restaurant_name_en' => 'My Restaurant',
            'server_base_url' => 'http://10.22.138.127:3000',
            'water_tissues_price' => 12.34,
            'tax_enabled' => true,
            'tax_rate' => 15.00,
        ]);

        $seeder->run();

        $setting->refresh();

        $this->assertSame('My Restaurant', $setting->restaurant_name_en);
        $this->assertSame('http://10.22.138.127:3000', $setting->server_base_url);
        $this->assertSame('12.34', $setting->water_tissues_price);
        $this->assertTrue($setting->tax_enabled);
        $this->assertSame('15.00', $setting->tax_rate);
    }
}
