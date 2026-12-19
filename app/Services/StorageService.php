<?php

declare(strict_types=1);

namespace App\Services;

use App\Services\Database;
use App\Services\AuditService;
use finfo;
use InvalidArgumentException;
use PDO;
use RuntimeException;

class StorageService
{
    private static array $allowedMimes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/zip',
        'application/x-zip-compressed',
        'application/x-rar-compressed',
        'image/png',
        'image/jpeg',
    ];

    private static array $dangerousExtensions = [
        'php', 'phtml', 'php3', 'php4', 'php5', 'php7', 'phar', 'exe', 'sh', 'bash', 'bat', 'cmd', 'js', 'py', 'pl', 'cgi'
    ];

    public static function storeUploadedFile(
        array $fileData,
        int $projectId,
        string $category,
        int $userId,
        string $accessLevel = 'public'
    ): array {
        if (!isset($fileData['tmp_name']) || !is_uploaded_file($fileData['tmp_name'])) {
            throw new InvalidArgumentException("Archivo inválido o no cargado por HTTP POST.");
        }

        $originalName = basename($fileData['name']);
        $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

        if (in_array($ext, self::$dangerousExtensions, true)) {
            throw new InvalidArgumentException("Tipo de archivo potencialmente peligroso no permitido.");
        }

        // Validate real MIME type via finfo
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($fileData['tmp_name']);

        if (!in_array($mime, self::$allowedMimes, true)) {
            throw new InvalidArgumentException("Tipo MIME no permitido: '$mime'. Solo se permiten PDF, Office, ZIP, RAR e imágenes.");
        }

        $size = filesize($fileData['tmp_name']);
        $maxSizeMb = (int)ConfigService::get('institution.max_file_size_mb', 50);
        if ($size > ($maxSizeMb * 1024 * 1024)) {
            throw new InvalidArgumentException("El archivo excede el tamaño máximo permitido de {$maxSizeMb} MB.");
        }

        // Generate SHA-256 hash
        $hash = hash_file('sha256', $fileData['tmp_name']);

        // Generate UUID & Stored filename
        $uuid = sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );

        $storedFilename = "doc_{$projectId}_{$uuid}.{$ext}";
        $storageDir = base_path('storage/private/documents');
        if (!is_dir($storageDir)) {
            mkdir($storageDir, 0775, true);
        }

        $destPath = $storageDir . '/' . $storedFilename;
        $relPath = 'storage/private/documents/' . $storedFilename;

        if (!move_uploaded_file($fileData['tmp_name'], $destPath)) {
            throw new RuntimeException("Error al mover el archivo al almacenamiento privado seguro.");
        }

        $pdo = Database::getConnection();

        // Check if updating an existing file version of same category
        $stmtExist = $pdo->prepare("SELECT id, current_version FROM project_files WHERE project_id = ? AND file_category = ? LIMIT 1");
        $stmtExist->execute([$projectId, $category]);
        $existing = $stmtExist->fetch(PDO::FETCH_ASSOC);

        Database::beginTransaction();
        try {
            if ($existing) {
                $fileId = (int)$existing['id'];
                $newVersion = ((int)$existing['current_version']) + 1;

                // Update main record
                $upd = $pdo->prepare("UPDATE project_files SET
                    original_name = ?, stored_filename = ?, file_path = ?, file_size = ?,
                    mime_type = ?, file_hash = ?, access_level = ?, current_version = ?, updated_at = NOW()
                    WHERE id = ?");
                $upd->execute([
                    $originalName, $storedFilename, $relPath, $size,
                    $mime, $hash, $accessLevel, $newVersion, $fileId
                ]);

                // Insert into file_versions
                $insV = $pdo->prepare("INSERT INTO file_versions (
                    file_id, version_number, stored_filename, file_path, file_size, mime_type, file_hash, uploaded_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
                $insV->execute([
                    $fileId, $newVersion, $storedFilename, $relPath, $size, $mime, $hash, $userId
                ]);
            } else {
                $ins = $pdo->prepare("INSERT INTO project_files (
                    uuid, project_id, file_category, original_name, stored_filename, file_path,
                    file_size, mime_type, file_hash, access_level, current_version, is_published, created_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)");
                $ins->execute([
                    $uuid, $projectId, $category, $originalName, $storedFilename, $relPath,
                    $size, $mime, $hash, $accessLevel, $userId
                ]);
                $fileId = (int)$pdo->lastInsertId();

                // First version record
                $insV = $pdo->prepare("INSERT INTO file_versions (
                    file_id, version_number, stored_filename, file_path, file_size, mime_type, file_hash, uploaded_by
                ) VALUES (?, 1, ?, ?, ?, ?, ?, ?)");
                $insV->execute([
                    $fileId, $storedFilename, $relPath, $size, $mime, $hash, $userId
                ]);
            }

            AuditService::log($userId, 'file.upload', 'project_files', (string)$fileId, null, [
                'original_name' => $originalName,
                'category' => $category,
                'size' => $size,
                'mime' => $mime
            ]);

            Database::commit();

            // Automatically extract cover page thumbnail for PDFs
            if ($mime === 'application/pdf') {
                try {
                    CoverService::extractCover($projectId, true);
                } catch (\Throwable $coverErr) {
                    // Non-fatal if cover extraction fails
                }
            }

            return [
                'id' => $fileId,
                'uuid' => $uuid,
                'original_name' => $originalName,
                'stored_filename' => $storedFilename,
                'file_size' => $size,
                'mime_type' => $mime,
                'file_hash' => $hash,
                'access_level' => $accessLevel,
                'version' => $existing ? ($existing['current_version'] + 1) : 1
            ];
        } catch (\Throwable $e) {
            Database::rollBack();
            @unlink($destPath);
            throw $e;
        }
    }

    public static function streamFile(int $fileId, ?array $currentUser, bool $download = false): void
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT pf.*, p.status as project_status, p.code as project_code, p.access_level as project_access, p.embargo_lift_date
            FROM project_files pf
            JOIN projects p ON p.id = pf.project_id
            WHERE pf.id = ?
        ");
        $stmt->execute([$fileId]);
        $file = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$file) {
            http_response_code(404);
            echo "Archivo no encontrado.";
            exit;
        }

        // Access control check
        $canAccess = false;
        $isProjectPublic = ($file['project_access'] === 'public');
        if ($file['project_access'] === 'embargoed' && !empty($file['embargo_lift_date'])) {
            if (strtotime($file['embargo_lift_date']) <= time()) {
                $isProjectPublic = true;
            }
        }
        $isFilePublic = ($file['access_level'] === 'public');
        $isPublished = ($file['project_status'] === 'published');

        if ($isProjectPublic && $isFilePublic && $isPublished) {
            $canAccess = true;
        } elseif ($currentUser !== null) {
            $roles = $currentUser['roles'] ?? [];
            if (in_array('super_admin', $roles) || in_array('admin', $roles) || in_array('coordinator', $roles)) {
                $canAccess = true;
            } elseif (in_array('advisor', $roles) || in_array('evaluator', $roles)) {
                $canAccess = true;
            } elseif ($file['created_by'] == $currentUser['id']) {
                $canAccess = true;
            }
        }

        if (!$canAccess) {
            http_response_code(403);
            header('Content-Type: text/plain; charset=UTF-8');
            echo "Acceso restringido: no cuenta con autorización para visualizar o descargar este documento institucional.";
            exit;
        }

        $fullPath = base_path($file['file_path']);
        if (!file_exists($fullPath)) {
            http_response_code(404);
            echo "El archivo físico no se encuentra en el almacenamiento.";
            exit;
        }

        // Register download/view metric (avoid bot counting)
        $clientIp = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
        $ipHash = hash('sha256', $clientIp);
        $today = date('Y-m-d');

        try {
            $metricStmt = $pdo->prepare("INSERT IGNORE INTO file_downloads (file_id, project_id, ip_hash, user_agent, download_date) VALUES (?, ?, ?, ?, ?)");
            $metricStmt->execute([$fileId, $file['project_id'], $ipHash, substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255), $today]);

            $updDownloads = $pdo->prepare("UPDATE projects SET downloads_count = downloads_count + 1 WHERE id = ?");
            $updDownloads->execute([$file['project_id']]);
        } catch (\Throwable) {
            // Ignore metric recording errors
        }

        $size = filesize($fullPath);
        $mime = $file['mime_type'];
        $disposition = $download ? 'attachment' : 'inline';
        $encodedName = rawurlencode($file['original_name']);

        header("Content-Type: $mime");
        header("Content-Disposition: $disposition; filename=\"{$file['original_name']}\"; filename*=UTF-8''{$encodedName}");
        header("Content-Length: $size");
        header("Accept-Ranges: bytes");
        header("Cache-Control: private, max-age=3600");

        readfile($fullPath);
        exit;
    }
}
