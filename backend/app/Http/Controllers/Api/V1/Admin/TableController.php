<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RestaurantTableRequest;
use App\Http\Resources\RestaurantTableResource;
use App\Models\RestaurantTable;
use Illuminate\Http\JsonResponse;

class TableController extends Controller
{
    public function index(): JsonResponse
    {
        $tables = RestaurantTable::query()
            ->with('openSession:id,table_id,session_code,status')
            ->orderByRaw('LENGTH(table_number), table_number')
            ->get();

        return response()->json([
            'data' => RestaurantTableResource::collection($tables),
        ]);
    }

    public function store(RestaurantTableRequest $request): JsonResponse
    {
        $data = $request->validated();

        $table = RestaurantTable::query()->create([
            'table_number' => strtoupper(trim($data['table_number'])),
            'label_ar' => $data['label_ar'] ?? null,
            'label_en' => $data['label_en'] ?? null,
            'seats_count' => (int) ($data['seats_count'] ?? 4),
            'qr_token' => RestaurantTable::generateQrToken(),
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : true,
        ]);

        $table->load('openSession:id,table_id,session_code,status');

        return response()->json([
            'data' => new RestaurantTableResource($table),
        ], 201);
    }

    public function show(RestaurantTable $table): JsonResponse
    {
        $table->load('openSession:id,table_id,session_code,status');

        return response()->json([
            'data' => new RestaurantTableResource($table),
        ]);
    }

    public function update(RestaurantTableRequest $request, RestaurantTable $table): JsonResponse
    {
        $data = $request->validated();

        $table->update([
            'table_number' => strtoupper(trim($data['table_number'])),
            'label_ar' => $data['label_ar'] ?? null,
            'label_en' => $data['label_en'] ?? null,
            'seats_count' => (int) ($data['seats_count'] ?? $table->seats_count),
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $table->is_active,
        ]);

        $table->load('openSession:id,table_id,session_code,status');

        return response()->json([
            'data' => new RestaurantTableResource($table),
        ]);
    }

    public function regenerateQr(RestaurantTable $table): JsonResponse
    {
        $table->forceFill([
            'qr_token' => RestaurantTable::generateQrToken(),
        ])->save();

        $table->load('openSession:id,table_id,session_code,status');

        return response()->json([
            'data' => new RestaurantTableResource($table),
        ]);
    }

    public function destroy(RestaurantTable $table): JsonResponse
    {
        $isArabic = app()->getLocale() === 'ar';

        if ($table->openSession()->exists()) {
            return response()->json([
                'message' => $isArabic
                    ? 'لا يمكن حذف طاولة لديها جلسة مفتوحة حالياً.'
                    : 'Cannot delete a table with an active open session.',
                'error_code' => 'TABLE_HAS_OPEN_SESSION',
            ], 409);
        }

        if ($table->orders()->exists() || $table->sessions()->exists()) {
            return response()->json([
                'message' => $isArabic
                    ? 'لا يمكن حذف طاولة مرتبطة بسجلات طلبات سابقة. يمكنك تعطيلها بدلاً من ذلك.'
                    : 'Cannot delete a table with historical sessions. Deactivate it instead.',
                'error_code' => 'TABLE_HAS_HISTORY',
            ], 409);
        }

        $table->delete();

        return response()->json([
            'message' => $isArabic ? 'تم حذف الطاولة بنجاح.' : 'Table deleted successfully.',
        ]);
    }
}
