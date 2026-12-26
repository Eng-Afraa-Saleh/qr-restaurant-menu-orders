<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\TableSession;
use App\Models\User;

class TableSessionPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->is_active && $user->hasRole(UserRole::Manager, UserRole::Cashier);
    }

    public function view(User $user, TableSession $session): bool
    {
        return $this->viewAny($user);
    }

    public function closeAndPay(User $user, TableSession $session): bool
    {
        return $user->is_active && $user->hasRole(UserRole::Manager, UserRole::Cashier);
    }
}
