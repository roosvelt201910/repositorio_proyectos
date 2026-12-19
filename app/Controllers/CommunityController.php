<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Repositories\CommunityRepository;
use App\Repositories\ProjectRepository;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\Database;
use PDO;

class CommunityController
{
    public function index(Request $request): void
    {
        $tree = CommunityRepository::getTree(true);
        Response::success($tree);
    }

    public function show(Request $request): void
    {
        $slug = (string)$request->routeParam('slug');
        $community = CommunityRepository::findCommunityBySlug($slug);

        if (!$community) {
            Response::notFound('Comunidad no encontrada');
            return;
        }

        // Fetch recent projects in this community
        $projects = ProjectRepository::search(['community_id' => $community['id']], 1, 8, 'recent', true);
        $community['recent_projects'] = $projects['items'];

        Response::success($community);
    }

    public function programs(Request $request): void
    {
        $pdo = Database::getConnection();
        $programs = $pdo->query("SELECT * FROM academic_programs WHERE is_active = 1 ORDER BY code ASC")->fetchAll(PDO::FETCH_ASSOC);
        Response::success($programs);
    }

    public function types(Request $request): void
    {
        $pdo = Database::getConnection();
        $types = $pdo->query("SELECT * FROM project_types WHERE is_active = 1 ORDER BY sort_order ASC")->fetchAll(PDO::FETCH_ASSOC);
        Response::success($types);
    }

    public function periods(Request $request): void
    {
        $pdo = Database::getConnection();
        $periods = $pdo->query("SELECT * FROM academic_periods ORDER BY year DESC, semester DESC")->fetchAll(PDO::FETCH_ASSOC);
        Response::success($periods);
    }

    public function rubrics(Request $request): void
    {
        $pdo = Database::getConnection();
        $rubric = $pdo->query("SELECT * FROM evaluation_rubrics WHERE is_active = 1 LIMIT 1")->fetch(PDO::FETCH_ASSOC);

        if ($rubric) {
            $stmtC = $pdo->prepare("SELECT * FROM evaluation_criteria WHERE rubric_id = ? ORDER BY order_num ASC");
            $stmtC->execute([$rubric['id']]);
            $criteria = $stmtC->fetchAll(PDO::FETCH_ASSOC);
            foreach ($criteria as &$c) {
                if (!empty($c['achievement_levels'])) {
                    $c['achievement_levels'] = json_decode($c['achievement_levels'], true);
                }
            }
            $rubric['criteria'] = $criteria;
        }

        Response::success($rubric);
    }

    public function allPrograms(Request $request): void
    {
        $pdo = Database::getConnection();
        $sql = "
            SELECT p.*,
                   COUNT(DISTINCT proj.id) as projects_count,
                   COUNT(DISTINCT comm.id) as communities_count
            FROM academic_programs p
            LEFT JOIN projects proj ON proj.academic_program_id = p.id
            LEFT JOIN communities comm ON comm.academic_program_id = p.id
            GROUP BY p.id
            ORDER BY p.code ASC
        ";
        $programs = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
        Response::success($programs);
    }

    public function storeProgram(Request $request): void
    {
        $body = $request->body();
        $code = strtoupper(trim((string)($body['code'] ?? '')));
        $name = trim((string)($body['name'] ?? ''));
        $description = trim((string)($body['description'] ?? ''));
        $logoUrl = !empty($body['logo_url']) ? trim((string)$body['logo_url']) : null;

        if ($code === '' || $name === '') {
            Response::validationError(['name' => 'El código y nombre del programa son obligatorios.']);
            return;
        }

        $slug = strtolower(preg_replace('/[^a-zA-Z0-9]+/', '-', $name));
        $slug = trim($slug, '-');

        $pdo = Database::getConnection();
        $chk = $pdo->prepare("SELECT id FROM academic_programs WHERE code = ? OR slug = ? LIMIT 1");
        $chk->execute([$code, $slug]);
        if ($chk->fetch()) {
            Response::badRequest('El código o nombre del programa ya existe.');
            return;
        }

        $stmt = $pdo->prepare("INSERT INTO academic_programs (code, name, slug, description, logo_url, is_active) VALUES (?, ?, ?, ?, ?, 1)");
        $stmt->execute([$code, $name, $slug, $description, $logoUrl]);
        $newId = (int)$pdo->lastInsertId();

        $user = $request->user();
        if ($user) {
            AuditService::log((int)$user['id'], 'academic_programs.create', 'academic_programs', (string)$newId, null, [
                'code' => $code,
                'name' => $name,
                'logo_url' => $logoUrl
            ]);
        }

        Response::created(['id' => $newId, 'code' => $code, 'name' => $name, 'slug' => $slug, 'logo_url' => $logoUrl], 'Programa de estudios registrado exitosamente.');
    }

    public function updateProgram(Request $request): void
    {
        $id = (int)$request->routeParam('id');
        $body = $request->body();
        $code = strtoupper(trim((string)($body['code'] ?? '')));
        $name = trim((string)($body['name'] ?? ''));
        $description = trim((string)($body['description'] ?? ''));
        $isActive = isset($body['is_active']) ? (int)$body['is_active'] : 1;
        $logoUrl = array_key_exists('logo_url', $body) ? (trim((string)$body['logo_url']) ?: null) : null;

        if ($code === '' || $name === '') {
            Response::validationError(['name' => 'El código y nombre del programa son obligatorios.']);
            return;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("UPDATE academic_programs SET code = ?, name = ?, description = ?, logo_url = ?, is_active = ? WHERE id = ?");
        $stmt->execute([$code, $name, $description, $logoUrl, $isActive, $id]);

        // Synchronize logo with communities associated with this academic program
        if ($logoUrl) {
            $stmtComm = $pdo->prepare("UPDATE communities SET logo_image = ? WHERE academic_program_id = ?");
            $stmtComm->execute([$logoUrl, $id]);
        }

        $user = $request->user();
        if ($user) {
            AuditService::log((int)$user['id'], 'academic_programs.update', 'academic_programs', (string)$id, null, [
                'code' => $code,
                'name' => $name,
                'logo_url' => $logoUrl,
                'is_active' => $isActive
            ]);
        }

        Response::success(['id' => $id, 'code' => $code, 'name' => $name, 'logo_url' => $logoUrl], 'Programa de estudios actualizado correctamente.');
    }

    public function uploadProgramLogo(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'communities.manage') && !AuthService::hasPermission($user, 'settings.manage')) {
            Response::forbidden('Se requieren permisos de Super Administrador.');
            return;
        }

        $file = $request->file('logo') ?? $request->file('file') ?? $_FILES['logo'] ?? $_FILES['file'] ?? null;
        if (!$file || empty($file['tmp_name'])) {
            Response::validationError(['logo' => 'No se seleccionó ningún archivo de imagen para el logo.']);
            return;
        }

        if ($file['error'] !== UPLOAD_ERR_OK) {
            Response::badRequest('Error durante la carga del archivo de imagen.');
            return;
        }

        // Validate MIME type
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']);
        $allowedMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp'];

        if (!in_array($mime, $allowedMimes, true)) {
            Response::validationError(['logo' => 'Formato no permitido. Solo se aceptan imágenes PNG, JPG, WEBP o SVG.']);
            return;
        }

        // Max 5 MB
        if ($file['size'] > 5 * 1024 * 1024) {
            Response::validationError(['logo' => 'El tamaño máximo permitido para el logotipo es de 5 MB.']);
            return;
        }

        $ext = match ($mime) {
            'image/png' => 'png',
            'image/jpeg', 'image/jpg' => 'jpg',
            'image/svg+xml' => 'svg',
            'image/webp' => 'webp',
            default => 'png'
        };

        $programId = (int)($request->routeParam('id') ?? $request->query('program_id') ?? ($request->body()['program_id'] ?? 0));
        $code = strtolower(preg_replace('/[^a-zA-Z0-9]+/', '', (string)($request->body()['code'] ?? '')));
        $prefix = $code !== '' ? 'program-' . $code . '-' : 'program-logo-';
        $filename = $prefix . time() . '.' . $ext;

        $targetDir = __DIR__ . '/../../public/assets/img';
        if (!is_dir($targetDir)) {
            mkdir($targetDir, 0775, true);
        }

        $targetPath = $targetDir . '/' . $filename;
        if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
            Response::serverError('No fue posible guardar el archivo en el servidor.');
            return;
        }

        $logoUrl = '/repositorio/public/assets/img/' . $filename;

        // If programId is provided, persist immediately to academic_programs and sync communities
        $pdo = Database::getConnection();
        if ($programId > 0) {
            $stmt = $pdo->prepare("UPDATE academic_programs SET logo_url = ?, updated_at = NOW() WHERE id = ?");
            $stmt->execute([$logoUrl, $programId]);

            // Sync with associated communities
            $stmtComm = $pdo->prepare("UPDATE communities SET logo_image = ? WHERE academic_program_id = ?");
            $stmtComm->execute([$logoUrl, $programId]);

            AuditService::log((int)$user['id'], 'academic_programs.logo_upload', 'academic_programs', (string)$programId, null, ['logo_url' => $logoUrl]);
        }

        Response::success([
            'logo_url' => $logoUrl,
            'filename' => $filename,
            'program_id' => $programId ?: null
        ], 'Logotipo de programa de estudios subido exitosamente.');
    }

    public function storeCommunity(Request $request): void
    {
        $body = $request->body();
        $name = trim((string)($body['name'] ?? ''));
        $programId = !empty($body['academic_program_id']) ? (int)$body['academic_program_id'] : null;
        $description = trim((string)($body['description'] ?? ''));

        if ($name === '') {
            Response::validationError(['name' => 'El nombre de la comunidad es obligatorio.']);
            return;
        }

        $slug = 'comunidad-' . strtolower(preg_replace('/[^a-zA-Z0-9]+/', '-', $name));
        $slug = trim($slug, '-');

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("INSERT INTO communities (academic_program_id, name, slug, description, is_active) VALUES (?, ?, ?, ?, 1)");
        $stmt->execute([$programId, $name, $slug, $description]);

        Response::created(['id' => (int)$pdo->lastInsertId(), 'name' => $name, 'slug' => $slug], 'Comunidad académica creada exitosamente.');
    }

    public function storeCollection(Request $request): void
    {
        $body = $request->body();
        $communityId = (int)($body['community_id'] ?? 0);
        $name = trim((string)($body['name'] ?? ''));
        $description = trim((string)($body['description'] ?? ''));

        if ($communityId <= 0 || $name === '') {
            Response::validationError(['name' => 'La comunidad y el nombre de la colección son obligatorios.']);
            return;
        }

        $slug = strtolower(preg_replace('/[^a-zA-Z0-9]+/', '-', $name));
        $slug = trim($slug, '-');

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("INSERT INTO collections (community_id, name, slug, description, is_active) VALUES (?, ?, ?, ?, 1)");
        $stmt->execute([$communityId, $name, $slug, $description]);

        Response::created(['id' => (int)$pdo->lastInsertId(), 'name' => $name, 'slug' => $slug], 'Colección creada exitosamente.');
    }
}
