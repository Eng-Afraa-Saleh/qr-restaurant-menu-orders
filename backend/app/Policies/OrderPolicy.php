<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;

class OrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->is_active && $user->hasRole(UserRole::Manager, UserRole::Kitchen, UserRole::Cashier);
    }

    public function view(User $user, Order $order): bool
    {
        return $this->viewAny($user);
    }

    public function updateStatus(User $user, Order $order): bool
    {
        return $user->is_active && $user->hasRole(UserRole::Manager, UserRole::Kitchen);
    }

    public function cancel(User $user, Order $order): bool
    {
        return $user->is_active && $user->hasRole(UserRole::Manager, UserRole::Kitchen);
    }
}
