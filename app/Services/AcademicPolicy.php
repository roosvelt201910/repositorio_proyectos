<?php

declare(strict_types=1);

namespace App\Services;

use InvalidArgumentException;

/** Criterios del expediente del IES. No sustituye la expedición de títulos. */
final class AcademicPolicy
{
    public const PURPOSES = [
        'formativo' => 'Formativo',
        'titulacion' => 'Titulación · Trabajo de aplicación profesional',
        'docente' => 'Docente',
    ];
    public const AREAS = [
        'bien' => 'Bien', 'servicio' => 'Servicio', 'proceso' => 'Proceso',
        'marketing' => 'Estrategia de marketing', 'organizacion' => 'Gestión organizacional',
    ];
    public const DECLARATIONS = ['authorship_declared', 'publication_authorized', 'third_party_rights_ok'];
    public const DEGREE_TYPES = ['aplicacion-profesional', 'titulacion'];
    public const INDUSTRY_ROLE = 'Representante del sector productivo';

    /** No inferir la finalidad a partir del ciclo ni reclasificar el histórico general. */
    public static function isDegree(array $project): bool
    {
        return ($project['purpose'] ?? '') === 'titulacion'
            || in_array($project['project_type_slug'] ?? '', self::DEGREE_TYPES, true);
    }

    public static function submissionErrors(array $project, array $activePrograms): array
    {
        $errors = [];
        $purpose = $project['purpose'] ?? '';
        $degree = self::isDegree($project);
        if (!isset(self::PURPOSES[$purpose]) || ($degree && $purpose !== 'titulacion')) {
            $errors['purpose'] = $degree ? 'Seleccione titulación para el trabajo de aplicación profesional.'
                : 'Indique la finalidad del proyecto.';
        }

        // Datos mínimos del repositorio, no requisitos de licenciamiento de una EEST.
        $required = [
            'title' => 'título', 'abstract' => 'resumen', 'problem_statement' => 'problema',
            'methodology' => 'metodología', 'solution_description' => 'solución o mejora',
            'results' => 'resultados y evidencias',
        ];
        if ($degree) {
            $required['justification'] = 'justificación de la solución técnica';
        }
        if (($project['project_type_slug'] ?? '') === 'innovacion-tecnologica') {
            $required['technologies_used'] = 'tecnología nueva o disponible empleada';
            if (!isset(self::AREAS[$project['innovation_area'] ?? ''])) {
                $errors['innovation_area'] = 'Indique en qué ámbito se introduce la mejora significativa.';
            }
        }
        foreach ($required as $field => $name) {
            if (trim($project[$field] ?? '') === '') {
                $errors[$field] = "Complete el campo: $name.";
            }
        }

        $programs = [];
        $main = 0;
        $seen = [];
        foreach ($project['authors'] as $author) {
            $program = (int)($author['academic_program_id'] ?? 0);
            if (!in_array($program, $activePrograms, true)) {
                $errors['programs'] = 'Seleccione un programa de estudios activo para cada autor.';
            }
            $programs[$program] = true;
            if (!empty($author['is_main'])) {
                $main++;
                if ($program !== (int)$project['academic_program_id']) {
                    $errors['programs'] = 'El programa del autor principal debe coincidir con el del expediente.';
                }
            }
            if (trim($author['full_name']) === '') {
                $errors['authors'] = 'Complete el nombre de cada autor.';
            }
            foreach (['dni', 'student_code', 'user_id'] as $key) {
                $value = trim((string)($author[$key] ?? ''));
                if ($value !== '' && isset($seen[$key][$value])) {
                    $errors['authors'] = 'Hay autores con el mismo documento, código o cuenta.';
                }
                $seen[$key][$value] = true;
            }
        }
        if ($main !== 1) {
            $errors['authors'] = 'Registre un único autor principal.';
        }
        if ($degree && count($project['authors']) > (count($programs) > 1 ? 4 : 2)) {
            $errors['authors'] = 'Titulación: máximo dos bachilleres técnicos de un programa o cuatro en equipo multidisciplinario.';
        }
        $advisors = array_filter($project['advisors'], static fn($a) =>
            $a['advisor_type'] === 'main' && trim($a['full_name']) !== '');
        if ($purpose !== 'docente' && count($advisors) !== 1) {
            $errors['advisors'] = 'Registre un docente asesor principal de la especialidad vinculada.';
        }
        if (empty($project['keywords'])) {
            $errors['keywords'] = 'Registre al menos una palabra clave.';
        }
        if (!array_filter($project['files'], static fn($f) =>
            $f['file_category'] === 'final_report' && $f['mime_type'] === 'application/pdf')) {
            $errors['file'] = 'Adjunte el informe final en PDF antes del envío.';
        }
        foreach (self::DECLARATIONS as $key) {
            if (($project[$key] ?? false) !== true) {
                $errors[$key] = 'Confirme las tres declaraciones de autoría, difusión y derechos de terceros.';
            }
        }
        return $errors;
    }

    /** RVM 049-2022-MINEDU, anexo 1, numerales 15 y 15.2.1. Verificación documental por coordinación. */
    public static function validateReview(array $project, array $members, array $review): void
    {
        self::validateCommittee($project, $members);
        if (!self::isDegree($project)) {
            return;
        }
        if (($review['eligibility_verified'] ?? null) !== true) {
            throw new InvalidArgumentException('Verifique los grados de bachiller técnico y la vinculación del asesor y del jurado.');
        }
        $percent = $review['similarity'] ?? null;
        if (!is_numeric($percent) || $percent < 0 || $percent > 25 || !self::hasReference($review, 'report_ref')) {
            throw new InvalidArgumentException('Registre la referencia del informe de originalidad y la similitud del 0 al 25 %.');
        }
        if (!in_array($review['training_mode'] ?? '', ['regular', 'dual', 'alternancia'], true)) {
            throw new InvalidArgumentException('Indique la modalidad de formación del programa.');
        }
        if ($review['training_mode'] !== 'regular' && !in_array(self::INDUSTRY_ROLE, array_column($members, 'jury_role'), true)) {
            throw new InvalidArgumentException('Para formación dual o alternancia designe a un representante del sector productivo afín.');
        }
    }

    public static function hasReference(array $data, string $key): bool
    {
        return is_string($data[$key] ?? null) && trim($data[$key]) !== '' && strlen($data[$key]) <= 1024;
    }

    public static function validateCommittee(array $project, array $members): void
    {
        $count = count($members);
        if (self::isDegree($project) && ($count < 3 || $count > 5)) {
            throw new InvalidArgumentException('Para titulación designe de 3 a 5 integrantes del jurado.');
        }
        if (!$count || count(array_unique(array_column($members, 'evaluator_id'))) !== $count) {
            throw new InvalidArgumentException('Designe evaluadores distintos antes de la evaluación.');
        }
    }

    /** Regla del repositorio: esperar a todo el comité; una discrepancia requiere revisión. */
    public static function decision(array $project, array $members): ?string
    {
        self::validateCommittee($project, $members);
        $results = [];
        foreach ($members as $member) {
            if ($member['status'] !== 'completed' || empty($member['result'])) {
                return null;
            }
            $results[] = $member['result'];
        }
        return count(array_unique($results)) === 1 ? $results[0] : 'observed';
    }

    public static function grade(array $criteria, array $scores, string $result): float
    {
        if (!$criteria || count($criteria) !== count($scores)
            || !in_array($result, ['approved', 'observed', 'rejected'], true)) {
            throw new InvalidArgumentException('Complete la rúbrica vigente y seleccione un dictamen.');
        }
        $limits = array_column($criteria, 'max_points', 'id');
        $total = 0.0;
        foreach ($scores as $score) {
            $id = (int)($score['criterion_id'] ?? 0);
            $points = $score['score'] ?? null;
            if (!isset($limits[$id]) || !is_numeric($points) || $points < 0 || $points > $limits[$id]) {
                throw new InvalidArgumentException('Revise los criterios duplicados o puntajes fuera de rango.');
            }
            unset($limits[$id]);
            $total += round((float)$points, 2);
        }
        $total = round($total, 2);
        if ($total > $criteria[0]['max_score'] || ($result === 'approved' && $total < $criteria[0]['passing_score'])) {
            throw new InvalidArgumentException('El puntaje no corresponde al dictamen o a la escala de la rúbrica.');
        }
        return $total;
    }
}
