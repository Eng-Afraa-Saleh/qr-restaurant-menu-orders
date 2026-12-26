<?php

namespace App\Http\Requests\Customer;

use Illuminate\Foundation\Http\FormRequest;

class PlaceOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'idempotency_key' => ['required', 'uuid'],
            'customer_notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.menu_item_id' => ['required', 'integer', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        if (app()->getLocale() === 'ar') {
            return [
                'idempotency_key.required' => 'مفتاح منع التكرار مطلوب.',
                'idempotency_key.uuid' => 'مفتاح منع التكرار غير صالح.',
                'items.required' => 'السلة فارغة. أضف مادة واحدة على الأقل.',
                'items.min' => 'السلة فارغة. أضف مادة واحدة على الأقل.',
                'items.*.quantity.min' => 'الكمية يجب أن تكون 1 على الأقل.',
            ];
        }

        return [
            'idempotency_key.required' => 'Idempotency key is required.',
            'idempotency_key.uuid' => 'Idempotency key must be a valid UUID.',
            'items.required' => 'Your cart is empty. Add at least one item.',
            'items.min' => 'Your cart is empty. Add at least one item.',
            'items.*.quantity.min' => 'Quantity must be at least 1.',
        ];
    }
}
