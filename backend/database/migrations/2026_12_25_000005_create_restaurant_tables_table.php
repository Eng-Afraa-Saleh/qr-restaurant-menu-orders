<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('restaurant_tables', function (Blueprint $table): void {
            $table->id();
            $table->string('table_number', 20)->unique();
            $table->string('label_ar', 80)->nullable();
            $table->string('label_en', 80)->nullable();
            $table->unsignedSmallInteger('seats_count')->default(4);
            $table->char('qr_token', 48)->unique();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('restaurant_tables');
    }
};
