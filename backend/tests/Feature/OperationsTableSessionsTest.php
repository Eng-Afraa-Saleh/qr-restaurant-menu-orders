<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Events\CustomerOrderCreated;
use App\Events\OrderCreated;
use App\Models\Category;
use App\Models\MenuItem;
use App\Models\RestaurantTable;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OperationsTableSessionsTest extends TestCase
{
    use RefreshDatabase;

    private function createUser(UserRole $role): User
    {
        return User::query()->create([
            'name' => 'Staff '.$role->value,
            'username' => $role->value.'_'.Str::lower(Str::random(6)),
            'email' => $role->value.'_'.Str::lower(Str::random(6)).'@example.local',
            'password' => Hash::make(Str::password(16)),
            'role' => $role,
            'is_active' => true,
        ]);
    }

    public function test_manager_and_cashier_can_view_open_table_sessions_with_order_prices_but_kitchen_cannot(): void
    {
        Event::fake([OrderCreated::class, CustomerOrderCreated::class]);

        Setting::query()->create([
            'restaurant_name_ar' => 'مطعم الاختبار',
            'restaurant_name_en' => 'Test Restaurant',
            'currency_code' => 'SAR',
            'currency_symbol_ar' => 'ر.س',
            'currency_symbol_en' => 'SAR',
            'water_tissues_name_ar' => 'مياه ومناديل',
            'water_tissues_name_en' => 'Water & Tissues',
            'water_tissues_price' => 5.00,
            'tax_enabled' => false,
            'tax_rate' => 0,
            'service_charge_enabled' => false,
            'service_charge_rate' => 0,
            'server_base_url' => 'http://localhost:3000',
        ]);

        $category = Category::query()->create([
            'name_ar' => 'مشروبات',
            'name_en' => 'Drinks',
            'is_active' => true,
        ]);
        $item = MenuItem::query()->create([
            'category_id' => $category->id,
            'name_ar' => 'قهوة',
            'name_en' => 'Coffee',
            'price' => 12.50,
            'is_available' => true,
        ]);
        $table = RestaurantTable::query()->create([
            'table_number' => 'T-12',
            'label_ar' => 'بجانب النافذة',
            'label_en' => 'Window side',
            'seats_count' => 4,
            'is_active' => true,
        ]);

        $this->postJson('/api/v1/customer/tables/'.$table->qr_token.'/orders', [
            'idempotency_key' => (string) Str::uuid(),
            'items' => [['menu_item_id' => $item->id, 'quantity' => 2]],
        ])->assertCreated();

        $manager = $this->createUser(UserRole::Manager);
        Sanctum::actingAs($manager);
        $managerResponse = $this->getJson('/api/v1/operations/table-sessions')
            ->assertOk()
            ->assertJsonPath('count', 1)
            ->assertJsonPath('data.0.table.table_number', 'T-12')
            ->assertJsonPath('data.0.table.label_ar', 'بجانب النافذة')
            ->assertJsonPath('data.0.table.seats_count', 4)
            ->assertJsonPath('data.0.orders.0.items.0.name_ar', 'مياه ومناديل')
            ->assertJsonPath('data.0.orders.0.items.1.name_ar', 'قهوة')
            ->assertJsonPath('data.0.orders.0.items.1.unit_price', 12.5)
            ->assertJsonPath('data.0.orders.0.items.1.line_total', 25)
            ->assertJsonPath('data.0.totals.grand_total', 30);
        $this->assertSame(1, $managerResponse->json('count'));

        $cashier = $this->createUser(UserRole::Cashier);
        Sanctum::actingAs($cashier);
        $this->getJson('/api/v1/operations/table-sessions')
            ->assertOk()
            ->assertJsonPath('count', 1)
            ->assertJsonPath('data.0.orders.0.order_total', 30);

        $kitchen = $this->createUser(UserRole::Kitchen);
        Sanctum::actingAs($kitchen);
        $this->getJson('/api/v1/operations/table-sessions')->assertForbidden();
    }

    public function test_operations_endpoint_requires_authentication(): void
    {
        $this->getJson('/api/v1/operations/table-sessions')->assertUnauthorized();
    }
}
