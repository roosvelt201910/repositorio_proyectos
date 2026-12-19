<?php

declare(strict_types=1);

namespace App\Services;

use App\Services\Database;
use App\Services\AuditService;
use InvalidArgumentException;
use PDO;

class StateMachineService
{
    public const STATE_DRAFT = 'draft';
    public const STATE_SUBMITTED = 'submitted';
    public const STATE_UNDER_REVIEW = 'under_review';
    public const STATE_OBSERVED = 'observed';
    public const STATE_CORRECTED = 'corrected';
    public const STATE_UNDER_EVALUATION = 'under_evaluation';
    public const STATE_APPROVED = 'approved';
    public const STATE_REJECTED = 'rejected';
    public const STATE_SCHEDULED_PUBLICATION = 'scheduled_publication';
    public const STATE_PUBLISHED = 'published';
    public const STATE_EMBARGOED = 'embargoed';
    public const STATE_WITHDRAWN = 'withdrawn';

    /**
     * Map of allowed transitions: [CurrentState => [AllowedNextStates]]
     */
    private static array $transitions = [
        self::STATE_DRAFT => [self::STATE_SUBMITTED],
        self::STATE_SUBMITTED => [self::STATE_UNDER_REVIEW, self::STATE_UNDER_EVALUATION, self::STATE_OBSERVED, self::STATE_DRAFT],
        self::STATE_UNDER_REVIEW => [self::STATE_OBSERVED, self::STATE_UNDER_EVALUATION, self::STATE_REJECTED],
        self::STATE_OBSERVED => [self::STATE_CORRECTED],
        self::STATE_CORRECTED => [self::STATE_UNDER_REVIEW, self::STATE_UNDER_EVALUATION, self::STATE_OBSERVED],
        self::STATE_UNDER_EVALUATION => [self::STATE_APPROVED, self::STATE_OBSERVED, self::STATE_REJECTED],
        self::STATE_APPROVED => [self::STATE_SCHEDULED_PUBLICATION, self::STATE_PUBLISHED],
        self::STATE_SCHEDULED_PUBLICATION => [self::STATE_PUBLISHED, self::STATE_EMBARGOED],
        self::STATE_PUBLISHED => [self::STATE_EMBARGOED, self::STATE_WITHDRAWN],
        self::STATE_EMBARGOED => [self::STATE_PUBLISHED, self::STATE_WITHDRAWN],
        self::STATE_WITHDRAWN => [self::STATE_PUBLISHED, self::STATE_DRAFT],
        self::STATE_REJECTED => [self::STATE_DRAFT],
    ];

    public static function canTransition(string $fromState, string $toState): bool
    {
        $allowed = self::$transitions[$fromState] ?? [];
        return in_array($toState, $allowed, true);
    }

    public static function transition(
        int $projectId,
        string $newStatus,
        int $userId,
        ?string $comment = null,
        ?string $evidenceFile = null
    ): array {
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare("SELECT id, status, code, title, publication_date FROM projects WHERE id = ?");
        $stmt->execute([$projectId]);
        $project = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$project) {
            throw new InvalidArgumentException("Proyecto #$projectId no encontrado");
        }

        $currentStatus = $project['status'];

        if ($currentStatus === $newStatus) {
            return $project; // No-op
        }

        // Excepción solo para expedientes anteriores al registro académico, aún sin publicar.
        $legacyReturn = $currentStatus === self::STATE_APPROVED && $newStatus === self::STATE_OBSERVED
            && !Database::queryOne("SELECT id FROM project_metadata WHERE project_id = ? AND schema_element = 'iah.academic' LIMIT 1", [$projectId]);
        if (!$legacyReturn && !self::canTransition($currentStatus, $newStatus)) {
            throw new InvalidArgumentException(
                "Transición no permitida: no se puede cambiar de '{$currentStatus}' a '{$newStatus}'."
            );
        }

        Database::beginTransaction();
        try {
            // Update project status
            $pubDateUpdate = "";
            $params = [$newStatus, $projectId];

            if ($newStatus === self::STATE_PUBLISHED && empty($project['publication_date'])) {
                $pubDateUpdate = ", publication_date = CURDATE()";
            }

            $updStmt = $pdo->prepare("UPDATE projects SET status = ? $pubDateUpdate, updated_at = NOW() WHERE id = ?");
            $updStmt->execute($params);

            // Record status history
            $histStmt = $pdo->prepare("INSERT INTO project_status_history (
                project_id, user_id, previous_status, new_status, comments, evidence_file
            ) VALUES (?, ?, ?, ?, ?, ?)");
            $histStmt->execute([
                $projectId,
                $userId,
                $currentStatus,
                $newStatus,
                $comment,
                $evidenceFile
            ]);

            // If transitioning to published, ensure persistent identifier exists
            if ($newStatus === self::STATE_PUBLISHED) {
                self::ensurePersistentIdentifier($projectId, $project['code']);
            }

            // Audit
            AuditService::log(
                $userId,
                'project.status_transition',
                'projects',
                (string)$projectId,
                ['status' => $currentStatus],
                ['status' => $newStatus, 'comment' => $comment]
            );

            Database::commit();

            $project['status'] = $newStatus;
            return $project;
        } catch (\Throwable $e) {
            Database::rollBack();
            throw $e;
        }
    }

    private static function ensurePersistentIdentifier(int $projectId, string $code): void
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT id FROM persistent_identifiers WHERE project_id = ? AND identifier_type = 'handle'");
        $stmt->execute([$projectId]);
        if (!$stmt->fetch()) {
            $year = date('Y');
            $prefix = ConfigService::get('institution.handle_prefix', 'IAH');
            $val = sprintf('%s/%s/%06d', $prefix, $year, $projectId);
            $baseUrl = ConfigService::get('institution.persistent_uri_base', 'http://localhost:8888/repositorio/public/handle/IAH');
            $targetUrl = rtrim($baseUrl, '/') . '/' . $year . '/' . sprintf('%06d', $projectId);

            $ins = $pdo->prepare("INSERT INTO persistent_identifiers (project_id, identifier_type, identifier_value, target_url) VALUES (?, 'handle', ?, ?)");
            $ins->execute([$projectId, $val, $targetUrl]);
        }
    }

    public static function getStatusLabels(): array
    {
        return [
            self::STATE_DRAFT => ['label' => 'Borrador', 'badge' => 'secondary'],
            self::STATE_SUBMITTED => ['label' => 'Enviado', 'badge' => 'info'],
            self::STATE_UNDER_REVIEW => ['label' => 'En revisión documental', 'badge' => 'primary'],
            self::STATE_OBSERVED => ['label' => 'Observado', 'badge' => 'warning'],
            self::STATE_CORRECTED => ['label' => 'Subsanado', 'badge' => 'info'],
            self::STATE_UNDER_EVALUATION => ['label' => 'En evaluación académica', 'badge' => 'purple'],
            self::STATE_APPROVED => ['label' => 'Aprobado', 'badge' => 'success'],
            self::STATE_REJECTED => ['label' => 'Rechazado', 'badge' => 'danger'],
            self::STATE_SCHEDULED_PUBLICATION => ['label' => 'Programado para publicación', 'badge' => 'primary'],
            self::STATE_PUBLISHED => ['label' => 'Publicado', 'badge' => 'success'],
            self::STATE_EMBARGOED => ['label' => 'Embargado', 'badge' => 'dark'],
            self::STATE_WITHDRAWN => ['label' => 'Retirado del acceso público', 'badge' => 'secondary'],
        ];
    }
}
