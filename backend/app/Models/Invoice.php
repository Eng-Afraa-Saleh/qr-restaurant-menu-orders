<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Invoice extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'invoice_number',
        'table_session_id',
        'table_id',
        'items_subtotal',
        'water_tissues_amount',
        'tax_rate_snapshot',
        'tax_amount',
        'service_charge_rate_snapshot',
        'service_charge_amount',
        'grand_total',
        'payment_method',
        'paid_amount',
        'currency_code',
        'paid_at',
        'cashier_id',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'table_session_id' => 'integer',
            'table_id' => 'integer',
            'items_subtotal' => 'decimal:2',
            'water_tissues_amount' => 'decimal:2',
            'tax_rate_snapshot' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'service_charge_rate_snapshot' => 'decimal:2',
            'service_charge_amount' => 'decimal:2',
            'grand_total' => 'decimal:2',
            'payment_method' => PaymentMethod::class,
            'paid_amount' => 'decimal:2',
            'paid_at' => 'datetime',
            'cashier_id' => 'integer',
        ];
    }

    public static function generateInvoiceNumber(): string
    {
        $prefix = 'INV-'.now()->format('Ymd').'-';
        $todayCount = static::query()->where('invoice_number', 'like', $prefix.'%')->count() + 1;
        $candidate = $prefix.str_pad((string) $todayCount, 4, '0', STR_PAD_LEFT);

        if (static::query()->where('invoice_number', $candidate)->exists()) {
            return $prefix.Str::upper(Str::random(5));
        }

        return $candidate;
    }

    public function tableSession(): BelongsTo
    {
        return $this->belongsTo(TableSession::class, 'table_session_id');
    }

    public function table(): BelongsTo
    {
        return $this->belongsTo(RestaurantTable::class, 'table_id');
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }
}
