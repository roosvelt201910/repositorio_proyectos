<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Services\AcademicPolicy;
use App\Services\Database;
use App\Services\AuditService;
use App\Services\StateMachineService;
use PDO;

class ProjectRepository
{
    /** Los metadatos de control son privados y no se mezclan con Dublin Core. */
    private static function attachAcademicData(array &$project, bool $details): void
    {
        $project['needs_regularization'] = !isset($project['academic_record'])
            && in_array($project['status'], ['approved', 'under_evaluation'], true);
        $record = json_decode($project['academic_record'] ?? '{}', true, 512, JSON_THROW_ON_ERROR);
        unset($project['academic_record']);
        $project['purpose'] = $record['purpose'] ?? '';
        $project['is_degree'] = AcademicPolicy::isDegree($project);
        if ($project['is_degree'] && !isset($record['purpose'])) {
            $project['purpose'] = 'titulacion';
        }
        $project['purpose_label'] = AcademicPolicy::PURPOSES[$project['purpose']] ?? null;
        $project['innovation_area'] = $record['innovation_area'] ?? '';
        $project['innovation_area_label'] = AcademicPolicy::AREAS[$project['innovation_area']] ?? null;
        if ($details) {
            foreach (AcademicPolicy::DECLARATIONS as $key) {
                $project[$key] = $record[$key] ?? false;
            }
            foreach ($project['authors'] as &$author) {
                $author['academic_program_id'] = $record['programs'][$author['order_num'] - 1] ?? $project['academic_program_id'];
            }
        }
    }

    public static function record(int $id, string $element, array $value): void
    {
        Database::execute('INSERT INTO project_metadata (project_id, schema_element, value) VALUES (?, ?, ?)',
            [$id, $element, json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE)]);
    }

    public static function lastRecord(int $id, string $element): array
    {
        $row = Database::queryOne('SELECT value FROM project_metadata WHERE project_id = ? AND schema_element = ? ORDER BY id DESC LIMIT 1', [$id, $element]);
        return json_decode($row['value'] ?? '{}', true, 512, JSON_THROW_ON_ERROR);
    }

    /** Serializa las decisiones del comité, las correcciones y los envíos del mismo expediente. */
    public static function locked(int $id, array $statuses): array
    {
        $row = Database::queryOne('SELECT status FROM projects WHERE id = ? FOR UPDATE', [$id]);
        if (!$row || !in_array($row['status'], $statuses, true)) {
            throw new \InvalidArgumentException('El expediente no existe o ya no admite esta operación. Actualice la lista.');
        }
        return self::findById($id);
    }

    public static function search(
        array $filters = [],
        int $page = 1,
        int $perPage = 12,
        string $sort = 'recent',
        bool $publicOnly = true
    ): array {
        $pdo = Database::getConnection();
        $page = max(1, $page);
        $perPage = max(1, min(100, $perPage));
        $offset = ($page - 1) * $perPage;

        $conditions = [];
        $params = [];

        if ($publicOnly) {
            $conditions[] = "p.status = 'published'";
            $conditions[] = "p.access_level = 'public'";
        }

        // Text search (search in title, abstract, code, technologies, or authors)
        if (!empty($filters['q'])) {
            $searchTerm = '%' . trim($filters['q']) . '%';
            $conditions[] = "(
                p.title LIKE :q1 OR
                p.code LIKE :q2 OR
                p.abstract LIKE :q3 OR
                p.technologies_used LIKE :q4 OR
                EXISTS (SELECT 1 FROM project_authors pa WHERE pa.project_id = p.id AND pa.full_name LIKE :q5) OR
                EXISTS (SELECT 1 FROM project_advisors pad WHERE pad.project_id = p.id AND pad.full_name LIKE :q6) OR
                EXISTS (SELECT 1 FROM project_keywords pk WHERE pk.project_id = p.id AND pk.keyword LIKE :q7)
            )";
            $params['q1'] = $searchTerm;
            $params['q2'] = $searchTerm;
            $params['q3'] = $searchTerm;
            $params['q4'] = $searchTerm;
            $params['q5'] = $searchTerm;
            $params['q6'] = $searchTerm;
            $params['q7'] = $searchTerm;
        }

        // Program filter
        if (!empty($filters['program_id'])) {
            $conditions[] = "p.academic_program_id = :prog_id";
            $params['prog_id'] = (int)$filters['program_id'];
        }

        // Community filter
        if (!empty($filters['community_id'])) {
            $conditions[] = "p.community_id = :comm_id";
            $params['comm_id'] = (int)$filters['community_id'];
        }

        // Collection filter
        if (!empty($filters['collection_id'])) {
            $conditions[] = "p.collection_id = :coll_id";
            $params['coll_id'] = (int)$filters['collection_id'];
        }

        // Project Type filter
        if (!empty($filters['project_type_id'])) {
            $conditions[] = "p.project_type_id = :type_id";
            $params['type_id'] = (int)$filters['project_type_id'];
        }

        // Year Range filter
        if (!empty($filters['year_from'])) {
            $conditions[] = "p.execution_year >= :year_from";
            $params['year_from'] = (int)$filters['year_from'];
        }
        if (!empty($filters['year_to'])) {
            $conditions[] = "p.execution_year <= :year_to";
            $params['year_to'] = (int)$filters['year_to'];
        }

        // Status filter (for admin/coordinator)
        if (!empty($filters['status']) && !$publicOnly) {
            $conditions[] = "p.status = :status";
            $params['status'] = $filters['status'];
        }

        // Author filter
        if (!empty($filters['author'])) {
            $conditions[] = "EXISTS (SELECT 1 FROM project_authors pa WHERE pa.project_id = p.id AND pa.full_name LIKE :author)";
            $params['author'] = '%' . trim($filters['author']) . '%';
        }

        // Advisor filter
        if (!empty($filters['advisor'])) {
            $conditions[] = "EXISTS (SELECT 1 FROM project_advisors pad WHERE pad.project_id = p.id AND pad.full_name LIKE :advisor)";
            $params['advisor'] = '%' . trim($filters['advisor']) . '%';
        }

        // Keyword filter
        if (!empty($filters['keyword'])) {
            $conditions[] = "EXISTS (SELECT 1 FROM project_keywords pk WHERE pk.project_id = p.id AND pk.keyword = :keyword)";
            $params['keyword'] = trim($filters['keyword']);
        }

        // User's own projects (for student panel)
        if (!empty($filters['created_by'])) {
            $conditions[] = "(p.created_by = :created_by OR EXISTS (SELECT 1 FROM project_authors pa2 WHERE pa2.project_id = p.id AND pa2.user_id = :created_by_user))";
            $params['created_by'] = (int)$filters['created_by'];
            $params['created_by_user'] = (int)$filters['created_by'];
        }

        $whereClause = !empty($conditions) ? 'WHERE ' . implode(' AND ', $conditions) : '';

        // Sorting
        $orderBy = match ($sort) {
            'oldest' => 'p.execution_year ASC, p.id ASC',
            'title_asc' => 'p.title ASC',
            'most_viewed' => 'p.views_count DESC, p.id DESC',
            'most_downloaded' => 'p.downloads_count DESC, p.id DESC',
            default => 'p.publication_date DESC, p.id DESC',
        };

        // Total count
        $countSql = "SELECT COUNT(*) FROM projects p $whereClause";
        $countStmt = $pdo->prepare($countSql);
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        // Items query
        $sql = "
            SELECT
                p.id, p.uuid, p.code, p.title, p.alternative_title, p.abstract,
                p.execution_year, p.publication_date, p.status, p.access_level,
                p.views_count, p.downloads_count, p.license_type, p.created_at,
                (SELECT value FROM project_metadata WHERE project_id = p.id AND schema_element = 'iah.academic' ORDER BY id DESC LIMIT 1) AS academic_record,
                prog.name as program_name, prog.code as program_code,
                comm.name as community_name, comm.slug as community_slug,
                coll.name as collection_name, coll.slug as collection_slug,
                pt.name as project_type_name, pt.slug as project_type_slug,
                pi.identifier_value as handle_identifier,
                pi.target_url as handle_url
            FROM projects p
            JOIN academic_programs prog ON prog.id = p.academic_program_id
            JOIN communities comm ON comm.id = p.community_id
            JOIN collections coll ON coll.id = p.collection_id
            JOIN project_types pt ON pt.id = p.project_type_id
            LEFT JOIN persistent_identifiers pi ON pi.project_id = p.id AND pi.identifier_type = 'handle'
            $whereClause
            ORDER BY $orderBy
            LIMIT :offset, :per_page
        ";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v);
        }
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->bindValue(':per_page', $perPage, PDO::PARAM_INT);
        $stmt->execute();
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Attach authors, advisors, keywords and main file for each item
        if (!empty($items)) {
            $projectIds = array_column($items, 'id');
            $inClause = implode(',', array_map('intval', $projectIds));

            $authorStmt = $pdo->query("SELECT project_id, full_name, is_main, student_code FROM project_authors WHERE project_id IN ($inClause) ORDER BY is_main DESC, order_num ASC");
            $authors = $authorStmt->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_ASSOC);

            $advisorStmt = $pdo->query("SELECT project_id, full_name, advisor_type FROM project_advisors WHERE project_id IN ($inClause)");
            $advisors = $advisorStmt->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_ASSOC);

            $keywordStmt = $pdo->query("SELECT project_id, keyword FROM project_keywords WHERE project_id IN ($inClause)");
            $keywords = $keywordStmt->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_COLUMN);

            $fileStmt = $pdo->query("SELECT project_id, id, original_name, file_size, mime_type, access_level FROM project_files WHERE project_id IN ($inClause) AND file_category = 'final_report'");
            $files = $fileStmt->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_ASSOC);

            $evalStmt = $pdo->query("
                SELECT ea.project_id, ea.id as assignment_id, ea.evaluator_id, ea.jury_role, ea.status as assignment_status, ea.due_date,
                       u.first_name, u.last_name, u.email
                FROM evaluation_assignments ea
                JOIN users u ON u.id = ea.evaluator_id
                WHERE ea.project_id IN ($inClause)
                ORDER BY ea.id ASC
            ");
            $evaluators = $evalStmt->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_ASSOC);

            foreach ($items as &$item) {
                self::attachAcademicData($item, false);
                $pid = $item['id'];
                $item['authors'] = $authors[$pid] ?? [];
                $item['advisors'] = $advisors[$pid] ?? [];
                $item['keywords'] = $keywords[$pid] ?? [];
                $item['evaluators'] = $evaluators[$pid] ?? [];
                $item['evaluators_count'] = count($item['evaluators']);
                $item['evaluations_count'] = count(array_filter($item['evaluators'], static fn($e) => $e['assignment_status'] === 'completed'));
                if ($publicOnly) {
                    unset($item['evaluators']);
                    $item['authors'] = array_map(static fn($author) => array_intersect_key($author, ['full_name' => 1, 'is_main' => 1]), $item['authors']);
                }
                $item['main_file'] = isset($files[$pid][0]) ? $files[$pid][0] : null;
                $item['persistent_uri'] = $item['handle_url'] ?? "http://localhost:8888/repositorio/public/handle/IAH/" . ($item['handle_identifier'] ?? $pid);
            }
        }

        return [
            'items' => $items,
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
            'last_page' => (int)ceil($total / $perPage),
        ];
    }

    public static function findById(int $id, bool $includeDetails = true): ?array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT
                p.*,
                (SELECT value FROM project_metadata WHERE project_id = p.id AND schema_element = 'iah.academic' ORDER BY id DESC LIMIT 1) AS academic_record,
                prog.name as program_name, prog.code as program_code,
                comm.name as community_name, comm.slug as community_slug,
                coll.name as collection_name, coll.slug as collection_slug,
                pt.name as project_type_name, pt.slug as project_type_slug,
                per.code as period_code,
                u.first_name as creator_first_name, u.last_name as creator_last_name,
                pi.identifier_value as handle_identifier,
                pi.target_url as handle_url
            FROM projects p
            JOIN academic_programs prog ON prog.id = p.academic_program_id
            JOIN communities comm ON comm.id = p.community_id
            JOIN collections coll ON coll.id = p.collection_id
            JOIN project_types pt ON pt.id = p.project_type_id
            LEFT JOIN academic_periods per ON per.id = p.academic_period_id
            JOIN users u ON u.id = p.created_by
            LEFT JOIN persistent_identifiers pi ON pi.project_id = p.id AND pi.identifier_type = 'handle'
            WHERE p.id = ?
            LIMIT 1
        ");
        $stmt->execute([$id]);
        $project = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$project) {
            return null;
        }

        $project['persistent_uri'] = $project['handle_url'] ?? "http://localhost:8888/repositorio/public/handle/IAH/" . ($project['handle_identifier'] ?? $project['id']);

        if ($includeDetails) {
            // Authors
            $aStmt = $pdo->prepare("SELECT * FROM project_authors WHERE project_id = ? ORDER BY is_main DESC, order_num ASC");
            $aStmt->execute([$id]);
            $project['authors'] = $aStmt->fetchAll(PDO::FETCH_ASSOC);

            // Advisors
            $advStmt = $pdo->prepare("SELECT * FROM project_advisors WHERE project_id = ?");
            $advStmt->execute([$id]);
            $project['advisors'] = $advStmt->fetchAll(PDO::FETCH_ASSOC);

            // Keywords
            $kwStmt = $pdo->prepare("SELECT * FROM project_keywords WHERE project_id = ?");
            $kwStmt->execute([$id]);
            $project['keywords'] = $kwStmt->fetchAll(PDO::FETCH_ASSOC);

            // Files
            $fStmt = $pdo->prepare("SELECT * FROM project_files WHERE project_id = ? ORDER BY current_version DESC");
            $fStmt->execute([$id]);
            $project['files'] = $fStmt->fetchAll(PDO::FETCH_ASSOC);

            // Status history
            $hStmt = $pdo->prepare("
                SELECT psh.*, u.first_name, u.last_name, u.username
                FROM project_status_history psh
                JOIN users u ON u.id = psh.user_id
                WHERE psh.project_id = ?
                ORDER BY psh.created_at ASC
            ");
            $hStmt->execute([$id]);
            $project['status_history'] = $hStmt->fetchAll(PDO::FETCH_ASSOC);

            // Observations
            $oStmt = $pdo->prepare("
                SELECT po.*, u.first_name as evaluator_first_name, u.last_name as evaluator_last_name
                FROM project_observations po
                JOIN users u ON u.id = po.evaluator_id
                WHERE po.project_id = ?
                ORDER BY po.created_at DESC
            ");
            $oStmt->execute([$id]);
            $observations = $oStmt->fetchAll(PDO::FETCH_ASSOC);

            // For each observation get responses
            foreach ($observations as &$obs) {
                $rStmt = $pdo->prepare("
                    SELECT obr.*, u.first_name, u.last_name
                    FROM observation_responses obr
                    JOIN users u ON u.id = obr.user_id
                    WHERE obr.observation_id = ?
                    ORDER BY obr.created_at ASC
                ");
                $rStmt->execute([$obs['id']]);
                $obs['responses'] = $rStmt->fetchAll(PDO::FETCH_ASSOC);
            }
            $project['observations'] = $observations;

            // Evaluations / Rubric scores
            $evalStmt = $pdo->prepare("
                SELECT ev.*, u.first_name as evaluator_first_name, u.last_name as evaluator_last_name,
                       er.title as rubric_title
                FROM evaluations ev
                JOIN users u ON u.id = ev.evaluator_id
                JOIN evaluation_rubrics er ON er.id = ev.rubric_id
                WHERE ev.project_id = ?
            ");
            $evalStmt->execute([$id]);
            $evaluations = $evalStmt->fetchAll(PDO::FETCH_ASSOC);
            foreach ($evaluations as &$ev) {
                $scStmt = $pdo->prepare("
                    SELECT es.*, ec.title as criterion_title, ec.max_points, ec.weight_percentage
                    FROM evaluation_scores es
                    JOIN evaluation_criteria ec ON ec.id = es.criterion_id
                    WHERE es.evaluation_id = ?
                ");
                $scStmt->execute([$ev['id']]);
                $ev['scores'] = $scStmt->fetchAll(PDO::FETCH_ASSOC);
            }
            $project['evaluations'] = $evaluations;

            // Jurados Evaluadores Asignados
            $eaStmt = $pdo->prepare("
                SELECT ea.*, u.first_name, u.last_name, u.email, u.dni, ev.result
                FROM evaluation_assignments ea
                JOIN users u ON u.id = ea.evaluator_id
                LEFT JOIN evaluations ev ON ev.assignment_id = ea.id
                WHERE ea.project_id = ?
                ORDER BY ea.id ASC
            ");
            $eaStmt->execute([$id]);
            $project['evaluators'] = $eaStmt->fetchAll(PDO::FETCH_ASSOC);
        }
        self::attachAcademicData($project, $includeDetails);

        return $project;
    }

    public static function findByHandle(string $handle): ?array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT project_id
            FROM persistent_identifiers
            WHERE identifier_value = ? OR identifier_value LIKE ?
            LIMIT 1
        ");
        $stmt->execute([$handle, "%$handle%"]);
        $id = $stmt->fetchColumn();

        return $id ? self::findById((int)$id) : null;
    }

    public static function incrementViews(int $projectId, string $ip): void
    {
        $pdo = Database::getConnection();
        $ipHash = hash('sha256', $ip);
        $today = date('Y-m-d');

        try {
            $stmt = $pdo->prepare("INSERT IGNORE INTO project_views (project_id, ip_hash, user_agent, view_date) VALUES (?, ?, ?, ?)");
            $stmt->execute([$projectId, $ipHash, substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255), $today]);

            $upd = $pdo->prepare("UPDATE projects SET views_count = views_count + 1 WHERE id = ?");
            $upd->execute([$projectId]);
        } catch (\Throwable) {
            // Ignore metric recording issues
        }
    }

    public static function create(array $data, int $userId): int
    {
        $pdo = Database::getConnection();
        $uuid = sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );

        // Generate Institutional Code: PROY-{YEAR}-{PROGRAM_CODE}-{SEQ}
        $year = (int)($data['execution_year'] ?? date('Y'));
        $progCode = 'IAH';
        if (!empty($data['academic_program_id'])) {
            $pStmt = $pdo->prepare("SELECT code FROM academic_programs WHERE id = ?");
            $pStmt->execute([$data['academic_program_id']]);
            $progCode = $pStmt->fetchColumn() ?: 'IAH';
        }

        // Generate unique institutional code: PROY-{YEAR}-{PROGRAM_CODE}-{SEQ}
        $checkStmt = $pdo->prepare("SELECT 1 FROM projects WHERE code = ?");
        $seq = 1;
        do {
            $code = sprintf('PROY-%d-%s-%03d', $year, $progCode, $seq);
            $checkStmt->execute([$code]);
            $exists = (bool)$checkStmt->fetchColumn();
            $seq++;
        } while ($exists);

        Database::beginTransaction();
        try {
            $stmt = $pdo->prepare("INSERT INTO projects (
                uuid, code, title, alternative_title, abstract, abstract_en,
                academic_program_id, community_id, collection_id, project_type_id, academic_period_id,
                academic_cycle, execution_year, presentation_date, status, access_level,
                license_type, usage_terms, problem_statement, justification, general_objective,
                specific_objectives, methodology, solution_description, technologies_used,
                results, institutional_impact, social_impact, beneficiaries, conclusions,
                recommendations, video_url, demo_url, repository_url, created_by
            ) VALUES (
                ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?,
                ?, ?, ?, ?,
                ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?
            )");

            $status = StateMachineService::STATE_DRAFT;

            $stmt->execute([
                $uuid,
                $code,
                $data['title'],
                $data['alternative_title'] ?? null,
                $data['abstract'] ?? '',
                $data['abstract_en'] ?? null,
                $data['academic_program_id'],
                $data['community_id'],
                $data['collection_id'],
                $data['project_type_id'],
                ($data['academic_period_id'] ?? null) ?: null,
                $data['academic_cycle'] ?? 'VI',
                $year,
                $data['presentation_date'] ?? date('Y-m-d'),
                $status,
                $data['access_level'] ?? 'public',
                $data['license_type'] ?? 'CC BY 4.0',
                $data['usage_terms'] ?? null,
                $data['problem_statement'] ?? null,
                $data['justification'] ?? null,
                $data['general_objective'] ?? null,
                $data['specific_objectives'] ?? null,
                $data['methodology'] ?? null,
                $data['solution_description'] ?? null,
                $data['technologies_used'] ?? null,
                $data['results'] ?? null,
                $data['institutional_impact'] ?? null,
                $data['social_impact'] ?? null,
                $data['beneficiaries'] ?? null,
                $data['conclusions'] ?? null,
                $data['recommendations'] ?? null,
                $data['video_url'] ?? null,
                $data['demo_url'] ?? null,
                $data['repository_url'] ?? null,
                $userId
            ]);

            $projectId = (int)$pdo->lastInsertId();

            // Insert initial status history
            $histStmt = $pdo->prepare("INSERT INTO project_status_history (project_id, user_id, previous_status, new_status, comments) VALUES (?, ?, NULL, ?, ?)");
            $histStmt->execute([$projectId, $userId, $status, 'Registro inicial del proyecto']);

            self::saveParticipants($projectId, $data);
            AuditService::log($userId, 'project.create', 'projects', (string)$projectId, null, ['code' => $code, 'title' => $data['title']]);
            Database::commit();
            return $projectId;
        } catch (\Throwable $e) {
            Database::rollBack();
            throw $e;
        }
    }

    private static function saveParticipants(int $projectId, array $data): void
    {
        $pdo = Database::getConnection();
        $record = [
            'purpose' => $data['purpose'] ?? '',
            'innovation_area' => $data['innovation_area'] ?? '',
            'programs' => [],
        ];
        foreach (AcademicPolicy::DECLARATIONS as $key) {
            $record[$key] = ($data[$key] ?? false) === true;
        }
        $aStmt = $pdo->prepare('INSERT INTO project_authors
            (project_id, user_id, is_main, full_name, dni, student_code, email, institution, order_num)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
        foreach ($data['authors'] ?? [] as $idx => $author) {
            $record['programs'][] = (int)($author['academic_program_id'] ?? $data['academic_program_id']);
            $aStmt->execute([
                $projectId, $author['user_id'] ?? null, !empty($author['is_main']) ? 1 : 0,
                trim($author['full_name']), $author['dni'] ?? null, $author['student_code'] ?? null,
                $author['email'] ?? null, $author['institution'] ?? 'IES Alto Huallaga', $idx + 1,
            ]);
        }

        $advStmt = $pdo->prepare('INSERT INTO project_advisors
            (project_id, user_id, advisor_type, full_name, dni, email, institution) VALUES (?, ?, ?, ?, ?, ?, ?)');
        foreach ($data['advisors'] ?? [] as $adv) {
            if (trim($adv['full_name'] ?? '') === '') {
                continue;
            }
            $advStmt->execute([
                $projectId, $adv['user_id'] ?? null, $adv['advisor_type'] ?? 'main', trim($adv['full_name']),
                $adv['dni'] ?? null, $adv['email'] ?? null, $adv['institution'] ?? 'IES Alto Huallaga',
            ]);
        }

        $kwStmt = $pdo->prepare("INSERT INTO project_keywords (project_id, keyword, language) VALUES (?, ?, 'es')");
        foreach ($data['keywords'] ?? [] as $kw) {
            $text = trim(is_array($kw) ? $kw['keyword'] : $kw);
            if ($text !== '') {
                $kwStmt->execute([$projectId, $text]);
            }
        }
        self::record($projectId, 'iah.academic', $record);
    }

    public static function update(int $id, array $data, int $userId): bool
    {
        $pdo = Database::getConnection();
        $fields = [];
        $params = [];

        $allowedFields = [
            'title', 'alternative_title', 'abstract', 'abstract_en',
            'academic_program_id', 'community_id', 'collection_id', 'project_type_id',
            'academic_period_id', 'academic_cycle', 'execution_year', 'presentation_date',
            'access_level', 'license_type', 'usage_terms', 'problem_statement',
            'justification', 'general_objective', 'specific_objectives', 'methodology',
            'solution_description', 'technologies_used', 'results', 'institutional_impact',
            'social_impact', 'beneficiaries', 'conclusions', 'recommendations',
            'video_url', 'demo_url', 'repository_url'
        ];

        foreach ($allowedFields as $field) {
            if (array_key_exists($field, $data)) {
                $fields[] = "$field = :$field";
                $params[$field] = $data[$field];
            }
        }

        // El controlador ya bloqueó el borrador y combinó los datos de una edición parcial.
        if (isset($params['academic_period_id']) && $params['academic_period_id'] === '') {
            $params['academic_period_id'] = null;
        }
        $params['id'] = $id;
        $sql = "UPDATE projects SET " . implode(', ', $fields) . ", updated_at = NOW() WHERE id = :id";
        $stmt = $pdo->prepare($sql);
        $res = $stmt->execute($params);

        foreach (['project_authors', 'project_advisors', 'project_keywords'] as $table) {
            Database::execute("DELETE FROM $table WHERE project_id = ?", [$id]);
        }
        Database::execute("DELETE FROM project_metadata WHERE project_id = ? AND schema_element = 'iah.academic'", [$id]);
        self::saveParticipants($id, $data);

        AuditService::log($userId, 'project.update', 'projects', (string)$id, null, ['updated_fields' => array_keys($params)]);
        return $res;
    }
}
