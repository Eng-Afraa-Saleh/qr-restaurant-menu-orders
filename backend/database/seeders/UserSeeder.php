<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $accounts = [
            [
                'name' => 'مدير المطعم',
                'username' => (string) env('SEED_MANAGER_USERNAME', 'admin'),
                'email' => 'admin@restaurant.local',
                'role' => UserRole::Manager,
                'env_password_key' => 'SEED_MANAGER_PASSWORD',
            ],
            [
                'name' => 'فريق المطبخ',
                'username' => (string) env('SEED_KITCHEN_USERNAME', 'kitchen'),
                'email' => 'kitchen@restaurant.local',
                'role' => UserRole::Kitchen,
                'env_password_key' => 'SEED_KITCHEN_PASSWORD',
            ],
            [
                'name' => 'الكاشير',
                'username' => (string) env('SEED_CASHIER_USERNAME', 'cashier'),
                'email' => 'cashier@restaurant.local',
                'role' => UserRole::Cashier,
                'env_password_key' => 'SEED_CASHIER_PASSWORD',
            ],
        ];

        foreach ($accounts as $account) {
            $existing = User::query()->where('username', $account['username'])->first();
            $configuredPassword = (string) env($account['env_password_key'], '');

            if ($existing) {
                continue;
            }

            if ($configuredPassword === '') {
                if (app()->isProduction()) {
                    throw new RuntimeException(
                        "Missing {$account['env_password_key']} in .env before seeding production staff accounts."
                    );
                }

                $configuredPassword = Str::password(14, letters: true, numbers: true, symbols: false, spaces: false);

                if ($this->command) {
                    $this->command->warn(
                        sprintf(
                            'Generated temporary local password for [%s] (%s): %s — change it or set %s in .env',
                            $account['username'],
                            $account['role']->value,
                            $configuredPassword,
                            $account['env_password_key']
                        )
                    );
                }
            }

            User::query()->create([
                'name' => $account['name'],
                'username' => $account['username'],
                'email' => $account['email'],
                'password' => Hash::make($configuredPassword),
                'role' => $account['role'],
                'is_active' => true,
            ]);
        }
    }
}
