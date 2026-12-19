<?php

declare(strict_types=1);

namespace App\DTO;

class Response
{
    public static function json(
        mixed $data = null,
        int $statusCode = 200,
        string $message = 'Success',
        array $errors = [],
        array $meta = []
    ): void {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=UTF-8');

        $isSuccess = $statusCode >= 200 && $statusCode < 300;
        $payload = [
            'success' => $isSuccess,
            'message' => $message,
            'data' => $data,
            'timestamp' => date('c'),
        ];

        if (!empty($errors)) {
            $payload['errors'] = $errors;
        }

        if (!empty($meta)) {
            $payload['meta'] = $meta;
        }

        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function success(mixed $data = null, string $message = 'Operación exitosa', array $meta = []): void
    {
        self::json($data, 200, $message, [], $meta);
    }

    public static function created(mixed $data = null, string $message = 'Recurso creado exitosamente'): void
    {
        self::json($data, 201, $message);
    }

    public static function error(string $message = 'Error en la solicitud', int $statusCode = 400, array $errors = []): void
    {
        self::json(null, $statusCode, $message, $errors);
    }

    public static function unauthorized(string $message = 'No autorizado. Se requiere iniciar sesión.'): void
    {
        self::json(null, 401, $message);
    }

    public static function forbidden(string $message = 'Acceso denegado. Permisos insuficientes.'): void
    {
        self::json(null, 403, $message);
    }

    public static function notFound(string $message = 'Recurso no encontrado'): void
    {
        self::json(null, 404, $message);
    }

    public static function validationError(array $errors, string $message = 'Los datos proporcionados no son válidos'): void
    {
        self::json(null, 422, $message, $errors);
    }

    public static function serverError(string $message = 'Error interno del servidor'): void
    {
        self::json(null, 500, $message);
    }
}
