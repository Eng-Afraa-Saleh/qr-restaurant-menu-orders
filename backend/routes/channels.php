<?php

use App\\Enums\\UserRole;
use App\\Models\\User;
use Illuminate\\Support\\Facades\\Broadcast;

Broadcast::channel('admin.data', function (User $user): bool {
    return $user->is_active && $user->hasRole(UserRole::Manager);
});

Broadcast::channel('kitchen.orders', function (User $user): bool {
    return $user->is_active && $user->hasRole(UserRole::Manager, UserRole::Kitchen);
});

Broadcast::channel('cashier.tables', function (User $user): bool {
    return $user->is_active && $user->hasRole(UserRole::Manager, UserRole::Cashier);
});
