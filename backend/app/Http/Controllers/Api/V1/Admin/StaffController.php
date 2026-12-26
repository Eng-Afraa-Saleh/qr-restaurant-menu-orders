<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StaffRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class StaffController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $role = trim($request->string('role')->toString());
        $search = trim($request->string('search')->toString());

        $staff = User::query()
            ->when(UserRole::tryFrom($role) !== null, fn ($q) => $q->where('role', $role))
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($sub) use ($search): void {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('username', 'like', "%{$search}%");
                });
            })
            ->orderBy('role')
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => UserResource::collection($staff),
        ]);
    }

    public function store(StaffRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = User::query()->create([
            'name' => $data['name'],
            'username' => strtolower(trim($data['username'])),
            'email' => $data['email'] ?? null,
            'role' => UserRole::from($data['role']),
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : true,
            'password' => Hash::make($data['password']),
        ]);

        return response()->json([
            'data' => new UserResource($user),
        ], 201);
    }

    public function show(User $staff): JsonResponse
    {
        return response()->json([
            'data' => new UserResource($staff),
        ]);
    }

    public function update(StaffRequest $request, User $staff): JsonResponse
    {
        $data = $request->validated();
        $isArabic = app()->getLocale() === 'ar';
        $isSelf = $request->user()->id === $staff->id;
        $nextActive = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $staff->is_active;
        $nextRole = UserRole::from($data['role']);

        if ($isSelf && ! $nextActive) {
            return response()->json([
                'message' => $isArabic
                    ? 'لا يمكنك تعطيل حسابك الحالي.'
                    : 'You cannot deactivate your own active account.',
                'error_code' => 'CANNOT_DEACTIVATE_SELF',
            ], 422);
        }

        if ($isSelf && $nextRole !== UserRole::Manager) {
            return response()->json([
                'message' => $isArabic
                    ? 'لا يمكنك تخفيض صلاحية حسابك الحالي.'
                    : 'You cannot remove manager privileges from your own account.',
                'error_code' => 'CANNOT_DEMOTE_SELF',
            ], 422);
        }

        $payload = [
            'name' => $data['name'],
            'username' => strtolower(trim($data['username'])),
            'email' => $data['email'] ?? null,
            'role' => $nextRole,
            'is_active' => $nextActive,
        ];

        $passwordChanged = ! empty($data['password']);
        if ($passwordChanged) {
            $payload['password'] = Hash::make($data['password']);
        }

        $staff->update($payload);

        // Revoke active tokens whenever account is disabled or password changes
        if (! $nextActive || ($passwordChanged && ! $isSelf)) {
            $staff->tokens()->delete();
        }

        return response()->json([
            'data' => new UserResource($staff),
        ]);
    }

    public function destroy(Request $request, User $staff): JsonResponse
    {
        $isArabic = app()->getLocale() === 'ar';

        if ($request->user()->id === $staff->id) {
            return response()->json([
                'message' => $isArabic
                    ? 'لا يمكنك حذف حسابك الحالي.'
                    : 'You cannot delete your own account.',
                'error_code' => 'CANNOT_DELETE_SELF',
            ], 422);
        }

        if ($staff->invoices()->exists() || $staff->closedSessions()->exists()) {
            return response()->json([
                'message' => $isArabic
                    ? 'لا يمكن حذف موظف مرتبط بفواتير سابقة. قم بتعطيل الحساب بدلاً من ذلك.'
                    : 'Cannot delete a staff member linked to existing invoices. Deactivate the account instead.',
                'error_code' => 'STAFF_HAS_HISTORY',
            ], 409);
        }

        $staff->tokens()->delete();
        $staff->delete();

        return response()->json([
            'message' => $isArabic ? 'تم حذف الموظف بنجاح.' : 'Staff member deleted successfully.',
        ]);
    }
}
