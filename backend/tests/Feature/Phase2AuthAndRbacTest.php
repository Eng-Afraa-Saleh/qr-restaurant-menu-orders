<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\RestaurantTable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class Phase2AuthAndRbacTest extends TestCase
{
    use RefreshDatabase;

    private function createStaff(UserRole $role, bool $isActive = true): array
    {
        $plainPassword = Str::password(16);

        $user = User::query()->create([
            'name' => 'Staff '.$role->value,
            'username' => $role->value.'_'.Str::lower(Str::random(5)),
            'email' => $role->value.'_'.Str::lower(Str::random(5)).'@example.local',
            'password' => Hash::make($plainPassword),
            'role' => $role,
            'is_active' => $isActive,
        ]);

        return [$user, $plainPassword];
    }

    public function test_staff_can_login_fetch_profile_and_logout(): void
    {
        [$manager, $password] = $this->createStaff(UserRole::Manager);

        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'username' => $manager->username,
            'password' => $password,
            'device_name' => 'phpunit',
        ]);

        $loginResponse
            ->assertOk()
            ->assertJsonStructure(['token', 'token_type', 'user' => ['id', 'username', 'role']]);

        $token = $loginResponse->json('token');

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.role', 'manager');

        $this->withToken($token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_disabled_user_cannot_login(): void
    {
        [$kitchen, $password] = $this->createStaff(UserRole::Kitchen, isActive: false);

        $this->postJson('/api/v1/auth/login', [
            'username' => $kitchen->username,
            'password' => $password,
        ])
            ->assertForbidden()
            ->assertJsonPath('error_code', 'ACCOUNT_DISABLED');
    }

    public function test_rbac_is_strictly_enforced_per_role(): void
    {
        [$manager] = $this->createStaff(UserRole::Manager);
        [$kitchen] = $this->createStaff(UserRole::Kitchen);
        [$cashier] = $this->createStaff(UserRole::Cashier);

        // Unauthenticated requests are rejected with 401
        $this->getJson('/api/v1/admin/ping')->assertUnauthorized();
        $this->getJson('/api/v1/kitchen/ping')->assertUnauthorized();
        $this->getJson('/api/v1/cashier/ping')->assertUnauthorized();

        // Manager accesses all scopes
        Sanctum::actingAs($manager);
        $this->getJson('/api/v1/admin/ping')->assertOk();
        $this->getJson('/api/v1/kitchen/ping')->assertOk();
        $this->getJson('/api/v1/cashier/ping')->assertOk();

        // Kitchen accesses kitchen only
        Sanctum::actingAs($kitchen);
        $this->getJson('/api/v1/kitchen/ping')->assertOk();
        $this->getJson('/api/v1/cashier/ping')->assertForbidden();
        $this->getJson('/api/v1/admin/ping')->assertForbidden();

        // Cashier accesses cashier only
        Sanctum::actingAs($cashier);
        $this->getJson('/api/v1/cashier/ping')->assertOk();
        $this->getJson('/api/v1/kitchen/ping')->assertForbidden();
        $this->getJson('/api/v1/admin/ping')->assertForbidden();
    }

    public function test_restaurant_tables_generate_unique_48_char_qr_tokens(): void
    {
        $table1 = RestaurantTable::query()->create(['table_number' => 'T1']);
        $table2 = RestaurantTable::query()->create(['table_number' => 'T2']);

        $this->assertSame(48, strlen($table1->qr_token));
        $this->assertSame(48, strlen($table2->qr_token));
        $this->assertNotSame($table1->qr_token, $table2->qr_token);
    }
}
