<?php

use App\Enums\SessionStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('table_sessions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('table_id')->constrained('restaurant_tables')->restrictOnDelete();
            $table->string('session_code', 30)->unique();
            $table->enum('status', array_column(SessionStatus::cases(), 'value'))->default(SessionStatus::Open->value);
            $table->boolean('water_tissues_charged')->default(false);
            $table->decimal('water_tissues_price_snapshot', 10, 2)->default(0.00);
            $table->timestamp('opened_at')->useCurrent();
            $table->timestamp('closed_at')->nullable();
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['table_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('table_sessions');
    }
};
