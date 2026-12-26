<?php

$allowedOrigins = array_values(array_filter(array_map(
    static fn (string $origin): string => rtrim(trim($origin), '/'),
    explode(',', (string) env('CORS_ALLOWED_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173'))
)));

$frontendUrl = trim((string) env('FRONTEND_URL', ''));
if ($frontendUrl !== '') {
    $parsed = parse_url($frontendUrl);
    if (! empty($parsed['scheme']) && ! empty($parsed['host'])) {
        $frontendOrigin = $parsed['scheme'].'://'.$parsed['host'].(isset($parsed['port']) ? ':'.$parsed['port'] : '');
        if (! in_array($frontendOrigin, $allowedOrigins, true)) {
            $allowedOrigins[] = $frontendOrigin;
        }
    }
}

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    'allowed_origins' => $allowedOrigins,
    'allowed_origins_patterns' => [],
    'allowed_headers' => [
        'Content-Type',
        'Authorization',
        'Accept',
        'Accept-Language',
        'X-Requested-With',
        'X-XSRF-TOKEN',
        'X-Locale',
        'X-Idempotency-Key',
    ],
    'exposed_headers' => ['X-Locale'],
    'max_age' => 3600,
    'supports_credentials' => true,
];
