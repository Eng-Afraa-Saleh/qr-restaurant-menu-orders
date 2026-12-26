<?php

namespace App\Models;

use App\Enums\SessionStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class RestaurantTable extends Model
{
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'table_number',
        'label_ar',
        'label_en',
        'seats_count',
        'qr_token',
        'is_active',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'seats_count' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (RestaurantTable $table): void {
            if (empty($table->qr_token)) {
                $table->qr_token = static::generateQrToken();
            }
        });
    }

    public static function generateQrToken(): string
    {
        do {
            $token = bin2hex(random_bytes(24)); // 48 cryptographically random hex chars
        } while (static::query()->where('qr_token', $token)->exists());

        return $token;
    }

    public function buildQrUrl(?string $baseUrl = null): string
    {
        $base = rtrim($baseUrl ?: Setting::current()->server_base_url, '/');

        return $base.'/menu/'.Str::lower($this->qr_token);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(TableSession::class, 'table_id');
    }

    public function openSession(): HasOne
    {
        return $this->hasOne(TableSession::class, 'table_id')
            ->where('status', SessionStatus::Open->value)
            ->latestOfMany('opened_at');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'table_id');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class, 'table_id');
    }
}
