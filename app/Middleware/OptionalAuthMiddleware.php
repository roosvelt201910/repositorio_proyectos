<?php

declare(strict_types=1);

namespace App\Middleware;

use App\DTO\Request;
use App\Services\AuthService;

class OptionalAuthMiddleware
{
    public function handle(Request $request): bool
    {
        $token = $request->bearerToken();
        if ($token) {
            $user = AuthService::validateToken($token);
            if ($user) {
                $request->setUser($user);
            }
        }
        return true;
    }
}
