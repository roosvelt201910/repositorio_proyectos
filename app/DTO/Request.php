<?php

declare(strict_types=1);

namespace App\DTO;

class Request
{
    private string $method;
    private string $uri;
    private array $queryParams;
    private array $body;
    private array $files;
    private array $headers;
    private array $routeParams = [];
    private ?array $user = null;
    private string $clientIp;

    public function __construct(
        string $method,
        string $uri,
        array $queryParams,
        array $body,
        array $files,
        array $headers,
        string $clientIp
    ) {
        $this->method = strtoupper($method);
        $this->uri = $uri;
        $this->queryParams = $queryParams;
        $this->body = $body;
        $this->files = $files;
        $this->headers = $headers;
        $this->clientIp = $clientIp;
    }

    public static function capture(): self
    {
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);

        // Normalize base path if in subdirectory (e.g. /repositorio/public or /repositorio)
        $scriptName = dirname($_SERVER['SCRIPT_NAME'] ?? '');
        if ($scriptName !== '/' && $scriptName !== '\\' && str_starts_with($uri, $scriptName)) {
            $uri = substr($uri, strlen($scriptName));
        }

        // Also handle case where request came through root without /public
        $parentDir = dirname($scriptName);
        if ($parentDir !== '/' && $parentDir !== '\\' && str_starts_with($uri, $parentDir)) {
            $uri = substr($uri, strlen($parentDir));
        }

        // Also strip /public if present
        if (str_starts_with($uri, '/public')) {
            $uri = substr($uri, strlen('/public'));
        }

        // Also strip /index.php if present
        if (str_starts_with($uri, '/index.php')) {
            $uri = substr($uri, strlen('/index.php'));
        }

        if ($uri === false || $uri === '') {
            $uri = '/';
        }

        $headers = [];
        if (function_exists('getallheaders')) {
            $allHeaders = getallheaders();
            if (is_array($allHeaders)) {
                foreach ($allHeaders as $hk => $hv) {
                    $headers[strtolower($hk)] = $hv;
                }
            }
        }

        foreach ($_SERVER as $k => $v) {
            if (str_starts_with($k, 'HTTP_')) {
                $name = str_replace('_', '-', strtolower(substr($k, 5)));
                $headers[$name] = $v;
            } elseif (in_array($k, ['CONTENT_TYPE', 'CONTENT_LENGTH'])) {
                $name = str_replace('_', '-', strtolower($k));
                $headers[$name] = $v;
            }
        }

        // Handle Apache / FastCGI Authorization header variations
        if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
            $headers['authorization'] = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
        } elseif (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
            $headers['authorization'] = $_SERVER['HTTP_AUTHORIZATION'];
        } elseif (!empty($_SERVER['REDIRECT_REDIRECT_HTTP_AUTHORIZATION'])) {
            $headers['authorization'] = $_SERVER['REDIRECT_REDIRECT_HTTP_AUTHORIZATION'];
        }

        $body = [];
        $contentType = $headers['content-type'] ?? '';
        if (str_contains($contentType, 'application/json')) {
            $raw = file_get_contents('php://input');
            if (!empty($raw)) {
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) {
                    $body = $decoded;
                }
            }
        } else {
            $body = $_POST;
        }

        $clientIp = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
        if (str_contains($clientIp, ',')) {
            $clientIp = trim(explode(',', $clientIp)[0]);
        }

        return new self(
            $method,
            $uri,
            $_GET,
            $body,
            $_FILES,
            $headers,
            $clientIp
        );
    }

    public function getMethod(): string
    {
        return $this->method;
    }

    public function getUri(): string
    {
        return $this->uri;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->queryParams[$key] ?? $default;
    }

    public function allQuery(): array
    {
        return $this->queryParams;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body[$key] ?? $this->queryParams[$key] ?? $default;
    }

    public function all(): array
    {
        return array_merge($this->queryParams, $this->body);
    }

    public function body(): array
    {
        return $this->body;
    }

    public function file(string $key): ?array
    {
        return $this->files[$key] ?? null;
    }

    public function header(string $key, ?string $default = null): ?string
    {
        $k = strtolower($key);
        return $this->headers[$k] ?? $default;
    }

    public function bearerToken(): ?string
    {
        $auth = $this->header('authorization')
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_REDIRECT_HTTP_AUTHORIZATION']
            ?? null;

        if ($auth && preg_match('/Bearer\s+(.*)$/i', (string)$auth, $matches)) {
            return trim($matches[1]);
        }

        // Also check cookies or query param
        if (!empty($_COOKIE['auth_token'])) {
            return $_COOKIE['auth_token'];
        }

        return $this->query('token');
    }

    public function setRouteParams(array $params): void
    {
        $this->routeParams = $params;
    }

    public function routeParam(string $key, mixed $default = null): mixed
    {
        return $this->routeParams[$key] ?? $default;
    }

    public function setUser(?array $user): void
    {
        $this->user = $user;
    }

    public function user(): ?array
    {
        return $this->user;
    }

    public function clientIp(): string
    {
        return $this->clientIp;
    }

    public function userAgent(): string
    {
        return $this->header('user-agent', 'Unknown');
    }
}
