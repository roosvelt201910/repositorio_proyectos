<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Repositories\ReportRepository;
use App\Services\AuthService;

class ReportController
{
    public function exportProjects(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'reports.export')) {
            Response::forbidden('Se requieren permisos para exportar reportes.');
            return;
        }

        $filters = [
            'q' => $request->query('q'),
            'program_id' => $request->query('program_id'),
            'status' => $request->query('status'),
            'year_from' => $request->query('year_from'),
            'year_to' => $request->query('year_to')
        ];

        ReportRepository::exportProjectsToCsv($filters);
    }
}
