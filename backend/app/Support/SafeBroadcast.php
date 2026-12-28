<?php

namespace App\Support;

use Illuminate\Support\Facades\Log;
use Throwable;

class SafeBroadcast
{
    /**
     * Run a synchronous broadcast without allowing transport failures to
     * invalidate an already committed business operation.
     */
    public static function run(callable $broadcast, string $eventName): void
    {
        try {
            $broadcast();
        } catch (Throwable $exception) {
            Log::warning('Realtime broadcast failed; database changes remain authoritative.', [
                'event' => $eventName,
                'exception' => $exception::class,
            ]);
        }
    }
}
