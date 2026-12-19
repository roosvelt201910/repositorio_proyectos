<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Services\Database;
use PDO;

class ReportRepository
{
    public static function getAdminKpis(): array
    {
        $pdo = Database::getConnection();

        $stats = $pdo->query("
            SELECT
                COUNT(*) as total_projects,
                SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published_projects,
                SUM(CASE WHEN status IN ('submitted', 'under_review') THEN 1 ELSE 0 END) as pending_review,
                SUM(CASE WHEN status = 'observed' THEN 1 ELSE 0 END) as observed_projects,
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_projects,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected_projects,
                SUM(CASE WHEN status = 'under_evaluation' THEN 1 ELSE 0 END) as under_evaluation_projects,
                SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft_projects,
                SUM(views_count) as total_views,
                SUM(downloads_count) as total_downloads
            FROM projects
        ")->fetch(PDO::FETCH_ASSOC);

        $totalAuthors = $pdo->query("SELECT COUNT(DISTINCT dni) FROM project_authors WHERE dni IS NOT NULL")->fetchColumn();
        $totalAdvisors = $pdo->query("SELECT COUNT(DISTINCT dni) FROM project_advisors WHERE dni IS NOT NULL")->fetchColumn();
        $totalFiles = $pdo->query("SELECT COUNT(*) FROM project_files")->fetchColumn();

        // Projects by Program
        $byProgram = $pdo->query("
            SELECT prog.name as program_name, prog.code as program_code, COUNT(p.id) as count
            FROM academic_programs prog
            LEFT JOIN projects p ON p.academic_program_id = prog.id
            GROUP BY prog.id
            ORDER BY count DESC
        ")->fetchAll(PDO::FETCH_ASSOC);

        // Projects by Type
        $byType = $pdo->query("
            SELECT pt.name as type_name, COUNT(p.id) as count
            FROM project_types pt
            LEFT JOIN projects p ON p.project_type_id = pt.id
            GROUP BY pt.id
            ORDER BY count DESC
        ")->fetchAll(PDO::FETCH_ASSOC);

        // Projects by Month (last 12 months)
        $byMonth = $pdo->query("
            SELECT DATE_FORMAT(created_at, '%Y-%m') as month, COUNT(*) as count
            FROM projects
            GROUP BY month
            ORDER BY month ASC
            LIMIT 12
        ")->fetchAll(PDO::FETCH_ASSOC);

        // Top Downloaded Projects
        $topDownloaded = $pdo->query("
            SELECT p.id, p.code, p.title, p.downloads_count, p.views_count, prog.name as program_name
            FROM projects p
            JOIN academic_programs prog ON prog.id = p.academic_program_id
            WHERE p.status = 'published'
            ORDER BY p.downloads_count DESC
            LIMIT 5
        ")->fetchAll(PDO::FETCH_ASSOC);

        return [
            'total_projects' => (int)($stats['total_projects'] ?? 0),
            'published_projects' => (int)($stats['published_projects'] ?? 0),
            'pending_review' => (int)($stats['pending_review'] ?? 0),
            'observed_projects' => (int)($stats['observed_projects'] ?? 0),
            'approved_projects' => (int)($stats['approved_projects'] ?? 0),
            'rejected_projects' => (int)($stats['rejected_projects'] ?? 0),
            'under_evaluation_projects' => (int)($stats['under_evaluation_projects'] ?? 0),
            'draft_projects' => (int)($stats['draft_projects'] ?? 0),
            'total_views' => (int)($stats['total_views'] ?? 0),
            'total_downloads' => (int)($stats['total_downloads'] ?? 0),
            'total_authors' => (int)$totalAuthors,
            'total_advisors' => (int)$totalAdvisors,
            'total_files' => (int)$totalFiles,
            'by_program' => $byProgram,
            'by_type' => $byType,
            'by_month' => $byMonth,
            'top_downloaded' => $topDownloaded,
        ];
    }

    public static function getStudentKpis(int $userId): array
    {
        $pdo = Database::getConnection();

        $stats = $pdo->prepare("
            SELECT
                COUNT(*) as total_projects,
                SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft_count,
                SUM(CASE WHEN status = 'observed' THEN 1 ELSE 0 END) as observed_count,
                SUM(CASE WHEN status = 'under_evaluation' THEN 1 ELSE 0 END) as under_evaluation_count,
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
                SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published_count
            FROM projects p
            WHERE p.created_by = ? OR EXISTS (SELECT 1 FROM project_authors pa WHERE pa.project_id = p.id AND pa.user_id = ?)
        ");
        $stats->execute([$userId, $userId]);
        $kpis = $stats->fetch(PDO::FETCH_ASSOC);

        // Pending observations for this user
        $obsStmt = $pdo->prepare("
            SELECT po.*, p.title as project_title, p.code as project_code
            FROM project_observations po
            JOIN projects p ON p.id = po.project_id
            WHERE po.status = 'pending' AND (p.created_by = ? OR EXISTS (SELECT 1 FROM project_authors pa WHERE pa.project_id = p.id AND pa.user_id = ?))
            ORDER BY po.created_at DESC
        ");
        $obsStmt->execute([$userId, $userId]);
        $pendingObservations = $obsStmt->fetchAll(PDO::FETCH_ASSOC);

        return [
            'kpis' => $kpis,
            'pending_observations' => $pendingObservations,
        ];
    }

    public static function getEvaluatorKpis(int $evaluatorId): array
    {
        $pdo = Database::getConnection();

        $stats = $pdo->prepare("
            SELECT
                COUNT(*) as total_assigned,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_evaluations,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_evaluations
            FROM evaluation_assignments
            WHERE evaluator_id = ?
        ");
        $stats->execute([$evaluatorId]);
        $kpis = $stats->fetch(PDO::FETCH_ASSOC);

        // Assigned projects list
        $pStmt = $pdo->prepare("
            SELECT
                ea.id as assignment_id, ea.status as assignment_status, ea.due_date, ea.jury_role, ea.notes,
                p.id as project_id, p.code, p.title, p.status as project_status, p.execution_year,
                prog.name as program_name, pt.name as project_type_name
            FROM evaluation_assignments ea
            JOIN projects p ON p.id = ea.project_id
            JOIN academic_programs prog ON prog.id = p.academic_program_id
            JOIN project_types pt ON pt.id = p.project_type_id
            WHERE ea.evaluator_id = ?
            ORDER BY ea.created_at DESC
        ");
        $pStmt->execute([$evaluatorId]);
        $assignments = $pStmt->fetchAll(PDO::FETCH_ASSOC);

        return [
            'kpis' => $kpis,
            'assignments' => $assignments
        ];
    }

    public static function exportProjectsToCsv(array $filters = []): void
    {
        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="reporte_proyectos_ies_alto_huallaga_' . date('Ymd_His') . '.csv"');

        $output = fopen('php://output', 'w');
        // UTF-8 BOM for Microsoft Excel
        fputs($output, "\xEF\xBB\xBF");

        // Headers
        fputcsv($output, [
            'Código',
            'Título del Proyecto',
            'Programa de Estudios',
            'Comunidad',
            'Colección',
            'Tipo de Proyecto',
            'Finalidad académica',
            'Ámbito de mejora',
            'Año',
            'Estado',
            'Autores',
            'Asesores',
            'Jurados designados',
            'Dictámenes completos',
            'Visualizaciones',
            'Descargas',
            'URI Permanente',
            'Fecha de Publicación'
        ], ',', '"', '');

        foreach (self::projectsForExport($filters) as $item) {
            $authors = implode('; ', array_map(fn($a) => $a['full_name'], $item['authors'] ?? []));
            $advisors = implode('; ', array_map(fn($adv) => $adv['full_name'], $item['advisors'] ?? []));

            fputcsv($output, [
                $item['code'],
                $item['title'],
                $item['program_name'],
                $item['community_name'],
                $item['collection_name'],
                $item['project_type_name'],
                $item['purpose_label'] ?? 'Sin clasificación',
                $item['innovation_area_label'] ?? '',
                $item['execution_year'],
                $item['status'],
                $authors,
                $advisors,
                $item['evaluators_count'],
                $item['evaluations_count'],
                $item['views_count'],
                $item['downloads_count'],
                $item['persistent_uri'],
                $item['publication_date'] ?? 'N/A'
            ], ',', '"', '');
        }

        fclose($output);
        exit;
    }

    private static function projectsForExport(array $filters): \Generator
    {
        $page = 1;
        do {
            $batch = ProjectRepository::search($filters, $page, 100, 'recent', false);
            yield from $batch['items'];
        } while (++$page <= $batch['last_page']);
    }
}
