<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Events\CustomerOrderCreated;
use App\Events\OrderCreated;
use App\Events\OrderStatusUpdated;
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

class Phase5KitchenAndReverbTest extends TestCase
{
    use RefreshDatabase;

    private function createUser(UserRole $role): User
    {
        return User::query()->create([
            'name' => 'Staff '.$role->value,
            'username' => $role->value.'_'.Str::lower(Str::random(5)),
            'email' => $role->value.'_'.Str::lower(Str::random(5)).'@example.local',
            'password' => Hash::make(Str::password(16)),
            'role' => $role,
            'is_active' => true,
        ]);
    }

    private function createSampleOrder(): int
    {
        Setting::query()->firstOrCreate(
            [],
            [
                'restaurant_name_ar' => 'مطعم',
                'restaurant_name_en' => 'Restaurant',
                'currency_code' => 'SAR',
                'currency_symbol_ar' => 'ر.س',
                'currency_symbol_en' => 'SAR',
                'water_tissues_name_ar' => 'مياه ومناديل',
                'water_tissues_name_en' => 'Water & Tissues',
                'water_tissues_price' => 5.00,
                'server_base_url' => 'http://192.168.1.50:5173',
            ]
        );

        $category = Category::query()->create([
            'name_ar' => 'مشويات',
            'name_en' => 'Grills',
            'is_active' => true,
        ]);

        $item = MenuItem::query()->create([
            'category_id' => $category->id,
            'name_ar' => 'شيش طاووق',
            'name_en' => 'Shish Tawook',
            'price' => 45.00,
            'is_available' => true,
        ]);

        $table = RestaurantTable::query()->create(['table_number' => 'T5']);

        $response = $this->postJson("/api/v1/customer/tables/{$table->qr_token}/orders", [
            'idempotency_key' => (string) Str::uuid(),
            'items' => [['menu_item_id' => $item->id, 'quantity' => 1]],
        ])->assertCreated();

        return (int) $response->json('data.id');
    }

    public function test_kitchen_can_progress_order_and_broadcast_events(): void
    {
        Event::fake([OrderCreated::class, CustomerOrderCreated::class, OrderStatusUpdated::class]);

        $orderId = $this->createSampleOrder();
        Event::assertDispatched(OrderCreated::class);
        Event::assertDispatched(CustomerOrderCreated::class);

        $kitchen = $this->createUser(UserRole::Kitchen);
        Sanctum::actingAs($kitchen);

        // Fetch active queue
        $this->getJson('/api/v1/kitchen/orders')
            ->assertOk()
            ->assertJsonPath('counts.new', 1);

        // Invalid jump new -> served is rejected
        $this->patchJson("/api/v1/kitchen/orders/{$orderId}/status", [
            'status' => 'served',
        ])->assertUnprocessable();

        // Valid sequence: new -> preparing -> ready -> served
        $this->patchJson("/api/v1/kitchen/orders/{$orderId}/status", ['status' => 'preparing'])
            ->assertOk()
            ->assertJsonPath('data.status', 'preparing');

        $this->patchJson("/api/v1/kitchen/orders/{$orderId}/status", ['status' => 'ready'])
            ->assertOk()
            ->assertJsonPath('data.status', 'ready');

        $this->patchJson("/api/v1/kitchen/orders/{$orderId}/status", ['status' => 'served'])
            ->assertOk()
            ->assertJsonPath('data.status', 'served');

        // Cannot transition out of terminal state
        $this->patchJson("/api/v1/kitchen/orders/{$orderId}/status", ['status' => 'cancelled'])
            ->assertUnprocessable();

        Event::assertDispatchedTimes(OrderStatusUpdated::class, 3);
        $this->assertDatabaseCount('order_status_logs', 4);
    }

    public function test_cashier_cannot_access_kitchen_endpoints(): void
    {
        $orderId = $this->createSampleOrder();
        $cashier = $this->createUser(UserRole::Cashier);
        Sanctum::actingAs($cashier);

        $this->getJson('/api/v1/kitchen/orders')->assertForbidden();
        $this->patchJson("/api/v1/kitchen/orders/{$orderId}/status", ['status' => 'preparing'])->assertForbidden();
    }
}
