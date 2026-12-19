<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Repositories\ReportRepository;
use App\Services\Database;
use PDO;

class DashboardController
{
    public function adminStats(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $data = ReportRepository::getAdminKpis();
        Response::success($data);
    }

    public function studentStats(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $data = ReportRepository::getStudentKpis((int)$user['id']);
        Response::success($data);
    }

    public function evaluatorStats(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $data = ReportRepository::getEvaluatorKpis((int)$user['id']);
        Response::success($data);
    }

    public function publicStats(Request $request): void
    {
        $pdo = Database::getConnection();

        $stats = $pdo->query("
            SELECT
                (SELECT COUNT(*) FROM projects WHERE status = 'published') as total_projects,
                (SELECT COUNT(DISTINCT dni) FROM project_authors pa JOIN projects p ON p.id = pa.project_id WHERE p.status = 'published') as total_authors,
                (SELECT COUNT(*) FROM academic_programs WHERE is_active = 1) as total_programs,
                (SELECT COUNT(*) FROM communities WHERE is_active = 1) as total_communities,
                (SELECT COUNT(*) FROM collections WHERE is_active = 1) as total_collections,
                (SELECT COUNT(*) FROM project_files pf JOIN projects p ON p.id = pf.project_id WHERE p.status = 'published') as total_documents,
                (SELECT COALESCE(SUM(views_count), 0) FROM projects WHERE status = 'published') as total_views,
                (SELECT COALESCE(SUM(downloads_count), 0) FROM projects WHERE status = 'published') as total_downloads
        ")->fetch(PDO::FETCH_ASSOC);

        // Projects by Program
        $byProgram = $pdo->query("
            SELECT prog.name as program_name, prog.code as program_code, COUNT(p.id) as count
            FROM academic_programs prog
            LEFT JOIN projects p ON p.academic_program_id = prog.id AND p.status = 'published'
            WHERE prog.is_active = 1
            GROUP BY prog.id
            ORDER BY count DESC
        ")->fetchAll(PDO::FETCH_ASSOC);

        // Projects by Year
        $byYear = $pdo->query("
            SELECT execution_year as year, COUNT(*) as count
            FROM projects
            WHERE status = 'published'
            GROUP BY execution_year
            ORDER BY execution_year DESC
        ")->fetchAll(PDO::FETCH_ASSOC);

        // Top keywords
        $topKeywords = $pdo->query("
            SELECT pk.keyword, COUNT(*) as count
            FROM project_keywords pk
            JOIN projects p ON p.id = pk.project_id
            WHERE p.status = 'published'
            GROUP BY pk.keyword
            ORDER BY count DESC
            LIMIT 10
        ")->fetchAll(PDO::FETCH_ASSOC);

        Response::success([
            'counters' => [
                'total_projects' => (int)($stats['total_projects'] ?? 0),
                'total_authors' => (int)($stats['total_authors'] ?? 0),
                'total_programs' => (int)($stats['total_programs'] ?? 0),
                'total_communities' => (int)($stats['total_communities'] ?? 0),
                'total_collections' => (int)($stats['total_collections'] ?? 0),
                'total_documents' => (int)($stats['total_documents'] ?? 0),
                'total_views' => (int)($stats['total_views'] ?? 0),
                'total_downloads' => (int)($stats['total_downloads'] ?? 0),
            ],
            'by_program' => $byProgram,
            'by_year' => $byYear,
            'top_keywords' => $topKeywords,
        ]);
    }
}
