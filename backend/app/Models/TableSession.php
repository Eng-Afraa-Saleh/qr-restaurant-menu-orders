<?php

namespace App\Models;

use App\Enums\SessionStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class TableSession extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'table_id',
        'session_code',
        'status',
        'water_tissues_charged',
        'water_tissues_price_snapshot',
        'opened_at',
        'closed_at',
        'closed_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'table_id' => 'integer',
            'status' => SessionStatus::class,
            'water_tissues_charged' => 'boolean',
            'water_tissues_price_snapshot' => 'decimal:2',
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
            'closed_by' => 'integer',
        ];
    }

    public static function generateSessionCode(): string
    {
        return 'SES-'.now()->format('Ymd').'-'.Str::upper(Str::random(6));
    }

    public function scopeOpen(Builder $query): Builder
    {
        return $query->where('status', SessionStatus::Open->value);
    }

    public function table(): BelongsTo
    {
        return $this->belongsTo(RestaurantTable::class, 'table_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'table_session_id')->orderBy('created_at');
    }

    public function invoice(): HasOne
    {
        return $this->hasOne(Invoice::class, 'table_session_id');
    }

    public function closedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by');
    }
}
