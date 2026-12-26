<?php

use App\Enums\PaymentMethod;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoices', function (Blueprint $table): void {
            $table->id();
            $table->string('invoice_number', 30)->unique();
            $table->foreignId('table_session_id')->unique()->constrained('table_sessions')->restrictOnDelete();
            $table->foreignId('table_id')->constrained('restaurant_tables')->restrictOnDelete();
            $table->decimal('items_subtotal', 12, 2);
            $table->decimal('water_tissues_amount', 10, 2)->default(0.00);
            $table->decimal('tax_rate_snapshot', 5, 2)->default(0.00);
            $table->decimal('tax_amount', 12, 2)->default(0.00);
            $table->decimal('service_charge_rate_snapshot', 5, 2)->default(0.00);
            $table->decimal('service_charge_amount', 12, 2)->default(0.00);
            $table->decimal('grand_total', 12, 2);
            $table->enum('payment_method', array_column(PaymentMethod::cases(), 'value'));
            $table->decimal('paid_amount', 12, 2);
            $table->string('currency_code', 10)->default('SAR');
            $table->timestamp('paid_at')->useCurrent()->index();
            $table->foreignId('cashier_id')->constrained('users')->restrictOnDelete();
            $table->timestamps();

            $table->index(['paid_at', 'payment_method']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoices');
    }
};
