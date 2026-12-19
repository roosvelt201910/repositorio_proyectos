<?php

declare(strict_types=1);

namespace App\Services;

use App\DTO\Request;
use App\DTO\Response;
use Throwable;

class Router
{
    private array $routes = [];
    private string $currentPrefix = '';
    private array $currentMiddleware = [];

    public function group(array $attributes, callable $callback): void
    {
        $previousPrefix = $this->currentPrefix;
        $previousMiddleware = $this->currentMiddleware;

        if (isset($attributes['prefix'])) {
            $this->currentPrefix .= '/' . trim($attributes['prefix'], '/');
        }

        if (isset($attributes['middleware'])) {
            $m = is_array($attributes['middleware']) ? $attributes['middleware'] : [$attributes['middleware']];
            $this->currentMiddleware = array_merge($this->currentMiddleware, $m);
        }

        $callback($this);

        $this->currentPrefix = $previousPrefix;
        $this->currentMiddleware = $previousMiddleware;
    }

    public function addRoute(string $method, string $path, mixed $handler, array $middleware = []): void
    {
        $fullPath = $this->currentPrefix . '/' . trim($path, '/');
        $fullPath = '/' . trim($fullPath, '/');
        if ($fullPath !== '/') {
            $fullPath = rtrim($fullPath, '/');
        }

        $mergedMiddleware = array_merge($this->currentMiddleware, $middleware);

        // Convert {param} placeholders into regex captures
        $pattern = preg_replace('/\{([a-zA-Z0-9_]+)\}/', '(?P<$1>[^/]+)', $fullPath);
        $pattern = "#^" . $pattern . "$#";

        $this->routes[] = [
            'method' => strtoupper($method),
            'path' => $fullPath,
            'pattern' => $pattern,
            'handler' => $handler,
            'middleware' => $mergedMiddleware,
        ];
    }

    public function get(string $path, mixed $handler, array $middleware = []): void
    {
        $this->addRoute('GET', $path, $handler, $middleware);
    }

    public function post(string $path, mixed $handler, array $middleware = []): void
    {
        $this->addRoute('POST', $path, $handler, $middleware);
    }

    public function put(string $path, mixed $handler, array $middleware = []): void
    {
        $this->addRoute('PUT', $path, $handler, $middleware);
    }

    public function delete(string $path, mixed $handler, array $middleware = []): void
    {
        $this->addRoute('DELETE', $path, $handler, $middleware);
    }

    public function options(string $path, mixed $handler, array $middleware = []): void
    {
        $this->addRoute('OPTIONS', $path, $handler, $middleware);
    }

    public function dispatch(Request $request): void
    {
        $method = $request->getMethod();
        $uri = '/' . trim($request->getUri(), '/');
        if ($uri !== '/') {
            $uri = rtrim($uri, '/');
        }

        // Handle OPTIONS preflight for CORS automatically
        if ($method === 'OPTIONS') {
            header('Access-Control-Allow-Origin: *');
            header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
            header('Access-Control-Max-Age: 86400');
            http_response_code(204);
            exit;
        }

        foreach ($this->routes as $route) {
            if ($route['method'] !== $method && !($method === 'HEAD' && $route['method'] === 'GET')) {
                continue;
            }

            if (preg_match($route['pattern'], $uri, $matches)) {
                $params = [];
                foreach ($matches as $key => $val) {
                    if (is_string($key)) {
                        $params[$key] = urldecode($val);
                    }
                }
                $request->setRouteParams($params);

                try {
                    // Run middleware pipeline
                    foreach ($route['middleware'] as $mwClass) {
                        $mw = new $mwClass();
                        $result = $mw->handle($request);
                        if ($result === false) {
                            return; // Middleware aborted and sent response
                        }
                    }

                    // Execute Handler
                    $handler = $route['handler'];
                    if (is_callable($handler)) {
                        $handler($request);
                        return;
                    }

                    if (is_array($handler) && count($handler) === 2) {
                        [$controllerClass, $action] = $handler;
                        $controller = new $controllerClass();
                        $controller->$action($request);
                        return;
                    }

                    Response::serverError('Handler de ruta inválido');
                    return;
                } catch (Throwable $e) {
                    $this->handleException($e);
                    return;
                }
            }
        }

        Response::notFound("Ruta no encontrada: [$method] $uri");
    }

    private function handleException(Throwable $e): void
    {
        // Log exception to storage/logs
        $logFile = base_path('storage/logs/error.log');
        $msg = sprintf("[%s] %s in %s:%d\nStack trace:\n%s\n\n",
            date('Y-m-d H:i:s'),
            $e->getMessage(),
            $e->getFile(),
            $e->getLine(),
            $e->getTraceAsString()
        );
        @file_put_contents($logFile, $msg, FILE_APPEND);

        $isDebug = ConfigService::get('app.debug', false);
        if ($isDebug) {
            Response::json([
                'error' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'trace' => explode("\n", $e->getTraceAsString())
            ], 500, 'Excepción en el servidor');
        } else {
            Response::serverError('Ocurrió un error inesperado en el servidor');
        }
    }
}
