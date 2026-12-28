<?php

use App\Http\Controllers\Api\V1\Admin\CategoryController;
use App\Http\Controllers\Api\V1\Admin\MenuItemController;
use App\Http\Controllers\Api\V1\Admin\SettingController;
use App\Http\Controllers\Api\V1\Admin\StaffController;
use App\Http\Controllers\Api\V1\Admin\TableController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\Customer\MenuController as CustomerMenuController;
use App\Http\Controllers\Api\V1\Customer\OrderController as CustomerOrderController;
use App\Http\Controllers\Api\V1\Kitchen\KitchenOrderController;
use App\Http\Controllers\Api\V1\Operations\TableSessionController;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // Public health check for LAN diagnostics
    Route::get('/health', function (): JsonResponse {
        $setting = Setting::current();

        return response()->json([
            'status' => 'ok',
            'restaurant_name_ar' => $setting->restaurant_name_ar,
            'restaurant_name_en' => $setting->restaurant_name_en,
            'locale' => app()->getLocale(),
            'timestamp' => now()->toIso8601String(),
        ]);
    });

    // Public customer QR menu & ordering (scoped strictly by 48-char qr_token)
    Route::prefix('customer/tables/{qrToken}')->group(function (): void {
        Route::get('/menu', [CustomerMenuController::class, 'show']);
        Route::get('/session', [CustomerMenuController::class, 'session']);
        Route::post('/orders', [CustomerOrderController::class, 'store'])
            ->middleware('throttle:customer-orders');
        Route::get('/orders/{orderId}', [CustomerOrderController::class, 'show'])
            ->whereNumber('orderId');
    });

    // Staff authentication
    Route::prefix('auth')->group(function (): void {
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth-login');

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::get('/me', [AuthController::class, 'me']);
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::post('/logout-all', [AuthController::class, 'logoutAll']);
        });
    });

    // Kitchen scope (Phase 5 complete)
    Route::middleware(['auth:sanctum', 'role:kitchen,manager'])
        ->prefix('kitchen')
        ->group(function (): void {
            Route::get('/ping', function (Request $request): JsonResponse {
                return response()->json([
                    'scope' => 'kitchen',
                    'user_id' => $request->user()->id,
                    'role' => $request->user()->role->value,
                ]);
            });

            Route::get('/orders', [KitchenOrderController::class, 'index']);
            Route::patch('/orders/{order}/status', [KitchenOrderController::class, 'updateStatus']);
        });

    // Shared table/order visibility for managers and cashiers.
    Route::middleware(['auth:sanctum', 'role:cashier,manager'])
        ->prefix('operations')
        ->group(function (): void {
            Route::get('/table-sessions', [TableSessionController::class, 'index']);
        });

    // Cashier scope (expanded in Phase 6)
    Route::middleware(['auth:sanctum', 'role:cashier,manager'])
        ->prefix('cashier')
        ->group(function (): void {
            Route::get('/ping', function (Request $request): JsonResponse {
                return response()->json([
                    'scope' => 'cashier',
                    'user_id' => $request->user()->id,
                    'role' => $request->user()->role->value,
                ]);
            });
        });

    // Manager / Admin scope (Phase 3 complete CRUD)
    Route::middleware(['auth:sanctum', 'role:manager'])
        ->prefix('admin')
        ->group(function (): void {
            Route::get('/ping', function (Request $request): JsonResponse {
                return response()->json([
                    'scope' => 'admin',
                    'user_id' => $request->user()->id,
                    'role' => $request->user()->role->value,
                ]);
            });

            Route::apiResource('categories', CategoryController::class);

            Route::patch('items/{item}/availability', [MenuItemController::class, 'toggleAvailability']);
            Route::apiResource('items', MenuItemController::class);

            Route::post('tables/{table}/regenerate-qr', [TableController::class, 'regenerateQr']);
            Route::apiResource('tables', TableController::class);

            Route::apiResource('staff', StaffController::class);

            Route::get('settings', [SettingController::class, 'show']);
            Route::put('settings', [SettingController::class, 'update']);
        });
});
