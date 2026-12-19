<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Services\AuditService;
use App\Services\Database;
use PDO;

class UserController
{
    public function index(Request $request): void
    {
        $currentUser = $request->user();
        $roles = $currentUser['roles'] ?? [];
        if (!in_array('super_admin', $roles) && !in_array('admin', $roles) && !in_array('coordinator', $roles)) {
            Response::forbidden('No tienes permisos para consultar la lista de usuarios.');
            return;
        }

        $pdo = Database::getConnection();
        $page = max(1, (int)$request->query('page', 1));
        $perPage = max(1, min(100, (int)$request->query('per_page', 15)));
        $offset = ($page - 1) * $perPage;

        $conditions = [];
        $params = [];

        // Search text
        $q = trim((string)$request->query('q', ''));
        if ($q !== '') {
            $conditions[] = "(
                u.first_name LIKE :q1 OR
                u.last_name LIKE :q2 OR
                u.email LIKE :q3 OR
                u.username LIKE :q4 OR
                u.dni LIKE :q5 OR
                u.student_code LIKE :q6
            )";
            $term = "%{$q}%";
            $params['q1'] = $term;
            $params['q2'] = $term;
            $params['q3'] = $term;
            $params['q4'] = $term;
            $params['q5'] = $term;
            $params['q6'] = $term;
        }

        // Filter by role slug
        $roleFilter = trim((string)$request->query('role', ''));
        if ($roleFilter !== '') {
            $conditions[] = "EXISTS (
                SELECT 1 FROM user_roles ur2
                JOIN roles r2 ON ur2.role_id = r2.id
                WHERE ur2.user_id = u.id AND r2.slug = :role_slug
            )";
            $params['role_slug'] = $roleFilter;
        }

        // Filter by status
        $statusFilter = trim((string)$request->query('status', ''));
        if ($statusFilter !== '') {
            $conditions[] = "u.status = :status";
            $params['status'] = $statusFilter;
        }

        $where = !empty($conditions) ? 'WHERE ' . implode(' AND ', $conditions) : '';

        // Total
        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM users u $where");
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        // Data
        $sql = "
            SELECT
                u.id, u.username, u.email, u.first_name, u.last_name,
                u.dni, u.student_code, u.phone, u.status, u.created_at, u.updated_at
            FROM users u
            $where
            ORDER BY u.id DESC
            LIMIT :offset, :per_page
        ";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v);
        }
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->bindValue(':per_page', $perPage, PDO::PARAM_INT);
        $stmt->execute();
        $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Fetch roles for each user
        if (!empty($users)) {
            $userIds = array_column($users, 'id');
            $inClause = implode(',', array_map('intval', $userIds));

            $roleStmt = $pdo->query("
                SELECT ur.user_id, r.id as role_id, r.name as role_name, r.slug as role_slug,
                       prog.id as program_id, prog.name as program_name, prog.code as program_code
                FROM user_roles ur
                JOIN roles r ON ur.role_id = r.id
                LEFT JOIN academic_programs prog ON ur.academic_program_id = prog.id
                WHERE ur.user_id IN ($inClause)
            ");
            $rolesByUser = $roleStmt->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_ASSOC);

            foreach ($users as &$u) {
                $u['roles'] = $rolesByUser[$u['id']] ?? [];
            }
        }

        Response::success($users, 'Operación exitosa', [
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
            'last_page' => (int)ceil($total / $perPage)
        ]);
    }

    public function store(Request $request): void
    {
        $currentUser = $request->user();
        $userRoles = $currentUser['roles'] ?? [];
        if (!in_array('super_admin', $userRoles) && !in_array('admin', $userRoles)) {
            Response::forbidden('No tienes permisos para registrar nuevos usuarios.');
            return;
        }

        $body = $request->body();
        $firstName = trim((string)($body['first_name'] ?? ''));
        $lastName = trim((string)($body['last_name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $username = strtolower(trim((string)($body['username'] ?? '')));
        $password = (string)($body['password'] ?? '');
        $dni = trim((string)($body['dni'] ?? ''));
        $studentCode = trim((string)($body['student_code'] ?? ''));
        $phone = trim((string)($body['phone'] ?? ''));
        $roleIds = $body['role_ids'] ?? [];
        $programId = !empty($body['academic_program_id']) ? (int)$body['academic_program_id'] : null;

        // Validation
        $errors = [];
        if ($firstName === '') $errors['first_name'] = 'El nombre es obligatorio.';
        if ($lastName === '') $errors['last_name'] = 'Los apellidos son obligatorios.';
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) $errors['email'] = 'El correo electrónico no es válido.';
        if ($username === '') $errors['username'] = 'El nombre de usuario es obligatorio.';
        if (strlen($password) < 8) $errors['password'] = 'La contraseña debe tener al menos 8 caracteres.';
        if (empty($roleIds)) $errors['role_ids'] = 'Debes asignar al menos un rol al usuario.';

        $pdo = Database::getConnection();

        // Check unique email
        $chk = $pdo->prepare("SELECT id FROM users WHERE email = ? LIMIT 1");
        $chk->execute([$email]);
        if ($chk->fetch()) $errors['email'] = 'El correo electrónico ya está registrado en el sistema.';

        // Check unique username
        $chk = $pdo->prepare("SELECT id FROM users WHERE username = ? LIMIT 1");
        $chk->execute([$username]);
        if ($chk->fetch()) $errors['username'] = 'El nombre de usuario ya se encuentra en uso.';

        // Check unique DNI
        if ($dni !== '') {
            $chk = $pdo->prepare("SELECT id FROM users WHERE dni = ? LIMIT 1");
            $chk->execute([$dni]);
            if ($chk->fetch()) $errors['dni'] = 'El documento DNI ya está registrado por otro usuario.';
        }

        if (!empty($errors)) {
            Response::validationError($errors);
            return;
        }

        $hash = password_hash($password, PASSWORD_ARGON2ID, [
            'memory_cost' => 65536,
            'time_cost' => 4,
            'threads' => 1
        ]);

        $stmt = $pdo->prepare("
            INSERT INTO users (
                username, email, password_hash, first_name, last_name,
                dni, student_code, phone, status, email_verified_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NOW())
        ");
        $stmt->execute([
            $username,
            $email,
            $hash,
            $firstName,
            $lastName,
            $dni !== '' ? $dni : null,
            $studentCode !== '' ? $studentCode : null,
            $phone !== '' ? $phone : null
        ]);

        $newUserId = (int)$pdo->lastInsertId();

        // Assign roles
        $urStmt = $pdo->prepare("INSERT INTO user_roles (user_id, role_id, academic_program_id) VALUES (?, ?, ?)");
        foreach ($roleIds as $rid) {
            $urStmt->execute([$newUserId, (int)$rid, $programId]);
        }

        AuditService::log(
            $currentUser['id'] ?? null,
            'user.created',
            'users',
            (string)$newUserId,
            null,
            ['username' => $username, 'email' => $email, 'roles' => $roleIds]
        );

        Response::created([
            'id' => $newUserId,
            'username' => $username,
            'email' => $email,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'status' => 'active'
        ], 'Usuario registrado exitosamente.');
    }

    public function update(Request $request): void
    {
        $currentUser = $request->user();
        $userRoles = $currentUser['roles'] ?? [];
        if (!in_array('super_admin', $userRoles) && !in_array('admin', $userRoles)) {
            Response::forbidden('No tienes permisos para modificar usuarios.');
            return;
        }

        $id = (int)$request->routeParam('id');
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare("SELECT * FROM users WHERE id = ?");
        $stmt->execute([$id]);
        $targetUser = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$targetUser) {
            Response::notFound('Usuario no encontrado.');
            return;
        }

        $body = $request->body();
        $firstName = trim((string)($body['first_name'] ?? $targetUser['first_name']));
        $lastName = trim((string)($body['last_name'] ?? $targetUser['last_name']));
        $email = strtolower(trim((string)($body['email'] ?? $targetUser['email'])));
        $dni = trim((string)($body['dni'] ?? $targetUser['dni'] ?? ''));
        $studentCode = trim((string)($body['student_code'] ?? $targetUser['student_code'] ?? ''));
        $phone = trim((string)($body['phone'] ?? $targetUser['phone'] ?? ''));
        $status = $body['status'] ?? $targetUser['status'];
        $roleIds = $body['role_ids'] ?? null;
        $programId = !empty($body['academic_program_id']) ? (int)$body['academic_program_id'] : null;

        // Check email uniqueness if modified
        if ($email !== $targetUser['email']) {
            $chk = $pdo->prepare("SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1");
            $chk->execute([$email, $id]);
            if ($chk->fetch()) {
                Response::validationError(['email' => 'El correo electrónico ya se encuentra en uso por otra cuenta.']);
                return;
            }
        }

        // Check DNI uniqueness if modified
        if ($dni !== '' && $dni !== ($targetUser['dni'] ?? '')) {
            $chk = $pdo->prepare("SELECT id FROM users WHERE dni = ? AND id != ? LIMIT 1");
            $chk->execute([$dni, $id]);
            if ($chk->fetch()) {
                Response::validationError(['dni' => 'El DNI ya se encuentra registrado por otro usuario.']);
                return;
            }
        }

        // Prevent disabling main superadmin
        if ($id === 1 && $status !== 'active') {
            Response::badRequest('No se puede desactivar la cuenta principal de Super Administrador.');
            return;
        }

        $upStmt = $pdo->prepare("
            UPDATE users SET
                first_name = ?, last_name = ?, email = ?,
                dni = ?, student_code = ?, phone = ?, status = ?
            WHERE id = ?
        ");
        $upStmt->execute([
            $firstName,
            $lastName,
            $email,
            $dni !== '' ? $dni : null,
            $studentCode !== '' ? $studentCode : null,
            $phone !== '' ? $phone : null,
            $status,
            $id
        ]);

        // Update roles if provided
        if (is_array($roleIds) && !empty($roleIds)) {
            // Cannot remove super_admin from user 1
            if ($id === 1) {
                $superRoleStmt = $pdo->query("SELECT id FROM roles WHERE slug = 'super_admin'");
                $superRoleId = (int)$superRoleStmt->fetchColumn();
                if (!in_array($superRoleId, $roleIds)) {
                    $roleIds[] = $superRoleId;
                }
            }

            $delStmt = $pdo->prepare("DELETE FROM user_roles WHERE user_id = ?");
            $delStmt->execute([$id]);

            $insStmt = $pdo->prepare("INSERT INTO user_roles (user_id, role_id, academic_program_id) VALUES (?, ?, ?)");
            foreach ($roleIds as $rid) {
                $insStmt->execute([$id, (int)$rid, $programId]);
            }
        }

        AuditService::log(
            $currentUser['id'] ?? null,
            'user.updated',
            'users',
            (string)$id,
            $targetUser,
            ['first_name' => $firstName, 'last_name' => $lastName, 'email' => $email, 'status' => $status]
        );

        Response::success(null, 'Datos del usuario actualizados correctamente.');
    }

    public function toggleStatus(Request $request): void
    {
        $currentUser = $request->user();
        $userRoles = $currentUser['roles'] ?? [];
        if (!in_array('super_admin', $userRoles) && !in_array('admin', $userRoles)) {
            Response::forbidden('No tienes permisos para cambiar el estado de usuarios.');
            return;
        }

        $id = (int)$request->routeParam('id');
        if ($id === ($currentUser['id'] ?? 0)) {
            Response::badRequest('No puedes suspender tu propia cuenta activa.');
            return;
        }

        if ($id === 1) {
            Response::badRequest('No se puede desactivar la cuenta principal de Super Administrador.');
            return;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT status FROM users WHERE id = ?");
        $stmt->execute([$id]);
        $status = $stmt->fetchColumn();

        if ($status === false) {
            Response::notFound('Usuario no encontrado.');
            return;
        }

        $newStatus = ($status === 'active') ? 'inactive' : 'active';
        $up = $pdo->prepare("UPDATE users SET status = ? WHERE id = ?");
        $up->execute([$newStatus, $id]);

        AuditService::log(
            $currentUser['id'] ?? null,
            'user.status_toggled',
            'users',
            (string)$id,
            ['status' => $status],
            ['status' => $newStatus]
        );

        Response::success(['new_status' => $newStatus], "El estado del usuario ahora es: {$newStatus}.");
    }

    public function resetPassword(Request $request): void
    {
        $currentUser = $request->user();
        $userRoles = $currentUser['roles'] ?? [];
        if (!in_array('super_admin', $userRoles) && !in_array('admin', $userRoles)) {
            Response::forbidden('No tienes permisos para restablecer contraseñas.');
            return;
        }

        $id = (int)$request->routeParam('id');
        $body = $request->body();
        $newPass = trim((string)($body['password'] ?? ''));

        if ($newPass === '') {
            $newPass = 'Iesah' . date('Y') . '!';
        } elseif (strlen($newPass) < 8) {
            Response::badRequest('La nueva contraseña debe tener al menos 8 caracteres.');
            return;
        }

        $pdo = Database::getConnection();
        $hash = password_hash($newPass, PASSWORD_ARGON2ID, [
            'memory_cost' => 65536,
            'time_cost' => 4,
            'threads' => 1
        ]);

        $stmt = $pdo->prepare("UPDATE users SET password_hash = ? WHERE id = ?");
        $stmt->execute([$hash, $id]);

        // Invalidate active sessions
        $delSess = $pdo->prepare("DELETE FROM auth_sessions WHERE user_id = ?");
        $delSess->execute([$id]);

        AuditService::log(
            $currentUser['id'] ?? null,
            'user.password_reset',
            'users',
            (string)$id
        );

        Response::success([
            'generated_password' => $newPass
        ], 'Contraseña actualizada exitosamente. Las sesiones activas fueron cerradas.');
    }

    public function roles(Request $request): void
    {
        $pdo = Database::getConnection();
        $sql = "
            SELECT r.id, r.name, r.slug, r.description,
                   COUNT(ur.user_id) as users_count
            FROM roles r
            LEFT JOIN user_roles ur ON ur.role_id = r.id
            GROUP BY r.id
            ORDER BY r.id ASC
        ";
        $roles = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);

        // Attach permissions to each role
        $permStmt = $pdo->query("
            SELECT rp.role_id, p.id, p.name, p.slug, p.module, p.description
            FROM role_permissions rp
            JOIN permissions p ON rp.permission_id = p.id
            ORDER BY p.module ASC, p.name ASC
        ");
        $permsByRole = $permStmt->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_ASSOC);

        foreach ($roles as &$role) {
            $role['permissions'] = $permsByRole[$role['id']] ?? [];
            $role['users_count'] = (int)$role['users_count'];
        }

        Response::success($roles);
    }
}
