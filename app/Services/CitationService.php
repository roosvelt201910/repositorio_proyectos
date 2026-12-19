<?php

declare(strict_types=1);

namespace App\Services;

class CitationService
{
    public static function formatApa7(array $project, array $authors): string
    {
        $authorStr = '';
        $authorCount = count($authors);

        if ($authorCount === 0) {
            $authorStr = 'IES Alto Huallaga.';
        } elseif ($authorCount === 1) {
            $authorStr = self::formatAuthorNameApa($authors[0]['full_name']) . '.';
        } elseif ($authorCount === 2) {
            $authorStr = self::formatAuthorNameApa($authors[0]['full_name']) . ' & ' . self::formatAuthorNameApa($authors[1]['full_name']) . '.';
        } else {
            $first = self::formatAuthorNameApa($authors[0]['full_name']);
            $authorStr = "$first et al.";
        }

        $year = $project['execution_year'] ?? date('Y');
        $title = rtrim($project['title'], '.');
        $typeName = $project['project_type_name'] ?? 'Proyecto de Aplicación Tecnológica';
        $institution = 'Instituto de Educación Superior Público "Alto Huallaga"';
        $uri = $project['persistent_uri'] ?? ($project['handle_url'] ?? '');

        return sprintf(
            '%s (%d). %s [%s, %s]. %s',
            $authorStr,
            $year,
            $title,
            $typeName,
            $institution,
            $uri
        );
    }

    public static function formatBibTex(array $project, array $authors): string
    {
        $authorList = [];
        foreach ($authors as $a) {
            $authorList[] = $a['full_name'];
        }
        $authorStr = implode(' and ', $authorList);

        $id = strtolower(preg_replace('/[^a-zA-Z0-9]/', '_', $project['code'] ?? 'iah_doc'));
        $title = addcslashes($project['title'], '{}"');
        $year = $project['execution_year'] ?? date('Y');
        $uri = $project['persistent_uri'] ?? '';

        return <<<BIBTEX
@techreport{{$id},
  author      = "{{$authorStr}}",
  title       = "{{$title}}",
  institution = {Instituto de Educación Superior Público "Alto Huallaga"},
  year        = {{$year}},
  address     = {Tocache, San Martín, Perú},
  type        = {Proyecto Institucional de Innovación},
  url         = {{$uri}}
}
BIBTEX;
    }

    public static function formatRis(array $project, array $authors): string
    {
        $lines = [];
        $lines[] = 'TY  - RPRT';
        $lines[] = 'TI  - ' . $project['title'];

        foreach ($authors as $a) {
            $lines[] = 'AU  - ' . $a['full_name'];
        }

        $lines[] = 'PY  - ' . ($project['execution_year'] ?? date('Y'));
        $lines[] = 'PB  - Instituto de Educación Superior Público "Alto Huallaga"';
        $lines[] = 'CY  - Tocache, Perú';
        $lines[] = 'AB  - ' . ($project['abstract'] ?? '');
        $lines[] = 'UR  - ' . ($project['persistent_uri'] ?? '');
        $lines[] = 'M3  - ' . ($project['code'] ?? '');
        $lines[] = 'ER  - ';

        return implode("\r\n", $lines);
    }

    private static function formatAuthorNameApa(string $fullName): string
    {
        $parts = preg_split('/\s+/', trim($fullName));
        if (count($parts) === 1) {
            return $parts[0];
        }

        // e.g. "Jean Pierre Vásquez Córdova" -> "Vásquez Córdova, J. P."
        if (count($parts) >= 3) {
            $lastNames = array_slice($parts, -2);
            $firstNames = array_slice($parts, 0, -2);
            $initials = array_map(fn($n) => mb_substr($n, 0, 1) . '.', $firstNames);
            return implode(' ', $lastNames) . ', ' . implode(' ', $initials);
        }

        // 2 parts: "Pedro Castillo" -> "Castillo, P."
        return $parts[1] . ', ' . mb_substr($parts[0], 0, 1) . '.';
    }
}
