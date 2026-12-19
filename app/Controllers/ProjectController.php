<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\DTO\Response;
use App\Repositories\ProjectRepository;
use App\Services\AcademicPolicy;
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
    private const STAFF = ['super_admin', 'admin', 'coordinator'];
    private const FACULTY = ['super_admin', 'admin', 'coordinator', 'advisor', 'evaluator'];
    private const REVIEWABLE = ['submitted', 'under_review', 'corrected'];

    private static function validateDraft(array $data, array $user): void
    {
        $purpose = $data['purpose'] ?? '';
        if (!is_string($purpose) || ($purpose !== '' && !isset(AcademicPolicy::PURPOSES[$purpose]))) {
            throw new \InvalidArgumentException('Finalidad académica no válida.');
        }
        if ($purpose === 'docente' && !AuthService::hasRole($user, self::FACULTY)) {
            throw new \InvalidArgumentException('El registro docente corresponde al personal académico autorizado.');
        }
        if (!AuthService::hasPermission($user, 'projects.create') && $purpose !== 'docente') {
            throw new \InvalidArgumentException('Su perfil solo permite registrar proyectos docentes.');
        }
        $area = $data['innovation_area'] ?? '';
        if (!is_string($area) || ($area !== '' && !isset(AcademicPolicy::AREAS[$area]))) {
            throw new \InvalidArgumentException('Ámbito de mejora no válido.');
        }
        foreach (['authors', 'advisors', 'keywords'] as $field) {
            $rows = $data[$field] ?? [];
            if (!is_array($rows) || !array_is_list($rows)) {
                throw new \InvalidArgumentException('Formato de participantes o palabras clave no válido.');
            }
            foreach ($rows as $row) {
                $value = $field === 'keywords' ? (is_array($row) ? ($row['keyword'] ?? null) : $row) : ($row['full_name'] ?? null);
                if (!is_string($value)) {
                    throw new \InvalidArgumentException('Revise los participantes y las palabras clave.');
                }
            }
        }
    }

    private static function checkSubmission(array $project): void
    {
        $programs = Database::query('SELECT id FROM academic_programs WHERE is_active = 1');
        $errors = AcademicPolicy::submissionErrors($project, array_map('intval', array_column($programs, 'id')));
        if ($errors) {
            Database::rollBack();
            Response::validationError($errors, reset($errors));
        }
    }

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
                       (in_array('evaluator', $roles) && in_array($currentUser['id'], array_column($project['evaluators'], 'evaluator_id'))) ||
                       $project['created_by'] == $currentUser['id'];

            if (!$canView) {
                Response::forbidden('No cuenta con autorización para visualizar este expediente.');
                return;
            }
        } else {
            // Increment views count with bot protection
            ProjectRepository::incrementViews($id, $request->clientIp());
            if (!$currentUser || ($project['created_by'] != $currentUser['id'] && !AuthService::hasRole($currentUser, self::STAFF))) {
                unset($project['evaluators'], $project['evaluations'], $project['observations'], $project['status_history']);
                foreach (AcademicPolicy::DECLARATIONS as $field) {
                    unset($project[$field]);
                }
                foreach (['authors', 'advisors'] as $group) {
                    foreach ($project[$group] as &$person) {
                        unset($person['dni'], $person['student_code'], $person['email'], $person['user_id']);
                    }
                    unset($person);
                }
            }
        }

        if ($project['is_degree'] && $currentUser && AuthService::hasRole($currentUser, self::STAFF)) {
            $programs = array_column(Database::query('SELECT id, name FROM academic_programs'), 'name', 'id');
            foreach ($project['authors'] as &$author) {
                $author['program_name'] = $programs[$author['academic_program_id']] ?? 'Sin programa';
            }
            unset($author);
            $project['academic_review'] = ProjectRepository::lastRecord($id, 'iah.review');
            $project['defense'] = ProjectRepository::lastRecord($id, 'iah.defense');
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

        if (!AuthService::hasPermission($user, 'projects.create') && !AuthService::hasRole($user, self::FACULTY)) {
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
        if (($data['status'] ?? 'draft') !== 'draft') {
            Response::validationError(['status' => 'Cree un borrador y adjunte el informe antes del envío.']);
        }
        try {
            self::validateDraft($data, $user);
            $projectId = ProjectRepository::create($data, (int)$user['id']);
        } catch (\InvalidArgumentException $e) {
            Response::validationError(['project' => $e->getMessage()], $e->getMessage());
        }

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

        Database::beginTransaction();
        try {
            $project = ProjectRepository::locked($id, ['draft', 'observed']);
            $data = array_replace($project, $request->all());
            self::validateDraft($data, $user);
            ProjectRepository::update($id, $data, (int)$user['id']);
            Database::commit();
        } catch (\Throwable $e) {
            Database::rollBack();
            Response::error($e instanceof \InvalidArgumentException ? $e->getMessage() : 'No se pudo guardar el expediente.', 422);
        }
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

        Database::beginTransaction();
        try {
            $project = ProjectRepository::locked($id, ['draft', 'observed']);
            if ($project['created_by'] != $user['id'] && !AuthService::hasPermission($user, 'projects.edit_any')) {
                Database::rollBack();
                Response::forbidden('Solo el responsable puede enviar el expediente.');
            }
            self::validateDraft($project, $user);
            self::checkSubmission($project);
            $corrected = $project['status'] === 'observed';
            if ($corrected) {
                Database::execute("UPDATE project_observations SET status = 'subsanated', updated_at = NOW()
                    WHERE project_id = ? AND status = 'pending'", [$id]);
                Database::execute("UPDATE evaluation_assignments SET status = 'pending' WHERE project_id = ?", [$id]);
            }
            $updated = StateMachineService::transition($id, $corrected ? 'corrected' : 'submitted', (int)$user['id'], $comment);
            Database::commit();
            Response::success($updated, 'Proyecto enviado a revisión exitosamente');
        } catch (\Throwable $e) {
            Database::rollBack();
            Response::error($e->getMessage(), 422);
        }
    }

    public function review(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasRole($user, self::STAFF) || !AuthService::hasPermission($user, 'projects.review')) {
            Response::forbidden('Se requieren permisos de Coordinador o Administrador.');
            return;
        }

        $id = (int)$request->routeParam('id');
        $action = (string)$request->input('action', 'pass');
        $comment = (string)$request->input('comment', '');

        Database::beginTransaction();
        try {
            $regularize = $action === 'regularize';
            $project = ProjectRepository::locked($id, $regularize ? ['under_evaluation', 'approved'] : self::REVIEWABLE);
            if ($project['created_by'] == $user['id']) {
                throw new \InvalidArgumentException('La revisión debe realizarla una persona distinta del responsable del registro.');
            }
            if ($regularize && !$project['needs_regularization']) {
                throw new \InvalidArgumentException('El expediente ya cuenta con registro académico.');
            }
            if ($action === 'observe' || $regularize) {
                if ($regularize) {
                    $comment = 'Complete la finalidad, el programa de cada autor y las declaraciones de derechos. Reenvíe el expediente para nueva revisión y evaluación.';
                }
                $obsText = $regularize ? $comment : (string)$request->input('observation_text', $comment);
                $obsTitle = $regularize ? 'Regularización del expediente anterior' : (string)$request->input('observation_title', 'Observación en revisión documental');

                // Insert into project_observations
                $pdo = Database::getConnection();
                $stmt = $pdo->prepare("INSERT INTO project_observations (project_id, evaluator_id, stage, title, observation_text, status) VALUES (?, ?, 'document_review', ?, ?, 'pending')");
                $stmt->execute([$id, $user['id'], $obsTitle, $obsText]);

                $updated = StateMachineService::transition($id, StateMachineService::STATE_OBSERVED, (int)$user['id'], $comment);
                Database::commit();
                Response::success($updated, 'Proyecto marcado como observado');
            } elseif ($action === 'pass') {
                self::checkSubmission($project);
                $review = array_intersect_key($request->all(), array_flip(['similarity', 'report_ref', 'training_mode', 'eligibility_verified']));
                AcademicPolicy::validateReview($project, $project['evaluators'], $review);
                if ($project['is_degree']) {
                    ProjectRepository::record($id, 'iah.review', $review + ['reviewer_id' => $user['id'], 'date' => date('c')]);
                }
                Database::execute("UPDATE evaluation_assignments SET status = 'pending' WHERE project_id = ?", [$id]);
                $updated = StateMachineService::transition($id, StateMachineService::STATE_UNDER_EVALUATION, (int)$user['id'], $comment ?: 'Requisitos documentales aprobados');
                Database::commit();
                Response::success($updated, 'Proyecto aprobado documentalmente y derivado a evaluación académica');
            } else {
                throw new \InvalidArgumentException('Seleccione una acción de revisión válida.');
            }
        } catch (\Throwable $e) {
            Database::rollBack();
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
        $result = (string)$request->input('result', '');
        $comments = (string)$request->input('general_comments', '');
        $recommendation = (string)$request->input('recommendation', '');
        $rubricId = (int)$request->input('rubric_id', 1);

        $pdo = Database::getConnection();

        Database::beginTransaction();
        try {
            $project = ProjectRepository::locked($projectId, ['under_evaluation']);
            if ($project['needs_regularization']) {
                throw new \InvalidArgumentException('Coordinación debe solicitar la regularización del expediente antes de evaluar.');
            }
            $members = array_column($project['evaluators'], null, 'evaluator_id');
            $assignment = $members[$user['id']] ?? null;
            if (!$assignment || !in_array($assignment['status'], ['pending', 'in_progress'], true)
                || $project['created_by'] == $user['id']) {
                throw new \InvalidArgumentException('No tiene una designación pendiente para este expediente.');
            }
            AcademicPolicy::validateReview($project, $project['evaluators'], ProjectRepository::lastRecord($projectId, 'iah.review'));
            $criteria = Database::query('SELECT c.id, c.max_points, r.max_score, r.passing_score
                FROM evaluation_criteria c JOIN evaluation_rubrics r ON r.id = c.rubric_id
                WHERE r.id = ? AND r.is_active = 1', [$rubricId]);
            $totalScore = AcademicPolicy::grade($criteria, $scores, $result);
            $assignmentId = $assignment['id'];
            Database::execute("UPDATE evaluation_assignments SET status = 'completed' WHERE id = ?", [$assignmentId]);

            // Insert evaluation record
            $evStmt = $pdo->prepare("INSERT INTO evaluations (
                assignment_id, project_id, evaluator_id, rubric_id, total_score, result, general_comments, recommendation
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id), total_score=VALUES(total_score), result=VALUES(result),
                general_comments=VALUES(general_comments), recommendation=VALUES(recommendation), rubric_id=VALUES(rubric_id), evaluated_at=NOW()");

            $evStmt->execute([
                $assignmentId, $projectId, $user['id'], $rubricId, $totalScore, $result, $comments, $recommendation
            ]);
            $evalId = (int)$pdo->lastInsertId();
            Database::execute('DELETE FROM evaluation_scores WHERE evaluation_id = ?', [$evalId]);

            // Insert scores per criterion
            $scStmt = $pdo->prepare("INSERT INTO evaluation_scores (evaluation_id, criterion_id, score, comments) VALUES (?, ?, ?, ?)");
            foreach ($scores as $s) {
                $scStmt->execute([$evalId, (int)$s['criterion_id'], (float)$s['score'], $s['comments'] ?? null]);
            }

            ProjectRepository::record($projectId, 'iah.verdict', [
                'evaluator_id' => $user['id'], 'date' => date('c'), 'rubric_id' => $rubricId,
                'scores' => $scores, 'total_score' => $totalScore, 'result' => $result, 'comments' => $comments,
            ]);
            $members[$user['id']]['status'] = 'completed';
            $members[$user['id']]['result'] = $result;
            $decision = AcademicPolicy::decision($project, $members);
            $message = 'Dictamen registrado. Faltan evaluaciones del comité.';
            if ($decision !== null) {
                $message = match ($decision) {
                    'approved' => 'Comité completo: expediente aprobado.',
                    'rejected' => 'Comité completo: expediente rechazado.',
                    default => 'Hay observaciones o discrepancias. Revise los dictámenes antes de reenviar.',
                };
                if ($decision === 'observed') {
                    Database::execute("INSERT INTO project_observations (project_id, evaluator_id, stage, title, observation_text)
                        VALUES (?, ?, 'academic_evaluation', 'Revisión colegiada', ?)", [$projectId, $user['id'], $message]);
                }
                StateMachineService::transition($projectId, $decision, (int)$user['id'], $message);
            }

            Database::commit();
            Response::success(['evaluation_id' => $evalId, 'total_score' => $totalScore, 'result' => $result,
                'project_status' => $decision ?? 'under_evaluation'], $message);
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

        Database::beginTransaction();
        try {
            $pdo = Database::getConnection();
            $project = ProjectRepository::locked($id, ['approved']);
            self::checkSubmission($project);
            AcademicPolicy::validateReview($project, $project['evaluators'], ProjectRepository::lastRecord($id, 'iah.review'));
            if (AcademicPolicy::decision($project, $project['evaluators']) !== 'approved') {
                throw new \InvalidArgumentException('No se ha completado el dictamen aprobatorio del comité.');
            }
            if ($project['is_degree']) {
                $data = $request->all();
                if (!AcademicPolicy::hasReference($data, 'act_ref') || !AcademicPolicy::hasReference($data, 'recording_ref')
                    || preg_match('~//|www\.~i', $data['recording_ref'])) {
                    throw new \InvalidArgumentException('Consigne las referencias internas del acta aprobatoria y de la grabación institucional.');
                }
                ProjectRepository::record($id, 'iah.defense', [
                    'act_ref' => trim($data['act_ref']), 'recording_ref' => trim($data['recording_ref']),
                    'verified_by' => $user['id'], 'date' => date('c'),
                ]);
            }

            // Register publication authorization
            $stmtAuth = $pdo->prepare("INSERT INTO publication_authorizations (
                project_id, authorized_by, license_agreed, authors_declaration, third_party_rights_ok, notes
            ) VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE authorized_by=VALUES(authorized_by), authorization_date=NOW(),
                license_agreed=VALUES(license_agreed), authors_declaration=VALUES(authors_declaration),
                third_party_rights_ok=VALUES(third_party_rights_ok), notes = VALUES(notes)");
            $stmtAuth->execute([$id, $user['id'], (int)$project['publication_authorized'],
                (int)$project['authorship_declared'], (int)$project['third_party_rights_ok'], $notes]);

            $updated = StateMachineService::transition($id, StateMachineService::STATE_PUBLISHED, (int)$user['id'], $notes);
            Database::commit();
            Response::success($updated, 'Proyecto publicado con el nivel de acceso autorizado.');
        } catch (\Throwable $e) {
            Database::rollBack();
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
        $obsStmt = $pdo->prepare("SELECT o.id, o.project_id FROM project_observations o
            JOIN projects p ON p.id = o.project_id
            WHERE o.id = ? AND p.created_by = ? AND p.status = 'observed' AND o.status = 'pending'");
        $obsStmt->execute([$obsId, $user['id']]);
        $obs = $obsStmt->fetch(PDO::FETCH_ASSOC);

        if (!$obs) {
            Response::notFound('Observación no encontrada');
            return;
        }

        $ins = $pdo->prepare("INSERT INTO observation_responses (observation_id, user_id, response_text) VALUES (?, ?, ?)");
        $ins->execute([$obsId, $user['id'], $responseText]);

        $upd = $pdo->prepare("UPDATE project_observations SET status = 'subsanated', updated_at = NOW() WHERE id = ?");
        $upd->execute([$obsId]);

        Response::success(null, 'Respuesta registrada. Revise y reenvíe el expediente corregido desde Mis proyectos.');
    }

    public function getProjectEvaluators(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!AuthService::hasRole($user, self::STAFF)) {
            Response::forbidden();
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

        if (!self::canDesignate($user)) {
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

        Database::beginTransaction();
        try {
            $project = ProjectRepository::locked($projectId, self::REVIEWABLE);
            if ($project['is_degree'] && count($project['evaluators']) >= 5) {
                throw new \InvalidArgumentException('El jurado de titulación admite hasta cinco integrantes.');
            }
            if (in_array($evaluatorId, array_column($project['evaluators'], 'evaluator_id'))) {
                throw new \InvalidArgumentException('El evaluador ya forma parte del jurado.');
            }
            $candidate = Database::queryOne("SELECT u.id, u.dni FROM users u JOIN user_roles ur ON ur.user_id = u.id
                JOIN roles r ON r.id = ur.role_id WHERE u.id = ? AND u.status = 'active' AND r.slug = 'evaluator'", [$evaluatorId]);
            $participants = array_merge($project['authors'], $project['advisors']);
            if (!$candidate || $project['created_by'] == $evaluatorId
                || in_array($evaluatorId, array_column($participants, 'user_id'))
                || (!empty($candidate['dni']) && in_array($candidate['dni'], array_column($participants, 'dni'), true))) {
                throw new \InvalidArgumentException('Seleccione un evaluador activo ajeno a la autoría y asesoría del proyecto.');
            }
            $stmt = $pdo->prepare("
                INSERT INTO evaluation_assignments (project_id, evaluator_id, jury_role, assigned_by, status, due_date, notes)
                VALUES (?, ?, ?, ?, 'pending', ?, ?)
            ");
            $stmt->execute([$projectId, $evaluatorId, $juryRole, $user['id'], $dueDate, $notes]);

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

    private static function canDesignate(array $user): bool
    {
        return AuthService::hasRole($user, self::STAFF)
            && (AuthService::hasPermission($user, 'projects.assign_evaluators')
                || AuthService::hasPermission($user, 'projects.review'));
    }

    public function removeEvaluator(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!self::canDesignate($user)) {
            Response::forbidden('No cuenta con permisos de Coordinación o Administración para modificar jurados.');
            return;
        }

        $projectId = (int)$request->routeParam('id');
        $assignmentId = (int)$request->routeParam('assignmentId');

        Database::beginTransaction();
        try {
            ProjectRepository::locked($projectId, self::REVIEWABLE);
            $stmt = Database::getConnection()->prepare("DELETE FROM evaluation_assignments WHERE id = ? AND project_id = ?
                AND NOT EXISTS (SELECT 1 FROM evaluations WHERE assignment_id = ?)");
            $stmt->execute([$assignmentId, $projectId, $assignmentId]);
            if (!$stmt->rowCount()) {
                throw new \InvalidArgumentException('No se puede eliminar una designación inexistente o con dictamen.');
            }
            AuditService::log($user['id'], 'evaluators.remove', 'projects', (string)$projectId, null, [
                'assignment_id' => $assignmentId
            ]);
            Database::commit();
        } catch (\Throwable $e) {
            Database::rollBack();
            Response::error($e->getMessage(), 422);
        }

        Response::success(null, 'Designación de jurado eliminada.');
    }

    public function getAvailableEvaluators(Request $request): void
    {
        $user = $request->user();
        if (!$user) {
            Response::unauthorized();
            return;
        }

        if (!self::canDesignate($user)) {
            Response::forbidden();
        }
        $pdo = Database::getConnection();
        $stmt = $pdo->query("
            SELECT DISTINCT u.id, u.first_name, u.last_name, u.email, u.dni, r.slug as role_slug, r.name as role_name
            FROM users u
            JOIN user_roles ur ON ur.user_id = u.id
            JOIN roles r ON r.id = ur.role_id
            WHERE r.slug = 'evaluator' AND u.status = 'active'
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
