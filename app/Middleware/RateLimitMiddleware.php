<?php

declare(strict_types=1);

namespace App\Middleware;

use App\DTO\Request;
use App\DTO\Response;

class RateLimitMiddleware
{
    private static int $maxRequests = 120; // 120 requests per minute
    private static int $decayMinutes = 1;

    public function handle(Request $request): bool
    {
        $ip = $request->clientIp();
        $cacheDir = base_path('storage/cache/ratelimit');
        if (!is_dir($cacheDir)) {
            @mkdir($cacheDir, 0775, true);
        }

        $file = $cacheDir . '/' . md5($ip) . '.json';
        $now = time();
        $windowStart = $now - (self::$decayMinutes * 60);

        $hits = [];
        if (file_exists($file)) {
            $data = json_decode((string)file_get_contents($file), true);
            if (is_array($data)) {
                $hits = array_filter($data, fn($t) => $t > $windowStart);
            }
        }

        if (count($hits) >= self::$maxRequests) {
            header('Retry-After: 60');
            Response::error('Límite de solicitudes excedido. Por favor intente más tarde.', 429);
            return false;
        }

        $hits[] = $now;
        @file_put_contents($file, json_encode($hits));
        return true;
    }
}
