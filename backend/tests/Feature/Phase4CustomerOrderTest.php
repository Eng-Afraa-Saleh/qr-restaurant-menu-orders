<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\MenuItem;
use App\Models\RestaurantTable;
use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase4CustomerOrderTest extends TestCase
{
    use RefreshDatabase;

    private function seedMenuFixture(): array
    {
        Setting::query()->create([
            'id' => 1,
            'restaurant_name_ar' => 'مطعم الاختبار',
            'restaurant_name_en' => 'Test Restaurant',
            'currency_code' => 'SAR',
            'currency_symbol_ar' => 'ر.س',
            'currency_symbol_en' => 'SAR',
            'water_tissues_name_ar' => 'مياه ومناديل',
            'water_tissues_name_en' => 'Water & Tissues',
            'water_tissues_price' => 5.00,
            'tax_enabled' => false,
            'tax_rate' => 0.00,
            'service_charge_enabled' => false,
            'service_charge_rate' => 0.00,
            'server_base_url' => 'http://192.168.1.50:5173',
        ]);

        $category = Category::query()->create([
            'name_ar' => 'مشويات',
            'name_en' => 'Grills',
            'is_active' => true,
        ]);

        $kebab = MenuItem::query()->create([
            'category_id' => $category->id,
            'name_ar' => 'كباب',
            'name_en' => 'Kebab',
            'price' => 40.00,
            'is_available' => true,
        ]);

        $soldOut = MenuItem::query()->create([
            'category_id' => $category->id,
            'name_ar' => 'صنف نفد',
            'name_en' => 'Sold Out',
            'price' => 25.00,
            'is_available' => false,
        ]);

        $table1 = RestaurantTable::query()->create(['table_number' => 'T1']);
        $table2 = RestaurantTable::query()->create(['table_number' => 'T2']);

        return [$kebab, $soldOut, $table1, $table2];
    }

    public function test_invalid_qr_token_returns_404(): void
    {
        $this->getJson('/api/v1/customer/tables/invalid/menu')->assertNotFound();
        $this->getJson('/api/v1/customer/tables/'.str_repeat('a', 48).'/menu')->assertNotFound();
    }

    public function test_server_calculates_prices_adds_water_once_per_session_and_handles_idempotency(): void
    {
        [$kebab, , $table1, $table2] = $this->seedMenuFixture();
        $key1 = (string) Str::uuid();

        // First order sends a tampered price (should be ignored by server)
        $first = $this->postJson("/api/v1/customer/tables/{$table1->qr_token}/orders", [
            'idempotency_key' => $key1,
            'customer_notes' => 'بدون فلفل',
            'items' => [
                ['menu_item_id' => $kebab->id, 'quantity' => 2, 'price' => 0.01],
            ],
        ])->assertCreated();

        $firstOrderId = $first->json('data.id');
        $first->assertJsonPath('duplicate', false);
        $first->assertJsonPath('data.includes_water_tissues', true);
        $first->assertJsonPath('data.water_tissues_amount', 5);
        $first->assertJsonPath('data.items_subtotal', 80);
        $first->assertJsonPath('data.order_total', 85);

        // Duplicate submission with same idempotency_key returns existing order
        $replay = $this->postJson("/api/v1/customer/tables/{$table1->qr_token}/orders", [
            'idempotency_key' => $key1,
            'items' => [
                ['menu_item_id' => $kebab->id, 'quantity' => 2],
            ],
        ])->assertOk();

        $replay->assertJsonPath('duplicate', true);
        $replay->assertJsonPath('data.id', $firstOrderId);
        $this->assertDatabaseCount('orders', 1);

        // Price update on menu item must NOT change historical snapshot
        $kebab->update(['price' => 55.00]);

        // Second order in same open session must NOT charge water & tissues again
        $second = $this->postJson("/api/v1/customer/tables/{$table1->qr_token}/orders", [
            'idempotency_key' => (string) Str::uuid(),
            'items' => [
                ['menu_item_id' => $kebab->id, 'quantity' => 1],
            ],
        ])->assertCreated();

        $second->assertJsonPath('data.includes_water_tissues', false);
        $second->assertJsonPath('data.water_tissues_amount', 0);
        $second->assertJsonPath('data.items_subtotal', 55);
        $second->assertJsonPath('data.order_total', 55);

        // First order snapshot remains 40.00 unit / 80.00 subtotal
        $this->getJson("/api/v1/customer/tables/{$table1->qr_token}/orders/{$firstOrderId}")
            ->assertOk()
            ->assertJsonPath('data.items_subtotal', 80);

        // Table 2 cannot snoop on Table 1's order
        $this->getJson("/api/v1/customer/tables/{$table2->qr_token}/orders/{$firstOrderId}")
            ->assertNotFound();
    }

    public function test_unavailable_item_cannot_be_ordered(): void
    {
        [, $soldOut, $table1] = $this->seedMenuFixture();

        $this->postJson("/api/v1/customer/tables/{$table1->qr_token}/orders", [
            'idempotency_key' => (string) Str::uuid(),
            'items' => [
                ['menu_item_id' => $soldOut->id, 'quantity' => 1],
            ],
        ])->assertUnprocessable();
    }
}
