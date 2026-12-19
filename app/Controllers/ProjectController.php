<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Repositories\ProjectRepository;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\CitationService;
use App\Services\CoverService;
use App\Services\Database;
use App\Services\DublinCoreService;
use App\Services\StateMachineService;
use PDO;

class ProjectController
{
    public function index(Request $request): void
    {
        $currentUser = $request->user();
        $isStaff = false;
        if ($currentUser) {
            $roles = $currentUser['roles'] ?? [];
            $isStaff = in_array('super_admin', $roles) || in_array('admin', $roles) || in_array('coordinator', $roles);
        }

        // If staff and request specifies 'all', show all states; otherwise only published
        $publicOnly = !$isStaff || ($request->query('view') === 'public');

        $filters = [
            'q' => $request->query('q'),
            'program_id' => $request->query('program_id'),
            'community_id' => $request->query('community_id'),
            'collection_id' => $request->query('collection_id'),
            'project_type_id' => $request->query('project_type_id'),
            'year_from' => $request->query('year_from'),
            'year_to' => $request->query('year_to'),
            'status' => $request->query('status'),
            'author' => $request->query('author'),
            'advisor' => $request->query('advisor'),
            'keyword' => $request->query('keyword'),
            'created_by' => $request->query('created_by'),
        ];

        $page = (int)$request->query('page', 1);
        $perPage = (int)$request->query('per_page', 12);
        $sort = (string)$request->query('sort', 'recent');

        $result = ProjectRepository::search($filters, $page, $perPage, $sort, $publicOnly);
        Response::success($result['items'], 'Proyectos recuperados', [
            'total' => $result['total'],
            'page' => $result['page'],
            'per_page' => $result['per_page'],
            'last_page' => $result['last_page']
        ]);
    }

    public function show(Request $request): void
    {
        $id = (int)$request->routeParam('id');
        $project = ProjectRepository::findById($id, true);

        if (!$project) {
            Response::notFound('Proyecto no encontrado');
            return;
        }

        $currentUser = $request->user();
        $isPublished = ($project['status'] === 'published');

        if (!$isPublished) {
            if (!$currentUser) {
                Response::unauthorized('Este proyecto se encuentra en proceso de revisión y requiere autenticación.');
                return;
            }

            $roles = $currentUser['roles'] ?? [];
            $canView = in_array('super_admin', $roles) ||
                       in_array('admin', $roles) ||
                       in_array('coordinator', $roles) ||
                       in_array('evaluator', $roles) ||
                       $project['created_by'] == $currentUser['id'];

            if (!$canView) {
                Response::forbidden('No cuenta con autorización para visualizar este expediente.');
                return;
            }
        } else {
            // Increment views count with bot protection
            ProjectRepository::incrementViews($id, $request->clientIp());
        }

        // Generate Citations
        $apa7 = CitationService::formatApa7($project, $project['authors']);
        $bibtex = CitationService::formatBibTex($project, $project['authors']);
        $ris = CitationService::formatRis($project, $project['authors']);

        $project['citations'] = [
            'apa7' => $apa7,
            'bibtex' => $bibtex,
            'ris' => $ris
        ];

        // Dublin Core Metadata tags
        $mainFile = $project['files'][0] ?? null;
        $project['meta_tags'] = DublinCoreService::generateHtmlMetaTags($project, $project['authors'], $mainFile);

        // Extracted cover page thumbnail
        $project['has_cover'] = CoverService::hasCover($id);
        $project['cover_url'] = '/repositorio/public/api/v1/projects/' . $id . '/cover';

        Response::success($project);
    }

    public function store(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'projects.create')) {
            Response::forbidden('No cuenta con permisos para registrar proyectos.');
            return;
        }

        $title = trim((string)$request->input('title', ''));
        $programId = (int)$request->input('academic_program_id', 0);
        $communityId = (int)$request->input('community_id', 0);
        $collectionId = (int)$request->input('collection_id', 0);
        $projectTypeId = (int)$request->input('project_type_id', 0);

        if (empty($title) || !$programId || !$communityId || !$collectionId || !$projectTypeId) {
            Response::validationError([
                'title' => 'El título del proyecto es obligatorio.',
                'academic_program_id' => 'El programa de estudios es obligatorio.',
                'community_id' => 'La comunidad es obligatoria.',
                'collection_id' => 'La colección es obligatoria.',
                'project_type_id' => 'El tipo de proyecto es obligatorio.'
            ]);
            return;
        }

        $data = $request->all();
        $projectId = ProjectRepository::create($data, (int)$user['id']);

        Response::created(['id' => $projectId], 'Proyecto registrado exitosamente');
    }

    public function update(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $id = (int)$request->routeParam('id');
        $project = ProjectRepository::findById($id, false);
        if (!$project) {
            Response::notFound('Proyecto no encontrado');
            return;
        }

        $roles = $user['roles'] ?? [];
        $canEdit = in_array('super_admin', $roles) || in_array('admin', $roles) || $project['created_by'] == $user['id'];
        if (!$canEdit) {
            Response::forbidden('No tiene permiso para editar este proyecto');
            return;
        }

        ProjectRepository::update($id, $request->all(), (int)$user['id']);
        Response::success(['id' => $id], 'Proyecto actualizado exitosamente');
    }

    public function submit(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $id = (int)$request->routeParam('id');
        $comment = (string)$request->input('comment', 'Envío para revisión inicial');

        try {
            $updated = StateMachineService::transition($id, StateMachineService::STATE_SUBMITTED, (int)$user['id'], $comment);
            Response::success($updated, 'Proyecto enviado a revisión exitosamente');
        } catch (\Throwable $e) {
            Response::error($e->getMessage(), 400);
        }
    }

    public function review(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'projects.review')) {
            Response::forbidden('Se requieren permisos de Coordinador o Administrador.');
            return;
        }

        $id = (int)$request->routeParam('id');
        $action = (string)$request->input('action', 'pass'); // 'pass' or 'observe'
        $comment = (string)$request->input('comment', '');

        try {
            if ($action === 'observe') {
                $obsText = (string)$request->input('observation_text', $comment);
                $obsTitle = (string)$request->input('observation_title', 'Observación en revisión documental');

                // Insert into project_observations
                $pdo = Database::getConnection();
                $stmt = $pdo->prepare("INSERT INTO project_observations (project_id, evaluator_id, stage, title, observation_text, status) VALUES (?, ?, 'document_review', ?, ?, 'pending')");
                $stmt->execute([$id, $user['id'], $obsTitle, $obsText]);

                $updated = StateMachineService::transition($id, StateMachineService::STATE_OBSERVED, (int)$user['id'], $comment);
                Response::success($updated, 'Proyecto marcado como observado');
            } else {
                // Pass to under_evaluation
                $updated = StateMachineService::transition($id, StateMachineService::STATE_UNDER_EVALUATION, (int)$user['id'], $comment ?: 'Requisitos documentales aprobados');
                Response::success($updated, 'Proyecto aprobado documentalmente y derivado a evaluación académica');
            }
        } catch (\Throwable $e) {
            Response::error($e->getMessage(), 400);
        }
    }

    public function evaluate(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'projects.evaluate')) {
            Response::forbidden('No cuenta con perfil de Evaluador o Jurado.');
            return;
        }

        $projectId = (int)$request->routeParam('id');
        $scores = (array)$request->input('scores', []); // [{criterion_id: 1, score: 4.5, comments: '...'}, ...]
        $result = (string)$request->input('result', 'approved'); // approved, observed, rejected
        $comments = (string)$request->input('general_comments', '');
        $recommendation = (string)$request->input('recommendation', '');
        $rubricId = (int)$request->input('rubric_id', 1);

        $pdo = Database::getConnection();

        // Calculate total score
        $totalScore = 0.0;
        foreach ($scores as $s) {
            $totalScore += (float)($s['score'] ?? 0);
        }

        Database::beginTransaction();
        try {
            // Find or create assignment
            $aStmt = $pdo->prepare("SELECT id FROM evaluation_assignments WHERE project_id = ? AND evaluator_id = ? LIMIT 1");
            $aStmt->execute([$projectId, $user['id']]);
            $assignmentId = $aStmt->fetchColumn();

            if (!$assignmentId) {
                $insA = $pdo->prepare("INSERT INTO evaluation_assignments (project_id, evaluator_id, assigned_by, status) VALUES (?, ?, ?, 'completed')");
                $insA->execute([$projectId, $user['id'], $user['id']]);
                $assignmentId = (int)$pdo->lastInsertId();
            } else {
                $updA = $pdo->prepare("UPDATE evaluation_assignments SET status = 'completed', updated_at = NOW() WHERE id = ?");
                $updA->execute([$assignmentId]);
            }

            // Insert evaluation record
            $evStmt = $pdo->prepare("INSERT INTO evaluations (
                assignment_id, project_id, evaluator_id, rubric_id, total_score, result, general_comments, recommendation
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE total_score=VALUES(total_score), result=VALUES(result), general_comments=VALUES(general_comments)");

            $evStmt->execute([
                $assignmentId, $projectId, $user['id'], $rubricId, $totalScore, $result, $comments, $recommendation
            ]);
            $evalId = (int)$pdo->lastInsertId();
            if ($evalId === 0) {
                $evalId = (int)$pdo->query("SELECT id FROM evaluations WHERE assignment_id = $assignmentId")->fetchColumn();
            }

            // Insert scores per criterion
            $scStmt = $pdo->prepare("INSERT INTO evaluation_scores (evaluation_id, criterion_id, score, comments) VALUES (?, ?, ?, ?)");
            foreach ($scores as $s) {
                $scStmt->execute([$evalId, (int)$s['criterion_id'], (float)$s['score'], $s['comments'] ?? null]);
            }

            // Transition state based on evaluation result
            if ($result === 'approved') {
                StateMachineService::transition($projectId, StateMachineService::STATE_APPROVED, (int)$user['id'], "Aprobado con nota $totalScore/20. $comments");
            } elseif ($result === 'observed') {
                StateMachineService::transition($projectId, StateMachineService::STATE_OBSERVED, (int)$user['id'], "Observado en evaluación académica: $comments");
            } else {
                StateMachineService::transition($projectId, StateMachineService::STATE_REJECTED, (int)$user['id'], "Rechazado en evaluación académica: $comments");
            }

            Database::commit();
            Response::success(['evaluation_id' => $evalId, 'total_score' => $totalScore, 'result' => $result], 'Evaluación registrada exitosamente');
        } catch (\Throwable $e) {
            Database::rollBack();
            Response::error($e->getMessage(), 400);
        }
    }

    public function publish(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'projects.publish')) {
            Response::forbidden('Se requieren permisos de Administrador para publicar en el repositorio.');
            return;
        }

        $id = (int)$request->routeParam('id');
        $notes = (string)$request->input('notes', 'Publicación autorizada');

        try {
            $pdo = Database::getConnection();

            // Register publication authorization
            $stmtAuth = $pdo->prepare("INSERT INTO publication_authorizations (
                project_id, authorized_by, license_agreed, authors_declaration, third_party_rights_ok, notes
            ) VALUES (?, ?, 1, 1, 1, ?)
            ON DUPLICATE KEY UPDATE notes = VALUES(notes)");
            $stmtAuth->execute([$id, $user['id'], $notes]);

            $updated = StateMachineService::transition($id, StateMachineService::STATE_PUBLISHED, (int)$user['id'], $notes);
            Response::success($updated, 'Proyecto publicado exitosamente con acceso público');
        } catch (\Throwable $e) {
            Response::error($e->getMessage(), 400);
        }
    }

    public function myProjects(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $filters = ['created_by' => $user['id']];
        $page = (int)$request->query('page', 1);
        $perPage = (int)$request->query('per_page', 20);

        $res = ProjectRepository::search($filters, $page, $perPage, 'recent', false);
        Response::success($res['items'], 'Proyectos del estudiante recuperados', [
            'total' => $res['total'],
            'page' => $res['page'],
            'per_page' => $res['per_page']
        ]);
    }

    public function respondObservation(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $obsId = (int)$request->routeParam('id');
        $responseText = trim((string)$request->input('response_text', ''));

        if (empty($responseText)) {
            Response::validationError(['response_text' => 'La respuesta a la observación es requerida.']);
            return;
        }

        $pdo = Database::getConnection();

        // Check observation exists
        $obsStmt = $pdo->prepare("SELECT id, project_id FROM project_observations WHERE id = ?");
        $obsStmt->execute([$obsId]);
        $obs = $obsStmt->fetch(PDO::FETCH_ASSOC);

        if (!$obs) {
            Response::notFound('Observación no encontrada');
            return;
        }

        $ins = $pdo->prepare("INSERT INTO observation_responses (observation_id, user_id, response_text) VALUES (?, ?, ?)");
        $ins->execute([$obsId, $user['id'], $responseText]);

        $upd = $pdo->prepare("UPDATE project_observations SET status = 'subsanated', updated_at = NOW() WHERE id = ?");
        $upd->execute([$obsId]);

        // If all observations subsanated, advance project status to corrected
        $remainStmt = $pdo->prepare("SELECT COUNT(*) FROM project_observations WHERE project_id = ? AND status = 'pending'");
        $remainStmt->execute([$obs['project_id']]);
        $remaining = (int)$remainStmt->fetchColumn();

        if ($remaining === 0) {
            try {
                StateMachineService::transition((int)$obs['project_id'], StateMachineService::STATE_CORRECTED, (int)$user['id'], 'Todas las observaciones fueron subsanadas por el autor.');
            } catch (\Throwable) {
                // Ignore if not direct transition
            }
        }

        Response::success(null, 'Respuesta a observación enviada exitosamente');
    }

    public function getProjectEvaluators(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $projectId = (int)$request->routeParam('id');
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare("
            SELECT ea.id as assignment_id, ea.project_id, ea.evaluator_id, ea.jury_role, ea.status, ea.due_date, ea.notes,
                   u.first_name, u.last_name, CONCAT(u.first_name, ' ', u.last_name) as full_name, u.email, u.dni,
                   ev.id as evaluation_id, ev.total_score, ev.result, ev.recommendation, ev.evaluated_at
            FROM evaluation_assignments ea
            JOIN users u ON u.id = ea.evaluator_id
            LEFT JOIN evaluations ev ON ev.assignment_id = ea.id
            WHERE ea.project_id = ?
            ORDER BY ea.id ASC
        ");
        $stmt->execute([$projectId]);
        $evaluators = $stmt->fetchAll(PDO::FETCH_ASSOC);

        Response::success($evaluators);
    }

    public function assignEvaluators(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'projects.assign_evaluators')) {
            Response::forbidden('No cuenta con permisos de Coordinación o Administración para asignar jurados.');
            return;
        }

        $projectId = (int)$request->routeParam('id');
        $evaluatorId = (int)$request->input('evaluator_id', 0);
        $juryRole = (string)$request->input('jury_role', 'Evaluador Colegiado');
        $dueDate = $request->input('due_date') ? (string)$request->input('due_date') : date('Y-m-d', strtotime('+15 days'));
        $notes = (string)$request->input('notes', '');

        if (!$projectId || !$evaluatorId) {
            Response::validationError(['evaluator_id' => 'Debe seleccionar un docente evaluador válido.']);
            return;
        }

        $pdo = Database::getConnection();

        // Verify project exists
        $pStmt = $pdo->prepare("SELECT id, code, title, status FROM projects WHERE id = ?");
        $pStmt->execute([$projectId]);
        $project = $pStmt->fetch(PDO::FETCH_ASSOC);

        if (!$project) {
            Response::notFound('Proyecto no encontrado.');
            return;
        }

        Database::beginTransaction();
        try {
            // Insert or update assignment
            $stmt = $pdo->prepare("
                INSERT INTO evaluation_assignments (project_id, evaluator_id, jury_role, assigned_by, status, due_date, notes)
                VALUES (?, ?, ?, ?, 'pending', ?, ?)
                ON DUPLICATE KEY UPDATE jury_role = VALUES(jury_role), due_date = VALUES(due_date), notes = VALUES(notes), status = 'pending'
            ");
            $stmt->execute([$projectId, $evaluatorId, $juryRole, $user['id'], $dueDate, $notes]);

            // Transition status to under_evaluation if it is currently submitted or under_review
            if ($project['status'] === StateMachineService::STATE_SUBMITTED || $project['status'] === StateMachineService::STATE_UNDER_REVIEW) {
                try {
                    StateMachineService::transition(
                        $projectId,
                        StateMachineService::STATE_UNDER_EVALUATION,
                        (int)$user['id'],
                        "Comité de jurados asignado ({$juryRole}). Derivado a evaluación académica colegiada."
                    );
                } catch (\Throwable $e) {
                    // Non-fatal if state transition already logged
                }
            }

            // Send notification to the assigned evaluator
            $notifStmt = $pdo->prepare("
                INSERT INTO notifications (user_id, type, title, message, related_entity_type, related_entity_id)
                VALUES (?, 'action_required', ?, ?, 'projects', ?)
            ");
            $notifStmt->execute([
                $evaluatorId,
                "Designación como {$juryRole}",
                "Has sido designado como {$juryRole} para la evaluación del proyecto {$project['code']}: {$project['title']}. Fecha límite: {$dueDate}.",
                $projectId
            ]);

            AuditService::log($user['id'], 'evaluators.assign', 'projects', (string)$projectId, null, [
                'evaluator_id' => $evaluatorId,
                'jury_role' => $juryRole,
                'due_date' => $dueDate
            ]);

            Database::commit();

            Response::success(null, "Jurado ({$juryRole}) asignado correctamente al proyecto {$project['code']}.");
        } catch (\Throwable $e) {
            Database::rollBack();
            Response::error($e->getMessage(), 400);
        }
    }

    public function removeEvaluator(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasPermission($user, 'projects.assign_evaluators')) {
            Response::forbidden('No cuenta con permisos de Coordinación o Administración para modificar jurados.');
            return;
        }

        $projectId = (int)$request->routeParam('id');
        $assignmentId = (int)$request->routeParam('assignmentId');

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("DELETE FROM evaluation_assignments WHERE id = ? AND project_id = ?");
        $stmt->execute([$assignmentId, $projectId]);

        AuditService::log($user['id'], 'evaluators.remove', 'projects', (string)$projectId, null, [
            'assignment_id' => $assignmentId
        ]);

        Response::success(null, 'Designación de jurado eliminada.');
    }

    public function getAvailableEvaluators(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->query("
            SELECT DISTINCT u.id, u.first_name, u.last_name, u.email, u.dni, r.slug as role_slug, r.name as role_name
            FROM users u
            JOIN user_roles ur ON ur.user_id = u.id
            JOIN roles r ON r.id = ur.role_id
            WHERE r.slug IN ('evaluator', 'advisor', 'coordinator') AND u.status = 'active'
            ORDER BY u.last_name ASC
        ");
        $evaluators = $stmt->fetchAll(PDO::FETCH_ASSOC);

        Response::success($evaluators);
    }

    public function cover(Request $request): void
    {
        $id = (int)$request->routeParam('id');
        $coverPath = CoverService::getCoverPath($id);

        if (!$coverPath || !file_exists($coverPath)) {
            Response::notFound('Carátula no disponible para este proyecto.');
            return;
        }

        header('Content-Type: image/png');
        header('Content-Length: ' . filesize($coverPath));
        header('Cache-Control: public, max-age=86400');
        header('Last-Modified: ' . gmdate('D, d M Y H:i:s', filemtime($coverPath)) . ' GMT');
        readfile($coverPath);
        exit;
    }
}
