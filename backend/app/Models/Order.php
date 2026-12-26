<?php

namespace App\Models;

use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Order extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'order_number',
        'table_session_id',
        'table_id',
        'idempotency_key',
        'status',
        'includes_water_tissues',
        'water_tissues_amount',
        'items_subtotal',
        'order_total',
        'customer_notes',
        'status_updated_by',
        'preparing_at',
        'ready_at',
        'served_at',
        'cancelled_at',
        'cancel_reason',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'table_session_id' => 'integer',
            'table_id' => 'integer',
            'status' => OrderStatus::class,
            'includes_water_tissues' => 'boolean',
            'water_tissues_amount' => 'decimal:2',
            'items_subtotal' => 'decimal:2',
            'order_total' => 'decimal:2',
            'status_updated_by' => 'integer',
            'preparing_at' => 'datetime',
            'ready_at' => 'datetime',
            'served_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public static function generateOrderNumber(): string
    {
        $prefix = 'ORD-'.now()->format('Ymd').'-';
        $todayCount = static::query()->where('order_number', 'like', $prefix.'%')->count() + 1;
        $candidate = $prefix.str_pad((string) $todayCount, 4, '0', STR_PAD_LEFT);

        if (static::query()->where('order_number', $candidate)->exists()) {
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

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class, 'order_id');
    }

    public function statusLogs(): HasMany
    {
        return $this->hasMany(OrderStatusLog::class, 'order_id')->orderBy('created_at');
    }

    public function statusUpdatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'status_updated_by');
    }
}
