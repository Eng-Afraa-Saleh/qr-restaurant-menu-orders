<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserRole
{
    /**
     * Enforce active account and allowed role(s) strictly on the server.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        $isArabic = app()->getLocale() === 'ar';

        if (! $user) {
            return response()->json([
                'message' => $isArabic ? 'يجب تسجيل الدخول للوصول إلى هذه الخدمة.' : 'Authentication is required.',
                'error_code' => 'UNAUTHENTICATED',
            ], 401);
        }

        if (! $user->is_active) {
            $user->currentAccessToken()?->delete();

            return response()->json([
                'message' => $isArabic ? 'تم تعطيل هذا الحساب. تواصل مع المدير.' : 'This account has been deactivated.',
                'error_code' => 'ACCOUNT_DISABLED',
            ], 403);
        }

        $allowedRoles = array_filter(array_map(
            fn (string $role): ?UserRole => UserRole::tryFrom(trim($role)),
            $roles
        ));

        if ($allowedRoles === [] || ! $user->hasRole(...$allowedRoles)) {
            return response()->json([
                'message' => $isArabic ? 'ليس لديك صلاحية للوصول إلى هذا القسم.' : 'You do not have permission to access this resource.',
                'error_code' => 'FORBIDDEN',
            ], 403);
        }

        return $next($request);
    }
}
