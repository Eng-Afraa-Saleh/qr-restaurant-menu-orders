<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $isArabic = app()->getLocale() === 'ar';
        $username = strtolower(trim($request->string('username')->toString()));
        $password = $request->string('password')->toString();

        $user = User::query()
            ->whereRaw('LOWER(username) = ?', [$username])
            ->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                'username' => [
                    $isArabic
                        ? 'بيانات الدخول غير صحيحة.'
                        : 'The provided credentials are incorrect.',
                ],
            ]);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => $isArabic
                    ? 'هذا الحساب معطّل. يرجى مراجعة المدير.'
                    : 'This account is disabled. Please contact the manager.',
                'error_code' => 'ACCOUNT_DISABLED',
            ], 403);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        $deviceName = trim($request->string('device_name', 'staff-web')->toString()) ?: 'staff-web';
        $token = $user->createToken(
            $deviceName,
            $user->role->abilities(),
            now()->addMinutes((int) config('sanctum.expiration', 720))
        )->plainTextToken;

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => new UserResource($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => new UserResource($request->user()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        $isArabic = app()->getLocale() === 'ar';

        return response()->json([
            'message' => $isArabic ? 'تم تسجيل الخروج بنجاح.' : 'Logged out successfully.',
        ]);
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $request->user()?->tokens()->delete();

        $isArabic = app()->getLocale() === 'ar';

        return response()->json([
            'message' => $isArabic ? 'تم تسجيل الخروج من جميع الأجهزة.' : 'Logged out from all devices.',
        ]);
    }
}
