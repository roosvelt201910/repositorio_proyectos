<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Services\AuthService;
use App\Services\Database;
use App\Services\AuditService;
use PDO;

class SettingController
{
    public function publicSettings(Request $request): void
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT setting_key, setting_value, setting_group FROM system_settings WHERE is_public = 1");
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $settings = [];
        foreach ($rows as $r) {
            $settings[$r['setting_key']] = $r['setting_value'];
        }

        Response::success($settings);
    }

    public function index(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'settings.manage')) {
            Response::forbidden('Se requieren permisos de Super Administrador.');
            return;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT * FROM system_settings ORDER BY setting_group ASC, setting_key ASC");
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        Response::success($rows);
    }

    public function update(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'settings.manage')) {
            Response::forbidden('Se requieren permisos de Super Administrador.');
            return;
        }

        $settings = (array)$request->input('settings', []);
        if (empty($settings)) {
            Response::validationError(['settings' => 'No se proporcionaron configuraciones para actualizar.']);
            return;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("INSERT INTO system_settings (setting_key, setting_value, is_public, setting_group)
            VALUES (?, ?, 1, 'general')
            ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()");

        foreach ($settings as $key => $val) {
            $stmt->execute([(string)$key, (string)$val]);
        }

        AuditService::log((int)$user['id'], 'settings.update', 'system_settings', null, null, ['updated_keys' => array_keys($settings)]);

        Response::success(null, 'Configuraciones institucionales actualizadas exitosamente');
    }

    public function uploadLogo(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'settings.manage')) {
            Response::forbidden('Se requieren permisos de Super Administrador.');
            return;
        }

        $file = $request->file('logo') ?? $_FILES['logo'] ?? null;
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

        $filename = 'logo-ies-alto-huallaga-' . time() . '.' . $ext;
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

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("UPDATE system_settings SET setting_value = ?, updated_at = NOW() WHERE setting_key = 'logo_url'");
        $stmt->execute([$logoUrl]);

        AuditService::log((int)$user['id'], 'settings.logo_upload', 'system_settings', 'logo_url', null, ['logo_url' => $logoUrl]);

        Response::success([
            'logo_url' => $logoUrl,
            'filename' => $filename
        ], 'Logotipo institucional actualizado exitosamente.');
    }

    public function uploadDocument(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'settings.manage')) {
            Response::forbidden('Se requieren permisos de Super Administrador.');
            return;
        }

        $type = (string)$request->input('type', 'policy');
        $validTypes = ['policy', 'manual', 'procedure'];
        if (!in_array($type, $validTypes, true)) {
            Response::validationError(['type' => 'Tipo de documento no válido.']);
            return;
        }

        $file = $request->file('document') ?? $_FILES['document'] ?? null;
        if (!$file || empty($file['tmp_name'])) {
            Response::validationError(['document' => 'No se seleccionó ningún archivo para subir.']);
            return;
        }

        if ($file['error'] !== UPLOAD_ERR_OK) {
            Response::badRequest('Error durante la carga del archivo.');
            return;
        }

        // Validate MIME type
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']);
        $allowedMimes = ['application/pdf', 'application/x-pdf'];

        if (!in_array($mime, $allowedMimes, true)) {
            Response::validationError(['document' => 'Solo se admiten documentos en formato PDF.']);
            return;
        }

        // Max 25 MB
        if ($file['size'] > 25 * 1024 * 1024) {
            Response::validationError(['document' => 'El tamaño máximo permitido es de 25 MB.']);
            return;
        }

        $filename = "{$type}-repositorio-iesah-" . time() . ".pdf";
        $targetDir = __DIR__ . '/../../public/assets/docs';
        if (!is_dir($targetDir)) {
            mkdir($targetDir, 0775, true);
        }

        $targetPath = $targetDir . '/' . $filename;
        if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
            Response::serverError('No fue posible guardar el archivo en el servidor.');
            return;
        }

        $docUrl = '/repositorio/public/assets/docs/' . $filename;
        $settingKey = "{$type}_url";

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("UPDATE system_settings SET setting_value = ?, updated_at = NOW() WHERE setting_key = ?");
        $stmt->execute([$docUrl, $settingKey]);

        AuditService::log((int)$user['id'], "settings.{$type}_upload", 'system_settings', $settingKey, null, ['url' => $docUrl]);

        Response::success([
            'type' => $type,
            'url' => $docUrl,
            'filename' => $filename
        ], 'Documento normativo institucional subido y vinculado exitosamente.');
    }

    public function uploadHeroImage(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'settings.manage')) {
            Response::forbidden('Se requieren permisos de Super Administrador.');
            return;
        }

        $file = $request->file('image') ?? $_FILES['image'] ?? null;
        if (!$file || empty($file['tmp_name'])) {
            Response::validationError(['image' => 'No se seleccionó ningún archivo de imagen para el hero.']);
            return;
        }

        if ($file['error'] !== UPLOAD_ERR_OK) {
            Response::badRequest('Error durante la carga de la imagen.');
            return;
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']);
        $allowedMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

        if (!in_array($mime, $allowedMimes, true)) {
            Response::validationError(['image' => 'Formato no permitido. Solo se aceptan imágenes JPG, PNG o WEBP.']);
            return;
        }

        // Max 10 MB
        if ($file['size'] > 10 * 1024 * 1024) {
            Response::validationError(['image' => 'El tamaño máximo permitido para la imagen de fondo es de 10 MB.']);
            return;
        }

        $ext = match ($mime) {
            'image/png' => 'png',
            'image/jpeg', 'image/jpg' => 'jpg',
            'image/webp' => 'webp',
            default => 'jpg'
        };

        $filename = 'hero-bg-ies-alto-huallaga-' . time() . '.' . $ext;
        $targetDir = __DIR__ . '/../../public/assets/img';
        if (!is_dir($targetDir)) {
            mkdir($targetDir, 0775, true);
        }

        $targetPath = $targetDir . '/' . $filename;
        if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
            Response::serverError('No fue posible guardar el archivo en el servidor.');
            return;
        }

        $imageUrl = '/repositorio/public/assets/img/' . $filename;

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("INSERT INTO system_settings (setting_key, setting_value, is_public, setting_group) 
            VALUES (?, ?, 1, 'hero') 
            ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()");
        $stmt->execute(['hero_bg_image_url', $imageUrl]);
        $stmt->execute(['hero_bg_type', 'image']);

        AuditService::log((int)$user['id'], 'settings.hero_image_upload', 'system_settings', 'hero_bg_image_url', null, ['url' => $imageUrl]);

        Response::success([
            'image_url' => $imageUrl,
            'hero_bg_image_url' => $imageUrl,
            'hero_bg_type' => 'image',
            'filename' => $filename
        ], 'Imagen de fondo del banner hero actualizada exitosamente.');
    }
}
