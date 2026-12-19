<?php

declare(strict_types=1);

namespace App\Services;

use PDO;
use RuntimeException;

class AuthService
{
    public static function attemptLogin(string $identifier, string $password, string $ip, string $userAgent): ?array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM users WHERE (email = :id1 OR username = :id2) AND status = 'active' LIMIT 1");
        $stmt->execute(['id1' => $identifier, 'id2' => $identifier]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user) {
            return null;
        }

        if (!password_verify($password, $user['password_hash'])) {
            return null;
        }

        // Load roles and permissions
        $rolesAndPerms = self::getUserRolesAndPermissions((int)$user['id']);
        $user['roles'] = $rolesAndPerms['roles'];
        $user['permissions'] = $rolesAndPerms['permissions'];
        unset($user['password_hash']);

        // Generate JWT token
        $token = self::generateJwt([
            'sub' => $user['id'],
            'username' => $user['username'],
            'email' => $user['email'],
            'roles' => $user['roles'],
            'exp' => time() + (ConfigService::get('app.token_expiration_hours', 24) * 3600),
            'iat' => time()
        ]);

        // Register session in auth_sessions
        $tokenHash = hash('sha256', $token);
        $sessionId = bin2hex(random_bytes(32));
        $expiresAt = date('Y-m-d H:i:s', time() + (ConfigService::get('app.token_expiration_hours', 24) * 3600));

        $stmtSess = $pdo->prepare("INSERT INTO auth_sessions (id, user_id, token_hash, ip_address, user_agent, expires_at)
            VALUES (?, ?, ?, ?, ?, ?)");
        $stmtSess->execute([$sessionId, $user['id'], $tokenHash, $ip, substr($userAgent, 0, 255), $expiresAt]);

        // Audit Log
        AuditService::log((int)$user['id'], 'auth.login', 'users', (string)$user['id'], null, ['ip' => $ip]);

        return [
            'user' => $user,
            'token' => $token,
            'expires_at' => $expiresAt
        ];
    }

    public static function validateToken(string $token): ?array
    {
        $payload = self::verifyJwt($token);
        if (!$payload || empty($payload['sub'])) {
            return null;
        }

        $userId = (int)$payload['sub'];
        return self::findUserById($userId);
    }

    public static function findUserById(int $userId): ?array
    {
        $pdo = Database::getConnection();

        // Check if user is active
        $stmt = $pdo->prepare("SELECT id, username, email, first_name, last_name, dni, student_code, phone, address, city, biography, orcid, specialty, avatar, status FROM users WHERE id = ? AND status = 'active' LIMIT 1");
        $stmt->execute([$userId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user) {
            return null;
        }

        $rolesAndPerms = self::getUserRolesAndPermissions($userId);
        $user['roles'] = $rolesAndPerms['roles'];
        $user['permissions'] = $rolesAndPerms['permissions'];

        return $user;
    }

    public static function getUserRolesAndPermissions(int $userId): array
    {
        $pdo = Database::getConnection();

        // Roles
        $stmtRoles = $pdo->prepare("
            SELECT r.slug
            FROM roles r
            JOIN user_roles ur ON ur.role_id = r.id
            WHERE ur.user_id = ?
        ");
        $stmtRoles->execute([$userId]);
        $roles = $stmtRoles->fetchAll(PDO::FETCH_COLUMN);

        // Permissions
        $stmtPerms = $pdo->prepare("
            SELECT DISTINCT p.slug
            FROM permissions p
            JOIN role_permissions rp ON rp.permission_id = p.id
            JOIN user_roles ur ON ur.role_id = rp.role_id
            WHERE ur.user_id = ?
        ");
        $stmtPerms->execute([$userId]);
        $permissions = $stmtPerms->fetchAll(PDO::FETCH_COLUMN);

        return [
            'roles' => $roles,
            'permissions' => $permissions
        ];
    }

    public static function hasPermission(array $user, string $permissionSlug): bool
    {
        if (in_array('super_admin', $user['roles'] ?? [])) {
            return true;
        }

        return in_array($permissionSlug, $user['permissions'] ?? []);
    }

    public static function hasRole(array $user, string|array $role): bool
    {
        $userRoles = $user['roles'] ?? [];
        if (in_array('super_admin', $userRoles)) {
            return true;
        }

        if (is_array($role)) {
            return !empty(array_intersect($role, $userRoles));
        }

        return in_array($role, $userRoles);
    }

    private static function generateJwt(array $payload): string
    {
        $secret = ConfigService::get('app.jwt_secret', 'ies-alto-huallaga-2026-secret');
        $header = ['typ' => 'JWT', 'alg' => 'HS256'];

        $b64Header = self::base64UrlEncode(json_encode($header));
        $b64Payload = self::base64UrlEncode(json_encode($payload));

        $signature = hash_hmac('sha256', "$b64Header.$b64Payload", $secret, true);
        $b64Signature = self::base64UrlEncode($signature);

        return "$b64Header.$b64Payload.$b64Signature";
    }

    private static function verifyJwt(string $jwt): ?array
    {
        $secret = ConfigService::get('app.jwt_secret', 'ies-alto-huallaga-2026-secret');
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) {
            return null;
        }

        [$b64Header, $b64Payload, $b64Signature] = $parts;
        $signature = self::base64UrlDecode($b64Signature);
        $expectedSignature = hash_hmac('sha256', "$b64Header.$b64Payload", $secret, true);

        if (!hash_equals($expectedSignature, $signature)) {
            return null;
        }

        $payload = json_decode(self::base64UrlDecode($b64Payload), true);
        if (!is_array($payload)) {
            return null;
        }

        if (isset($payload['exp']) && $payload['exp'] < time()) {
            return null; // Expired
        }

        return $payload;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        return base64_decode(strtr($data, '-_', '+/'));
    }
}
