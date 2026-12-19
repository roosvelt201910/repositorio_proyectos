<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Services\Database;
use PDO;

class CommunityRepository
{
    public static function getTree(bool $activeOnly = true): array
    {
        $pdo = Database::getConnection();
        $commWhere = $activeOnly ? "WHERE comm.is_active = 1" : "";
        $collWhere = $activeOnly ? "AND coll.is_active = 1" : "";

        // Query communities with project count
        $commSql = "
            SELECT
                comm.*,
                prog.code as program_code,
                prog.name as program_name,
                prog.logo_url as program_logo_url,
                COALESCE(NULLIF(comm.logo_image, ''), prog.logo_url) as logo_url,
                (SELECT COUNT(*) FROM projects p WHERE p.community_id = comm.id AND p.status = 'published') as projects_count
            FROM communities comm
            LEFT JOIN academic_programs prog ON prog.id = comm.academic_program_id
            $commWhere
            ORDER BY comm.sort_order ASC, comm.id ASC
        ";
        $communities = $pdo->query($commSql)->fetchAll(PDO::FETCH_ASSOC);

        // Query collections with project count
        $collSql = "
            SELECT
                coll.*,
                (SELECT COUNT(*) FROM projects p WHERE p.collection_id = coll.id AND p.status = 'published') as projects_count
            FROM collections coll
            WHERE 1=1 $collWhere
            ORDER BY coll.sort_order ASC, coll.name ASC
        ";
        $collections = $pdo->query($collSql)->fetchAll(PDO::FETCH_ASSOC);

        // Group collections by community_id
        $groupedColls = [];
        foreach ($collections as $c) {
            $groupedColls[$c['community_id']][] = $c;
        }

        foreach ($communities as &$comm) {
            $comm['collections'] = $groupedColls[$comm['id']] ?? [];
        }

        return $communities;
    }

    public static function findCommunityBySlug(string $slug): ?array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT
                comm.*,
                prog.code as program_code,
                prog.name as program_name,
                prog.logo_url as program_logo_url,
                COALESCE(NULLIF(comm.logo_image, ''), prog.logo_url) as logo_url
            FROM communities comm
            LEFT JOIN academic_programs prog ON prog.id = comm.academic_program_id
            WHERE comm.slug = ?
            LIMIT 1
        ");
        $stmt->execute([$slug]);
        $comm = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$comm) {
            return null;
        }

        // Fetch its collections
        $stmtColls = $pdo->prepare("
            SELECT coll.*, (SELECT COUNT(*) FROM projects p WHERE p.collection_id = coll.id AND p.status = 'published') as projects_count
            FROM collections coll
            WHERE coll.community_id = ? AND coll.is_active = 1
            ORDER BY coll.sort_order ASC, coll.name ASC
        ");
        $stmtColls->execute([$comm['id']]);
        $comm['collections'] = $stmtColls->fetchAll(PDO::FETCH_ASSOC);

        return $comm;
    }

    public static function findCollectionBySlug(int $communityId, string $slug): ?array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT coll.*, comm.name as community_name, comm.slug as community_slug
            FROM collections coll
            JOIN communities comm ON comm.id = coll.community_id
            WHERE coll.community_id = ? AND coll.slug = ?
            LIMIT 1
        ");
        $stmt->execute([$communityId, $slug]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public static function createCommunity(array $data): int
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("INSERT INTO communities (academic_program_id, name, slug, description, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            $data['academic_program_id'] ?? null,
            $data['name'],
            $data['slug'] ?? slugify($data['name']),
            $data['description'] ?? null,
            $data['sort_order'] ?? 0,
            $data['is_active'] ?? 1
        ]);
        return (int)$pdo->lastInsertId();
    }

    public static function createCollection(array $data): int
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("INSERT INTO collections (community_id, name, slug, description, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            $data['community_id'],
            $data['name'],
            $data['slug'] ?? slugify($data['name']),
            $data['description'] ?? null,
            $data['sort_order'] ?? 0,
            $data['is_active'] ?? 1
        ]);
        return (int)$pdo->lastInsertId();
    }
}
