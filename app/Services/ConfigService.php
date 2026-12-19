<?php

declare(strict_types=1);

namespace App\Services;

class ConfigService
{
    private static array $config = [];
    private static bool $loaded = false;

    public static function load(): void
    {
        if (self::$loaded) {
            return;
        }

        // Parse .env if exists
        $envPath = base_path('.env');
        if (file_exists($envPath)) {
            $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            foreach ($lines as $line) {
                $line = trim($line);
                if (empty($line) || str_starts_with($line, '#')) {
                    continue;
                }
                if (str_contains($line, '=')) {
                    [$k, $v] = explode('=', $line, 2);
                    $k = trim($k);
                    $v = trim($v);
                    if ((str_starts_with($v, '"') && str_ends_with($v, '"')) ||
                        (str_starts_with($v, "'") && str_ends_with($v, "'"))) {
                        $v = substr($v, 1, -1);
                    }
                    $_ENV[$k] = $v;
                    putenv("$k=$v");
                }
            }
        }

        // Load config files from config/
        $configDir = base_path('config');
        if (is_dir($configDir)) {
            foreach (glob($configDir . '/*.php') as $file) {
                $key = basename($file, '.php');
                self::$config[$key] = require $file;
            }
        }

        self::$loaded = true;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        self::load();

        if (isset(self::$config[$key])) {
            return self::$config[$key];
        }

        $parts = explode('.', $key);
        $curr = self::$config;
        foreach ($parts as $part) {
            if (is_array($curr) && array_key_exists($part, $curr)) {
                $curr = $curr[$part];
            } else {
                return env($key, $default);
            }
        }

        return $curr;
    }

    public static function set(string $key, mixed $value): void
    {
        self::$config[$key] = $value;
    }
}
