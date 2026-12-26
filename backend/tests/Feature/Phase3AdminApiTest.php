<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class Phase3AdminApiTest extends TestCase
{
    use RefreshDatabase;

    private function createUser(UserRole $role): User
    {
        return User::query()->create([
            'name' => 'Test '.$role->value,
            'username' => $role->value.'_'.Str::lower(Str::random(5)),
            'email' => $role->value.'_'.Str::lower(Str::random(5)).'@example.local',
            'password' => Hash::make(Str::password(16)),
            'role' => $role,
            'is_active' => true,
        ]);
    }

    public function test_non_manager_cannot_access_admin_resources(): void
    {
        $kitchen = $this->createUser(UserRole::Kitchen);
        Sanctum::actingAs($kitchen);

        $this->getJson('/api/v1/admin/categories')->assertForbidden();
        $this->getJson('/api/v1/admin/items')->assertForbidden();
        $this->getJson('/api/v1/admin/tables')->assertForbidden();
        $this->getJson('/api/v1/admin/staff')->assertForbidden();
        $this->getJson('/api/v1/admin/settings')->assertForbidden();
    }

    public function test_manager_can_manage_categories_and_items_and_prevent_deleting_non_empty_category(): void
    {
        $manager = $this->createUser(UserRole::Manager);
        Sanctum::actingAs($manager);

        $catResponse = $this->postJson('/api/v1/admin/categories', [
            'name_ar' => 'مشويات',
            'name_en' => 'Grills',
            'sort_order' => 1,
            'is_active' => true,
        ])->assertCreated();

        $categoryId = $catResponse->json('data.id');

        $itemResponse = $this->postJson('/api/v1/admin/items', [
            'category_id' => $categoryId,
            'name_ar' => 'كباب لحم',
            'name_en' => 'Lamb Kebab',
            'price' => 45.50,
            'is_available' => true,
        ])->assertCreated();

        $itemId = $itemResponse->json('data.id');

        // Cannot delete category while items exist
        $this->deleteJson("/api/v1/admin/categories/{$categoryId}")->assertStatus(409);

        // Quick availability toggle
        $this->patchJson("/api/v1/admin/items/{$itemId}/availability")
            ->assertOk()
            ->assertJsonPath('data.is_available', false);
    }

    public function test_manager_can_regenerate_table_qr_token_and_update_settings(): void
    {
        $manager = $this->createUser(UserRole::Manager);
        Sanctum::actingAs($manager);

        $table = $this->postJson('/api/v1/admin/tables', [
            'table_number' => 'T99',
            'seats_count' => 4,
        ])->assertCreated()->json('data');

        $regenerated = $this->postJson("/api/v1/admin/tables/{$table['id']}/regenerate-qr")
            ->assertOk()
            ->json('data');

        $this->assertNotSame($table['qr_token'], $regenerated['qr_token']);
        $this->assertSame(48, strlen($regenerated['qr_token']));

        $this->putJson('/api/v1/admin/settings', [
            'restaurant_name_ar' => 'مطعم الريف',
            'restaurant_name_en' => 'Countryside Restaurant',
            'currency_code' => 'SAR',
            'currency_symbol_ar' => 'ر.س',
            'currency_symbol_en' => 'SAR',
            'water_tissues_name_ar' => 'مياه ومناديل',
            'water_tissues_name_en' => 'Water & Tissues',
            'water_tissues_price' => 7.50,
            'tax_enabled' => false,
            'tax_rate' => 15,
            'service_charge_enabled' => false,
            'service_charge_rate' => 5,
            'server_base_url' => 'http://192.168.1.90:5173',
        ])
            ->assertOk()
            ->assertJsonPath('data.tax_rate', 0)
            ->assertJsonPath('data.service_charge_rate', 0)
            ->assertJsonPath('data.water_tissues_price', 7.5);
    }

    public function test_manager_cannot_deactivate_or_delete_self(): void
    {
        $manager = $this->createUser(UserRole::Manager);
        Sanctum::actingAs($manager);

        $this->putJson("/api/v1/admin/staff/{$manager->id}", [
            'name' => $manager->name,
            'username' => $manager->username,
            'role' => 'manager',
            'is_active' => false,
        ])->assertUnprocessable();

        $this->deleteJson("/api/v1/admin/staff/{$manager->id}")->assertUnprocessable();
    }
}
