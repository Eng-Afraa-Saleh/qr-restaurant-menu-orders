<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\MenuItemRequest;
use App\Http\Resources\MenuItemResource;
use App\Models\MenuItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class MenuItemController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $categoryId = $request->integer('category_id');
        $search = trim($request->string('search')->toString());
        $availability = $request->string('availability')->toString();

        $items = MenuItem::query()
            ->with('category:id,name_ar,name_en')
            ->when($categoryId > 0, fn ($q) => $q->where('category_id', $categoryId))
            ->when($availability === 'available', fn ($q) => $q->where('is_available', true))
            ->when($availability === 'unavailable', fn ($q) => $q->where('is_available', false))
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($sub) use ($search): void {
                    $sub->where('name_ar', 'like', "%{$search}%")
                        ->orWhere('name_en', 'like', "%{$search}%");
                });
            })
            ->ordered()
            ->get();

        return response()->json([
            'data' => MenuItemResource::collection($items),
        ]);
    }

    public function store(MenuItemRequest $request): JsonResponse
    {
        $data = $request->validated();
        $imagePath = null;

        if ($request->hasFile('image')) {
            $imagePath = $this->storeSafeImage($request);
        }

        $item = MenuItem::query()->create([
            'category_id' => (int) $data['category_id'],
            'name_ar' => $data['name_ar'],
            'name_en' => $data['name_en'],
            'description_ar' => $data['description_ar'] ?? null,
            'description_en' => $data['description_en'] ?? null,
            'price' => round((float) $data['price'], 2),
            'image_path' => $imagePath,
            'is_available' => array_key_exists('is_available', $data) ? (bool) $data['is_available'] : true,
            'sort_order' => (int) ($data['sort_order'] ?? 0),
        ]);

        $item->load('category:id,name_ar,name_en');

        return response()->json([
            'data' => new MenuItemResource($item),
        ], 201);
    }

    public function show(MenuItem $item): JsonResponse
    {
        $item->load('category:id,name_ar,name_en');

        return response()->json([
            'data' => new MenuItemResource($item),
        ]);
    }

    public function update(MenuItemRequest $request, MenuItem $item): JsonResponse
    {
        $data = $request->validated();
        $imagePath = $item->image_path;

        if ($request->boolean('remove_image') && $imagePath) {
            Storage::disk('public')->delete($imagePath);
            $imagePath = null;
        }

        if ($request->hasFile('image')) {
            if ($imagePath) {
                Storage::disk('public')->delete($imagePath);
            }
            $imagePath = $this->storeSafeImage($request);
        }

        $item->update([
            'category_id' => (int) $data['category_id'],
            'name_ar' => $data['name_ar'],
            'name_en' => $data['name_en'],
            'description_ar' => $data['description_ar'] ?? null,
            'description_en' => $data['description_en'] ?? null,
            'price' => round((float) $data['price'], 2),
            'image_path' => $imagePath,
            'is_available' => array_key_exists('is_available', $data) ? (bool) $data['is_available'] : $item->is_available,
            'sort_order' => (int) ($data['sort_order'] ?? $item->sort_order),
        ]);

        $item->load('category:id,name_ar,name_en');

        return response()->json([
            'data' => new MenuItemResource($item),
        ]);
    }

    public function toggleAvailability(MenuItem $item): JsonResponse
    {
        $item->forceFill(['is_available' => ! $item->is_available])->save();
        $item->load('category:id,name_ar,name_en');

        return response()->json([
            'data' => new MenuItemResource($item),
        ]);
    }

    public function destroy(MenuItem $item): JsonResponse
    {
        if ($item->image_path) {
            Storage::disk('public')->delete($item->image_path);
        }

        $item->delete();

        $isArabic = app()->getLocale() === 'ar';

        return response()->json([
            'message' => $isArabic ? 'تم حذف المادة بنجاح.' : 'Menu item deleted successfully.',
        ]);
    }

    private function storeSafeImage(MenuItemRequest $request): string
    {
        $file = $request->file('image');
        $extension = strtolower($file->guessExtension() ?: 'jpg');
        $allowed = ['jpg', 'jpeg', 'png', 'webp'];

        if (! in_array($extension, $allowed, true)) {
            $extension = 'jpg';
        }

        $filename = Str::uuid()->toString().'.'.$extension;

        return $file->storeAs('items', $filename, 'public');
    }
}
