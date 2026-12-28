<?php

namespace Tests\Feature;

use App\Events\RestaurantDataChanged;
use App\Models\Category;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class RestaurantDataSyncTest extends TestCase
{
    use RefreshDatabase;

    public function test_category_changes_dispatch_a_minimal_realtime_event(): void
    {
        Event::fake([RestaurantDataChanged::class]);

        $category = Category::query()->create([
            'name_ar' => 'مشروبات',
            'name_en' => 'Drinks',
            'sort_order' => 1,
            'is_active' => true,
        ]);

        Event::assertDispatched(RestaurantDataChanged::class, function (RestaurantDataChanged $event) use ($category): bool {
            return $event->entity === 'category'
                && $event->action === 'created'
                && $event->entityId === $category->id;
        });
    }

    public function test_menu_updates_are_public_but_admin_updates_are_private(): void
    {
        $event = new RestaurantDataChanged('menu_item', 'updated', 12);
        $channels = $event->broadcastOn();
        $names = array_map(fn ($channel) => $channel->name, $channels);
        $payload = $event->broadcastWith();

        $this->assertContains('private-admin.data', $names);
        $this->assertContains('menu.updates', $names);
        $this->assertSame('menu_item', $payload['entity']);
        $this->assertSame('updated', $payload['action']);
        $this->assertSame(12, $payload['id']);
        $this->assertNotEmpty($payload['occurred_at']);
    }
}
