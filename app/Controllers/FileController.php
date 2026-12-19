<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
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

        try {
            $saved = StorageService::storeUploadedFile(
                $file,
                $projectId,
                $category,
                (int)$user['id'],
                $accessLevel
            );

            Response::created($saved, 'Archivo subido y verificado exitosamente');
        } catch (\Throwable $e) {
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
