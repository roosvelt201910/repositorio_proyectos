<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Services\AuthService;
use App\Services\Database;
use App\Services\AuditService;

class AuthController
{
    public function login(Request $request): void
    {
        $identifier = trim((string)$request->input('username', ''));
        $password = (string)$request->input('password', '');

        if (empty($identifier) || empty($password)) {
            Response::validationError([
                'username' => 'El usuario o correo electrónico es obligatorio.',
                'password' => 'La contraseña es obligatoria.'
            ]);
            return;
        }

        $result = AuthService::attemptLogin(
            $identifier,
            $password,
            $request->clientIp(),
            $request->userAgent()
        );

        if (!$result) {
            Response::error('Credenciales incorrectas o usuario inactivo.', 401);
            return;
        }

        Response::success($result, 'Inicio de sesión exitoso');
    }

    public function me(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        // Return latest data from database
        $freshUser = AuthService::findUserById((int)$user['id']);
        Response::success($freshUser ?? $user);
    }

    public function updateProfile(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $userId = (int)$user['id'];
        $email = trim((string)$request->input('email', $user['email'] ?? ''));
        $firstName = trim((string)$request->input('first_name', $user['first_name'] ?? ''));
        $lastName = trim((string)$request->input('last_name', $user['last_name'] ?? ''));
        $phone = trim((string)$request->input('phone', ''));
        $address = trim((string)$request->input('address', ''));
        $city = trim((string)$request->input('city', 'Tocache'));
        $biography = trim((string)$request->input('biography', ''));
        $orcid = trim((string)$request->input('orcid', ''));
        $specialty = trim((string)$request->input('specialty', ''));
        $avatar = trim((string)$request->input('avatar', ''));

        if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::validationError(['email' => 'Debe ingresar un correo electrónico válido.']);
            return;
        }

        if (empty($firstName) || empty($lastName)) {
            Response::validationError([
                'first_name' => 'El nombre es obligatorio.',
                'last_name' => 'Los apellidos son obligatorios.'
            ]);
            return;
        }

        $pdo = Database::getConnection();

        // Check if email is already taken by another user
        $checkStmt = $pdo->prepare("SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1");
        $checkStmt->execute([$email, $userId]);
        if ($checkStmt->fetch()) {
            Response::validationError(['email' => 'El correo electrónico ya se encuentra registrado por otro usuario.']);
            return;
        }

        $updateStmt = $pdo->prepare("
            UPDATE users 
            SET email = ?,
                first_name = ?,
                last_name = ?,
                phone = ?,
                address = ?,
                city = ?,
                biography = ?,
                orcid = ?,
                specialty = ?,
                avatar = ?,
                updated_at = NOW()
            WHERE id = ?
        ");

        $updateStmt->execute([
            $email,
            $firstName,
            $lastName,
            $phone ?: null,
            $address ?: null,
            $city ?: null,
            $biography ?: null,
            $orcid ?: null,
            $specialty ?: null,
            $avatar ?: null,
            $userId
        ]);

        AuditService::log($userId, 'user.profile_update', 'users', (string)$userId);

        $refreshedUser = AuthService::findUserById($userId);
        Response::success($refreshedUser, 'Perfil de usuario actualizado exitosamente');
    }

    public function logout(Request $request): void
    {
        $token = $request->bearerToken();
        if ($token) {
            $pdo = Database::getConnection();
            $hash = hash('sha256', $token);
            $stmt = $pdo->prepare("DELETE FROM auth_sessions WHERE token_hash = ?");
            $stmt->execute([$hash]);
        }

        Response::success(null, 'Sesión cerrada exitosamente');
    }

    public function changePassword(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $currentPass = (string)$request->input('current_password', '');
        $newPass = (string)$request->input('new_password', '');

        if (strlen($newPass) < 8) {
            Response::validationError(['new_password' => 'La nueva contraseña debe tener al menos 8 caracteres.']);
            return;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT password_hash FROM users WHERE id = ?");
        $stmt->execute([$user['id']]);
        $hash = $stmt->fetchColumn();

        if (!password_verify($currentPass, (string)$hash)) {
            Response::error('La contraseña actual es incorrecta.', 400);
            return;
        }

        $newHash = password_hash($newPass, PASSWORD_ARGON2ID);
        $upd = $pdo->prepare("UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?");
        $upd->execute([$newHash, $user['id']]);

        AuditService::log((int)$user['id'], 'user.password_change', 'users', (string)$user['id']);

        Response::success(null, 'Contraseña actualizada exitosamente');
    }
}
