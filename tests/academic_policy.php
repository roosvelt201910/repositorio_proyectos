<?php

declare(strict_types=1);

use App\Services\AcademicPolicy as Policy;

require_once __DIR__ . '/../app/Services/AcademicPolicy.php';

// Ejecutar con php tests/academic_policy.php. No requiere conexión ni datos de producción.
function check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function mustReject(callable $action, string $message): void
{
    try {
        $action();
    } catch (InvalidArgumentException) {
        return;
    }
    throw new RuntimeException($message);
}

function team(array $programs): array
{
    $authors = [];
    foreach ($programs as $index => $program) {
        $authors[] = ['full_name' => 'Autor ' . $index, 'is_main' => $index === 0, 'academic_program_id' => $program];
    }
    return $authors;
}

$project = [
    'academic_program_id' => 1, 'project_type_slug' => 'innovacion-tecnologica', 'purpose' => 'titulacion',
    'title' => 'Riego', 'abstract' => 'Control de riego', 'problem_statement' => 'Consumo de agua',
    'justification' => 'Ahorro', 'solution_description' => 'Riego por demanda', 'innovation_area' => 'proceso',
    'technologies_used' => 'Sensores', 'methodology' => 'Piloto', 'results' => 'Menor consumo',
    'keywords' => ['Riego'], 'authors' => team([1, 1]),
    'advisors' => [['advisor_type' => 'main', 'full_name' => 'Docente']],
    'files' => [['file_category' => 'final_report', 'mime_type' => 'application/pdf']],
    'authorship_declared' => true, 'publication_authorized' => true, 'third_party_rights_ok' => true,
];
$errors = static fn(array $changes) => Policy::submissionErrors(array_replace($project, $changes), [1, 2]);
check(!$errors([]), 'Dos autores de un mismo programa');
check(isset($errors(['authors' => team([1, 1, 1])])['authors']), 'Tres autores del mismo programa');
check(!$errors(['authors' => team([1, 1, 2, 2])]), 'Cuatro autores en equipo multidisciplinario');
check(isset($errors(['authors' => team([1, 1, 1, 2, 2])])['authors']), 'Quinto autor');
check(isset($errors(['authors' => team([1, 1, 99])])['programs']), 'Programa no registrado');
check(isset($errors(['advisors' => []])['advisors']), 'Asesor principal obligatorio');
check(!$errors(['purpose' => 'docente', 'advisors' => [], 'authors' => team([1, 1, 1, 1, 1])]), 'Autoría docente');
check(!$errors(['purpose' => 'formativo', 'authors' => team([1, 1, 1])]), 'No imponer tope de titulación a formativos');
check(isset($errors(['purpose' => 'formativo', 'project_type_slug' => 'aplicacion-profesional'])['purpose']), 'Finalidad incompatible');
foreach (['solution_description', 'technologies_used', 'innovation_area', 'justification'] as $field) {
    check(isset($errors([$field => ''])[$field]), "Falta $field");
}
foreach (Policy::DECLARATIONS as $key) {
    check(isset($errors([$key => false])[$key]), "Falta $key");
}

$jury = [];
foreach (range(1, 6) as $id) {
    $jury[] = ['evaluator_id' => $id, 'status' => 'completed', 'result' => 'approved', 'jury_role' => 'Vocal'];
}
$three = array_slice($jury, 0, 3);
mustReject(fn() => Policy::validateCommittee($project, array_slice($jury, 0, 2)), 'Jurado insuficiente');
mustReject(fn() => Policy::validateCommittee($project, $jury), 'Sexto jurado');
mustReject(fn() => Policy::validateCommittee($project, [...$three, $three[0]]), 'Jurado duplicado');
Policy::validateCommittee($project, array_slice($jury, 0, 5));
$review = ['training_mode' => 'regular', 'eligibility_verified' => true, 'similarity' => 25, 'report_ref' => 'Ref. 1'];
Policy::validateReview($project, $three, $review);
foreach (['', -1, 25.01, null] as $value) {
    mustReject(fn() => Policy::validateReview($project, $three, ['similarity' => $value] + $review), 'Similitud no válida');
}
foreach (['dual', 'alternancia'] as $mode) {
    mustReject(fn() => Policy::validateReview($project, $three, ['training_mode' => $mode] + $review), 'Falta representante');
}
$three[2]['jury_role'] = Policy::INDUSTRY_ROLE;
Policy::validateReview($project, $three, ['training_mode' => 'dual', 'similarity' => 0] + $review);
check(Policy::decision($project, $three) === 'approved', 'Comité completo');
$three[2]['status'] = 'pending';
check(Policy::decision($project, $three) === null, 'No reutilizar dictamen de una ronda anterior');
$three[2]['status'] = 'completed';
$three[2]['result'] = 'rejected';
check(Policy::decision($project, $three) === 'observed', 'Revisión de dictámenes discrepantes');
$rubric = [['id' => 1, 'max_points' => 20, 'max_score' => 20, 'passing_score' => 14]];
mustReject(fn() => Policy::grade($rubric, [['criterion_id' => 1, 'score' => 13]], 'approved'), 'Umbral de la rúbrica');
mustReject(fn() => Policy::grade($rubric, [['criterion_id' => 2, 'score' => 20]], 'approved'), 'Criterio desconocido');
check(Policy::grade($rubric, [['criterion_id' => 1, 'score' => 14]], 'approved') === 14.0, 'Umbral inclusivo');
echo "Reglas académicas: OK\n";
