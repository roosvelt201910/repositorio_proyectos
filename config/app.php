<?php

declare(strict_types=1);

return [
    'name' => env('APP_NAME', 'Repositorio Institucional IES Alto Huallaga'),
    'env' => env('APP_ENV', 'local'),
    'debug' => env('APP_DEBUG', true),
    'url' => env('APP_URL', 'http://localhost:8888/repositorio/public'),
    'timezone' => env('APP_TIMEZONE', 'America/Lima'),
    'jwt_secret' => env('JWT_SECRET', 'ies-alto-huallaga-jwt-token-secret-2026'),
    'token_expiration_hours' => (int)env('AUTH_TOKEN_EXPIRATION_HOURS', 24),
];
