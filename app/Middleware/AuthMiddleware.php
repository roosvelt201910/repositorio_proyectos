<?php

declare(strict_types=1);

namespace App\Middleware;

use App\DTO\Request;
use App\DTO\Response;
use App\Services\AuthService;

class AuthMiddleware
{
    public function handle(Request $request): bool
    {
        $token = $request->bearerToken();
        if (!$token) {
            Response::unauthorized('Token de autorización no proporcionado.');
            return false;
        }

        $user = AuthService::validateToken($token);
        if (!$user) {
            Response::unauthorized('Token inválido o expirado.');
            return false;
        }

        $request->setUser($user);
        return true;
    }
}
