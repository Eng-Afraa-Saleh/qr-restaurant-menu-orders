<?php

namespace Database\Seeders;

use App\Models\RestaurantTable;
use Illuminate\Database\Seeder;

class TableSeeder extends Seeder
{
    public function run(): void
    {
        for ($i = 1; $i <= 10; $i++) {
            $number = 'T'.$i;

            RestaurantTable::query()->firstOrCreate(
                ['table_number' => $number],
                [
                    'label_ar' => 'طاولة '.$i,
                    'label_en' => 'Table '.$i,
                    'seats_count' => $i <= 6 ? 4 : 6,
                    'qr_token' => RestaurantTable::generateQrToken(),
                    'is_active' => true,
                ]
            );
        }
    }
}
