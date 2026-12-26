<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetLocale
{
    private const SUPPORTED = ['ar', 'en'];

    /**
     * Resolve request locale from X-Locale or Accept-Language header.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $candidate = strtolower(trim((string) ($request->header('X-Locale') ?: $request->header('Accept-Language', ''))));
        $locale = substr($candidate, 0, 2);

        if (! in_array($locale, self::SUPPORTED, true)) {
            $locale = config('app.locale', 'ar');
        }

        app()->setLocale($locale);

        $response = $next($request);
        $response->headers->set('X-Locale', $locale);

        return $response;
    }
}
