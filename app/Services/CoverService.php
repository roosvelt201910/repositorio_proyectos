<?php

declare(strict_types=1);

namespace App\Services;

use PDO;

class CoverService
{
    /**
     * Get the absolute path to the extracted cover image, extracting it if not yet generated.
     */
    public static function getCoverPath(int $projectId): ?string
    {
        return self::extractCover($projectId, false);
    }

    /**
     * Check if a cover image exists or if the project has an extractable PDF.
     */
    public static function hasCover(int $projectId): bool
    {
        $coverDir = base_path('storage/public/covers');
        $targetPath = $coverDir . "/cover_project_{$projectId}.png";

        if (file_exists($targetPath) && filesize($targetPath) > 500) {
            return true;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT COUNT(*) FROM project_files 
            WHERE project_id = ? AND mime_type = 'application/pdf'
        ");
        $stmt->execute([$projectId]);
        return (int)$stmt->fetchColumn() > 0;
    }

    /**
     * Extract the first page of the project's PDF as a high-resolution cover image.
     */
    public static function extractCover(int $projectId, bool $force = false): ?string
    {
        $coverDir = base_path('storage/public/covers');
        if (!is_dir($coverDir)) {
            @mkdir($coverDir, 0775, true);
        }

        $targetPath = $coverDir . "/cover_project_{$projectId}.png";

        // Return cached cover if available
        if (!$force && file_exists($targetPath) && filesize($targetPath) > 500) {
            return $targetPath;
        }

        // Query the main PDF file for this project
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT id, file_path, stored_filename, original_name
            FROM project_files
            WHERE project_id = ? AND mime_type = 'application/pdf'
            ORDER BY (file_category = 'final_report') DESC, current_version DESC, id ASC
            LIMIT 1
        ");
        $stmt->execute([$projectId]);
        $file = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$file) {
            return null;
        }

        $absPdfPath = base_path($file['file_path']);
        if (!file_exists($absPdfPath) || filesize($absPdfPath) < 100) {
            return null;
        }

        // 1. Try macOS QuickLook native extractor
        if (file_exists('/usr/bin/qlmanage')) {
            $tmpDir = sys_get_temp_dir() . '/cover_extract_' . uniqid('', true);
            @mkdir($tmpDir, 0775, true);

            $cmd = '/usr/bin/qlmanage -t -s 1200 -o ' . escapeshellarg($tmpDir) . ' ' . escapeshellarg($absPdfPath) . ' 2>&1';
            @exec($cmd);

            $generated = glob($tmpDir . '/*.png');
            if (!empty($generated) && filesize($generated[0]) > 500) {
                copy($generated[0], $targetPath);
                array_map('unlink', glob($tmpDir . '/*'));
                @rmdir($tmpDir);
                return $targetPath;
            }

            array_map('unlink', glob($tmpDir . '/*'));
            @rmdir($tmpDir);
        }

        // 2. Try pdftoppm (Linux/Standard)
        $outputBase = $coverDir . "/tmp_cover_{$projectId}";
        $cmdPdftoppm = "pdftoppm -png -f 1 -l 1 -r 150 " . escapeshellarg($absPdfPath) . " " . escapeshellarg($outputBase) . " 2>&1";
        @exec($cmdPdftoppm);

        $pdftoppmFiles = glob($outputBase . "-*.png");
        if (!empty($pdftoppmFiles) && filesize($pdftoppmFiles[0]) > 500) {
            rename($pdftoppmFiles[0], $targetPath);
            return $targetPath;
        }

        // 3. Try Ghostscript
        $cmdGs = "gs -sDEVICE=png16m -dFirstPage=1 -dLastPage=1 -r150 -o " . escapeshellarg($targetPath) . " " . escapeshellarg($absPdfPath) . " 2>&1";
        @exec($cmdGs);
        if (file_exists($targetPath) && filesize($targetPath) > 500) {
            return $targetPath;
        }

        // 4. Try ImageMagick convert
        $cmdConvert = "convert -density 150 " . escapeshellarg($absPdfPath . '[0]') . " " . escapeshellarg($targetPath) . " 2>&1";
        @exec($cmdConvert);
        if (file_exists($targetPath) && filesize($targetPath) > 500) {
            return $targetPath;
        }

        return null;
    }
}
