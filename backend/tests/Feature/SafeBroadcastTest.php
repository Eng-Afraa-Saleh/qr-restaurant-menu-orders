<?php

namespace Tests\Feature;

use App\Support\SafeBroadcast;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Tests\TestCase;

class SafeBroadcastTest extends TestCase
{
    public function test_broadcast_transport_failure_does_not_escape_into_business_request(): void
    {
        Log::shouldReceive('warning')
            ->once()
            ->with(
                'Realtime broadcast failed; database changes remain authoritative.',
                [
                    'event' => 'order.created',
                    'exception' => RuntimeException::class,
                ]
            );

        SafeBroadcast::run(
            fn () => throw new RuntimeException('Reverb is unavailable.'),
            'order.created'
        );

        $this->assertTrue(true);
    }

    public function test_successful_broadcast_callback_runs_normally(): void
    {
        $called = false;

        SafeBroadcast::run(
            function () use (&$called): void {
                $called = true;
            },
            'order.created'
        );

        $this->assertTrue($called);
    }
}
