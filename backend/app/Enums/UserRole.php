<?php

namespace App\Enums;

enum UserRole: string
{
    case Manager = 'manager';
    case Kitchen = 'kitchen';
    case Cashier = 'cashier';

    public function labelAr(): string
    {
        return match ($this) {
            self::Manager => 'مدير',
            self::Kitchen => 'مطبخ',
            self::Cashier => 'كاشير',
        };
    }

    public function labelEn(): string
    {
        return match ($this) {
            self::Manager => 'Manager',
            self::Kitchen => 'Kitchen',
            self::Cashier => 'Cashier',
        };
    }

    public function label(string $locale = 'ar'): string
    {
        return $locale === 'ar' ? $this->labelAr() : $this->labelEn();
    }

    /**
     * Token abilities granted to this role via Sanctum.
     *
     * @return list<string>
     */
    public function abilities(): array
    {
        return match ($this) {
            self::Manager => ['*'],
            self::Kitchen => ['kitchen:read', 'kitchen:update'],
            self::Cashier => ['cashier:read', 'cashier:billing', 'cashier:close-session'],
        };
    }
}
