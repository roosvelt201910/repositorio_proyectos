<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Services\AuthService;
use App\Services\Database;
use App\Services\StorageService;

class FileController
{
    public function upload(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $file = $request->file('file');
        if (!$file) {
            Response::validationError(['file' => 'No se ha proporcionado ningún archivo para cargar.']);
            return;
        }

        $projectId = (int)$request->input('project_id', 0);
        $category = (string)$request->input('file_category', 'final_report');
        $accessLevel = (string)$request->input('access_level', 'public');

        if (!$projectId) {
            Response::validationError(['project_id' => 'El ID del proyecto es obligatorio.']);
            return;
        }

        Database::beginTransaction();
        try {
            $project = Database::queryOne('SELECT created_by, status FROM projects WHERE id = ? FOR UPDATE', [$projectId]);
            $staff = AuthService::hasPermission($user, 'projects.edit_any');
            if (!$project || (!$staff && $project['created_by'] != $user['id'])) {
                Database::rollBack();
                Response::forbidden('Solo el responsable del expediente puede modificar sus documentos.');
            }
            if ($category === 'final_report' && !in_array($project['status'], ['draft', 'observed'], true)) {
                throw new \InvalidArgumentException('El informe enviado a revisión no puede reemplazarse sin una subsanación.');
            }
            $saved = StorageService::storeUploadedFile(
                $file,
                $projectId,
                $category,
                (int)$user['id'],
                $accessLevel
            );

            Database::commit();
            Response::created($saved, 'Archivo subido y verificado exitosamente');
        } catch (\Throwable $e) {
            Database::rollBack();
            Response::error($e->getMessage(), 400);
        }
    }

    public function download(Request $request): void
    {
        $id = (int)$request->routeParam('id');
        $user = $request->user();
        StorageService::streamFile($id, $user, true);
    }

    public function view(Request $request): void
    {
        $id = (int)$request->routeParam('id');
        $user = $request->user();
        StorageService::streamFile($id, $user, false);
    }
}
