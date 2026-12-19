<?php

declare(strict_types=1);

namespace App\Services;

use PDO;
use PDOException;
use RuntimeException;

class Database
{
    private static ?PDO $instance = null;

    public static function getConnection(): PDO
    {
        if (self::$instance !== null) {
            return self::$instance;
        }

        ConfigService::load();
        $dbConfig = ConfigService::get('database.connections.mysql');

        // Prefer socket if socket file exists, or connect via host:port
        $dsn = null;
        if (!empty($dbConfig['unix_socket']) && file_exists($dbConfig['unix_socket'])) {
            $dsn = sprintf(
                'mysql:unix_socket=%s;dbname=%s;charset=%s',
                $dbConfig['unix_socket'],
                $dbConfig['database'],
                $dbConfig['charset']
            );
        } else {
            $dsn = sprintf(
                'mysql:host=%s;port=%d;dbname=%s;charset=%s',
                $dbConfig['host'],
                $dbConfig['port'],
                $dbConfig['database'],
                $dbConfig['charset']
            );
        }

        try {
            self::$instance = new PDO(
                $dsn,
                $dbConfig['username'],
                $dbConfig['password'],
                $dbConfig['options']
            );
            return self::$instance;
        } catch (PDOException $e) {
            // If socket connection failed, attempt fallback to 127.0.0.1:8889 or 3306
            if (str_contains($dsn, 'unix_socket')) {
                try {
                    $fallbackDsn = sprintf(
                        'mysql:host=%s;port=%d;dbname=%s;charset=%s',
                        $dbConfig['host'],
                        $dbConfig['port'],
                        $dbConfig['database'],
                        $dbConfig['charset']
                    );
                    self::$instance = new PDO(
                        $fallbackDsn,
                        $dbConfig['username'],
                        $dbConfig['password'],
                        $dbConfig['options']
                    );
                    return self::$instance;
                } catch (PDOException $fallbackException) {
                    throw new RuntimeException("Database connection error: " . $fallbackException->getMessage());
                }
            }
            throw new RuntimeException("Database connection error: " . $e->getMessage());
        }
    }

    private static int $transactionDepth = 0;

    public static function beginTransaction(): bool
    {
        if (self::$transactionDepth === 0 || !self::getConnection()->inTransaction()) {
            self::getConnection()->beginTransaction();
        }
        self::$transactionDepth++;
        return true;
    }

    public static function commit(): bool
    {
        if (self::$transactionDepth > 0) {
            self::$transactionDepth--;
            if (self::$transactionDepth === 0 && self::getConnection()->inTransaction()) {
                return self::getConnection()->commit();
            }
            return true;
        }
        return false;
    }

    public static function rollBack(): bool
    {
        self::$transactionDepth = 0;
        if (self::getConnection()->inTransaction()) {
            return self::getConnection()->rollBack();
        }
        return false;
    }

    public static function query(string $sql, array $params = []): array
    {
        $stmt = self::getConnection()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function queryOne(string $sql, array $params = []): ?array
    {
        $stmt = self::getConnection()->prepare($sql);
        $stmt->execute($params);
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        return $res ?: null;
    }

    public static function execute(string $sql, array $params = []): bool
    {
        $stmt = self::getConnection()->prepare($sql);
        return $stmt->execute($params);
    }

    public static function lastInsertId(): string
    {
        return self::getConnection()->lastInsertId();
    }
}
