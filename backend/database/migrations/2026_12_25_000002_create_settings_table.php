<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $table): void {
            $table->id();
            $table->string('restaurant_name_ar', 150);
            $table->string('restaurant_name_en', 150);
            $table->string('currency_code', 10)->default('SAR');
            $table->string('currency_symbol_ar', 20)->default('ر.س');
            $table->string('currency_symbol_en', 20)->default('SAR');
            $table->string('water_tissues_name_ar', 120)->default('مياه ومناديل');
            $table->string('water_tissues_name_en', 120)->default('Water & Tissues');
            $table->decimal('water_tissues_price', 10, 2)->default(0.00);
            $table->boolean('tax_enabled')->default(false);
            $table->decimal('tax_rate', 5, 2)->default(0.00);
            $table->boolean('service_charge_enabled')->default(false);
            $table->decimal('service_charge_rate', 5, 2)->default(0.00);
            $table->string('server_base_url', 255)->default('http://192.168.1.50:5173');
            $table->string('invoice_footer_ar', 255)->nullable();
            $table->string('invoice_footer_en', 255)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
    }
};
