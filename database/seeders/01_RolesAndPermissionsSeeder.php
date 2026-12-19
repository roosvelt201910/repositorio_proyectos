<?php

declare(strict_types=1);

namespace Database\Seeders;

use PDO;

class RolesAndPermissionsSeeder
{
    public function run(PDO $pdo): void
    {
        // 1. Roles
        $roles = [
            ['super_admin', 'Super Administrador', 'Control total de la infraestructura, usuarios, auditoría y configuraciones globales.'],
            ['admin', 'Administrador del Repositorio', 'Gestión general de proyectos, colecciones, metadatos, revisiones y publicaciones.'],
            ['coordinator', 'Coordinador Académico', 'Supervisión de proyectos de su programa de estudios, asignación de jurados y reportes.'],
            ['advisor', 'Docente Asesor', 'Asesoría metodológica y técnica, revisión de borradores y aprobación académica.'],
            ['student', 'Estudiante / Autor', 'Registro de proyectos, carga de expedientes, subsanación de observaciones.'],
            ['evaluator', 'Evaluador / Jurado', 'Evaluación académica mediante rúbricas, emisión de dictámenes y recomendaciones.'],
            ['visitor', 'Visitante Público', 'Consulta pública, búsqueda, descarga autorizada y exportación de citas bibliográficas.']
        ];

        $stmt = $pdo->prepare("INSERT INTO roles (slug, name, description) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)");
        foreach ($roles as $r) {
            $stmt->execute($r);
        }

        // 2. Permisos
        $permissions = [
            // Usuarios y Sistema
            ['users.view', 'Ver Usuarios', 'users', 'Permite visualizar la lista de usuarios'],
            ['users.manage', 'Gestionar Usuarios', 'users', 'Permite crear, editar y cambiar estado de usuarios'],
            ['settings.manage', 'Configurar Sistema', 'settings', 'Permite editar parámetros y colores institucionales'],
            ['backups.manage', 'Gestionar Copias de Seguridad', 'backups', 'Crear y descargar copias de respaldo'],
            ['audit.view', 'Ver Auditoría', 'audit', 'Consultar registros de auditoría'],
            // Comunidades y Colecciones
            ['communities.manage', 'Gestionar Comunidades', 'communities', 'Crear y reorganizar comunidades y colecciones'],
            // Proyectos
            ['projects.view_all', 'Ver Todos los Proyectos', 'projects', 'Visualizar proyectos en cualquier estado'],
            ['projects.create', 'Registrar Proyectos', 'projects', 'Crear nuevos proyectos en borrador o enviarlos'],
            ['projects.edit_own', 'Editar Proyectos Propios', 'projects', 'Modificar proyectos creados por el autor'],
            ['projects.edit_any', 'Editar Cualquier Proyecto', 'projects', 'Modificar proyectos de terceros'],
            ['projects.review', 'Revisión Documental', 'projects', 'Revisar requisitos y emitir observaciones formales'],
            ['projects.assign_evaluators', 'Designación de jurado', 'projects', 'Designar al comité antes de la evaluación'],
            ['projects.evaluate', 'Evaluar con Rúbrica', 'projects', 'Calificar proyectos mediante rúbricas de evaluación'],
            ['projects.approve', 'Aprobación Académica', 'projects', 'Emitir aprobación académica de proyectos'],
            ['projects.publish', 'Publicar Proyectos', 'projects', 'Autorizar difusión pública en el repositorio'],
            ['projects.withdraw', 'Retirar Publicación', 'projects', 'Retirar o embargar proyectos públicos'],
            // Documentos
            ['files.upload', 'Cargar Archivos', 'files', 'Subir informes, actas y evidencias'],
            ['files.download_restricted', 'Descargar Archivos Restringidos', 'files', 'Acceder a documentos no públicos'],
            // Reportes
            ['reports.view', 'Ver Reportes', 'reports', 'Consultar reportes estadísticos y ejecutivos'],
            ['reports.export', 'Exportar Reportes', 'reports', 'Generar reportes en PDF y Excel'],
        ];

        $stmtPerm = $pdo->prepare("INSERT INTO permissions (slug, name, module, description) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), module = VALUES(module), description = VALUES(description)");
        foreach ($permissions as $p) {
            $stmtPerm->execute($p);
        }

        // Obtener ids de roles y permisos
        $roleMap = $pdo->query("SELECT slug, id FROM roles")->fetchAll(PDO::FETCH_KEY_PAIR);
        $permMap = $pdo->query("SELECT slug, id FROM permissions")->fetchAll(PDO::FETCH_KEY_PAIR);

        // Asignar permisos a super_admin (todos)
        $stmtRP = $pdo->prepare("INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)");
        foreach ($permMap as $slug => $pId) {
            $stmtRP->execute([$roleMap['super_admin'], $pId]);
        }

        // Asignar permisos a admin
        $adminPerms = [
            'users.view', 'users.manage', 'settings.manage', 'communities.manage',
            'projects.view_all', 'projects.create', 'projects.edit_any', 'projects.review', 'projects.assign_evaluators',
            'projects.approve', 'projects.publish', 'projects.withdraw',
            'files.upload', 'files.download_restricted', 'reports.view', 'reports.export'
        ];
        foreach ($adminPerms as $slug) {
            if (isset($permMap[$slug])) {
                $stmtRP->execute([$roleMap['admin'], $permMap[$slug]]);
            }
        }

        // Asignar permisos a coordinator
        $coordPerms = [
            'projects.view_all', 'projects.review', 'projects.approve', 'projects.assign_evaluators',
            'files.upload', 'files.download_restricted', 'reports.view', 'reports.export'
        ];
        foreach ($coordPerms as $slug) {
            if (isset($permMap[$slug])) {
                $stmtRP->execute([$roleMap['coordinator'], $permMap[$slug]]);
            }
        }

        // Asignar permisos a advisor
        $advisorPerms = [
            'projects.view_all', 'projects.review', 'projects.approve',
            'files.upload', 'files.download_restricted'
        ];
        foreach ($advisorPerms as $slug) {
            if (isset($permMap[$slug])) {
                $stmtRP->execute([$roleMap['advisor'], $permMap[$slug]]);
            }
        }

        // Asignar permisos a evaluator
        $evalPerms = [
            'projects.evaluate', 'files.download_restricted'
        ];
        foreach ($evalPerms as $slug) {
            if (isset($permMap[$slug])) {
                $stmtRP->execute([$roleMap['evaluator'], $permMap[$slug]]);
            }
        }

        // Asignar permisos a student
        $studentPerms = [
            'projects.create', 'projects.edit_own', 'files.upload'
        ];
        foreach ($studentPerms as $slug) {
            if (isset($permMap[$slug])) {
                $stmtRP->execute([$roleMap['student'], $permMap[$slug]]);
            }
        }

        // 3. Usuarios iniciales con Argon2id
        $passwordHash = password_hash('Admin2026!', PASSWORD_ARGON2ID);
        $users = [
            [
                'username' => 'superadmin',
                'email' => 'admin@iesaltohuallaga.edu.pe',
                'password_hash' => $passwordHash,
                'first_name' => 'Roosvelt',
                'last_name' => 'Administrador General',
                'dni' => '00000001',
                'student_code' => null,
                'phone' => '+51 942 000 001',
                'role' => 'super_admin'
            ],
            [
                'username' => 'repo.admin',
                'email' => 'repo.admin@iesaltohuallaga.edu.pe',
                'password_hash' => password_hash('RepoAdmin2026!', PASSWORD_ARGON2ID),
                'first_name' => 'María',
                'last_name' => 'Flores Vega',
                'dni' => '45892104',
                'student_code' => null,
                'phone' => '+51 942 111 222',
                'role' => 'admin'
            ],
            [
                'username' => 'coord.apsti',
                'email' => 'coordinador.apsti@iesaltohuallaga.edu.pe',
                'password_hash' => password_hash('Coord2026!', PASSWORD_ARGON2ID),
                'first_name' => 'Ing. Carlos',
                'last_name' => 'Mendoza Paredes',
                'dni' => '41235678',
                'student_code' => null,
                'phone' => '+51 942 333 444',
                'role' => 'coordinator'
            ],
            [
                'username' => 'asesor.sistemas',
                'email' => 'asesor.sistemas@iesaltohuallaga.edu.pe',
                'password_hash' => password_hash('Asesor2026!', PASSWORD_ARGON2ID),
                'first_name' => 'Mg. Roberto',
                'last_name' => 'Sánchez Díaz',
                'dni' => '42987654',
                'student_code' => null,
                'phone' => '+51 942 555 666',
                'role' => 'advisor'
            ],
            [
                'username' => 'jurado.docente',
                'email' => 'jurado.docente@iesaltohuallaga.edu.pe',
                'password_hash' => password_hash('Jurado2026!', PASSWORD_ARGON2ID),
                'first_name' => 'Dra. Elena',
                'last_name' => 'Quiroz Huamán',
                'dni' => '43654321',
                'student_code' => null,
                'phone' => '+51 942 777 888',
                'role' => 'evaluator'
            ],
            [
                'username' => 'estudiante.apsti',
                'email' => 'estudiante1@iesaltohuallaga.edu.pe',
                'password_hash' => password_hash('Estudiante2026!', PASSWORD_ARGON2ID),
                'first_name' => 'Jean Pierre',
                'last_name' => 'Vásquez Córdova',
                'dni' => '74859612',
                'student_code' => 'APSTI-2024-0042',
                'phone' => '+51 942 999 001',
                'role' => 'student'
            ],
            [
                'username' => 'estudiante.agro',
                'email' => 'estudiante2@iesaltohuallaga.edu.pe',
                'password_hash' => password_hash('Estudiante2026!', PASSWORD_ARGON2ID),
                'first_name' => 'Lucía',
                'last_name' => 'Ramos Torres',
                'dni' => '76123498',
                'student_code' => 'AGRO-2024-0018',
                'phone' => '+51 942 999 002',
                'role' => 'student'
            ]
        ];

        $stmtUser = $pdo->prepare("INSERT INTO users (username, email, password_hash, first_name, last_name, dni, student_code, phone, status, email_verified_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NOW())
            ON DUPLICATE KEY UPDATE first_name=VALUES(first_name), last_name=VALUES(last_name), password_hash=VALUES(password_hash)");

        $stmtUR = $pdo->prepare("INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)");

        foreach ($users as $u) {
            $stmtUser->execute([
                $u['username'],
                $u['email'],
                $u['password_hash'],
                $u['first_name'],
                $u['last_name'],
                $u['dni'],
                $u['student_code'],
                $u['phone']
            ]);
            $userId = (int)$pdo->lastInsertId();
            if ($userId === 0) {
                $existing = $pdo->prepare("SELECT id FROM users WHERE email = ?");
                $existing->execute([$u['email']]);
                $userId = (int)$existing->fetchColumn();
            }

            if (isset($roleMap[$u['role']])) {
                $stmtUR->execute([$userId, $roleMap[$u['role']]]);
            }
        }
    }
}
