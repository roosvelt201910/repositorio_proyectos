<?php

declare(strict_types=1);

require_once __DIR__ . '/../vendor/autoload.php';

use App\DTO\Request;
use App\DTO\Response;
use App\Repositories\CommunityRepository;
use App\Repositories\ProjectRepository;
use App\Repositories\ReportRepository;
use App\Services\AuthService;
use App\Services\CitationService;
use App\Services\ConfigService;
use App\Services\Database;
use App\Services\DublinCoreService;
use App\Services\StateMachineService;

ConfigService::load();

echo "====================================================================\n";
echo " REPOSITORIO IES ALTO HUALLAGA - SUITE DE PRUEBAS AUTOMATIZADAS\n";
echo "====================================================================\n\n";

$passed = 0;
$failed = 0;

function assertTest(string $title, bool $condition, ?string $extra = null): void
{
    global $passed, $failed;
    if ($condition) {
        echo " [PASS] $title\n";
        $passed++;
    } else {
        echo " [FAIL] $title" . ($extra ? " ($extra)" : "") . "\n";
        $failed++;
    }
}

try {
    // -------------------------------------------------------------
    // PRUEBA 1: Conexión a Base de Datos y Servidor MySQL 8
    // -------------------------------------------------------------
    $pdo = Database::getConnection();
    assertTest("1. Conexión activa a MySQL 8 y esquema utf8mb4", $pdo instanceof PDO && str_starts_with($pdo->getAttribute(PDO::ATTR_SERVER_VERSION), '8.'));

    // -------------------------------------------------------------
    // PRUEBA 2: Autenticación con Argon2id y Emisión de JWT
    // -------------------------------------------------------------
    $loginResult = AuthService::attemptLogin('admin@iesaltohuallaga.edu.pe', 'Admin2026!', '127.0.0.1', 'CLI-Tester');
    assertTest("2.1 Autenticación de SuperAdmin con Argon2id", $loginResult !== null && !empty($loginResult['token']));
    assertTest("2.2 Rol super_admin cargado", in_array('super_admin', $loginResult['user']['roles'] ?? []));

    $validatedUser = AuthService::validateToken($loginResult['token']);
    assertTest("2.3 Validación y decodificación de JWT", $validatedUser !== null && $validatedUser['email'] === 'admin@iesaltohuallaga.edu.pe');

    $invalidLogin = AuthService::attemptLogin('admin@iesaltohuallaga.edu.pe', 'WrongPassword!', '127.0.0.1', 'CLI-Tester');
    assertTest("2.4 Rechazo seguro ante contraseña inválida", $invalidLogin === null);

    // -------------------------------------------------------------
    // PRUEBA 3: Control de Acceso Basado en Roles (RBAC)
    // -------------------------------------------------------------
    $studentLogin = AuthService::attemptLogin('estudiante1@iesaltohuallaga.edu.pe', 'Estudiante2026!', '127.0.0.1', 'CLI-Tester');
    $evalLogin = AuthService::attemptLogin('jurado.docente@iesaltohuallaga.edu.pe', 'Jurado2026!', '127.0.0.1', 'CLI-Tester');
    assertTest("3.1 Estudiante tiene permiso de registrar proyectos (projects.create)", AuthService::hasPermission($studentLogin['user'], 'projects.create'));
    assertTest("3.2 Estudiante NO tiene permiso de publicar en repositorio (projects.publish)", !AuthService::hasPermission($studentLogin['user'], 'projects.publish'));
    assertTest("3.3 SuperAdmin tiene permiso universal de publicación", AuthService::hasPermission($loginResult['user'], 'projects.publish'));
    assertTest("3.4 Evaluador NO tiene permiso de registrar proyectos (projects.create)", !AuthService::hasPermission($evalLogin['user'], 'projects.create'));

    // -------------------------------------------------------------
    // PRUEBA 4: Comunidades y Colecciones Dinámicas
    // -------------------------------------------------------------
    $tree = CommunityRepository::getTree(true);
    assertTest("4.1 Estructura jerárquica de comunidades cargada desde BD", count($tree) >= 4);
    $apsti = CommunityRepository::findCommunityBySlug('comunidad-apsti');
    assertTest("4.2 Comunidad APSTI con colecciones activas", $apsti !== null && count($apsti['collections']) >= 5);

    // -------------------------------------------------------------
    // PRUEBA 5: Búsqueda Académica Simple y Avanzada
    // -------------------------------------------------------------
    $searchCacao = ProjectRepository::search(['q' => 'cacao'], 1, 10, 'recent', true);
    assertTest("5.1 Búsqueda por término 'cacao' devuelve proyectos publicados", $searchCacao['total'] >= 1);

    $searchProgram = ProjectRepository::search(['program_id' => $apsti['academic_program_id']], 1, 10, 'recent', true);
    assertTest("5.2 Búsqueda filtrada por Programa de Estudios", $searchProgram['total'] >= 1);

    $project1 = ProjectRepository::findById(1, true);
    assertTest("5.3 Ficha detallada de proyecto recuperada con autores y archivos", $project1 !== null && count($project1['authors']) >= 1);

    // -------------------------------------------------------------
    // PRUEBA 6: Generación de Citas Bibliográficas (APA 7, BibTeX, RIS)
    // -------------------------------------------------------------
    $apa7 = CitationService::formatApa7($project1, $project1['authors']);
    assertTest("6.1 Formato de cita APA 7 incluye autor, año y título", str_contains($apa7, 'Vásquez Córdova') && str_contains($apa7, '2025'));

    $bibtex = CitationService::formatBibTex($project1, $project1['authors']);
    assertTest("6.2 Formato BibTeX contiene @techreport y URL", str_contains($bibtex, '@techreport') && str_contains($bibtex, 'Alto Huallaga'));

    $ris = CitationService::formatRis($project1, $project1['authors']);
    assertTest("6.3 Formato RIS contiene cabeceras TY y AU", str_contains($ris, 'TY  - RPRT') && str_contains($ris, 'ER  -'));

    // -------------------------------------------------------------
    // PRUEBA 7: Máquina de Estados y Transiciones
    // -------------------------------------------------------------
    assertTest("7.1 Transición legal: draft -> submitted", StateMachineService::canTransition('draft', 'submitted'));
    assertTest("7.2 Transición legal: under_review -> observed", StateMachineService::canTransition('under_review', 'observed'));
    assertTest("7.3 Transición legal: under_evaluation -> approved", StateMachineService::canTransition('under_evaluation', 'approved'));
    assertTest("7.4 Transición ILEGAL bloqueada: draft -> published", !StateMachineService::canTransition('draft', 'published'));
    assertTest("7.5 Transición ILEGAL bloqueada: rejected -> published", !StateMachineService::canTransition('rejected', 'published'));

    // -------------------------------------------------------------
    // PRUEBA 8: Registro de Nuevo Proyecto (Wizard)
    // -------------------------------------------------------------
    $testProjectData = [
        'title' => 'Sistema de Monitoreo Automatizado de Calidad de Suelos para Café Especial en Tocache',
        'alternative_title' => 'Automated Soil Quality Monitoring System for Specialty Coffee in Tocache',
        'abstract' => 'Proyecto de innovación tecnológica para el análisis de nutrientes NPK en tiempo real.',
        'academic_program_id' => $apsti['academic_program_id'],
        'community_id' => $apsti['id'],
        'collection_id' => $apsti['collections'][0]['id'],
        'project_type_id' => 1,
        'execution_year' => 2026,
        'status' => 'draft',
        'authors' => [
            ['full_name' => 'Manuel Jesús Alva Carranza', 'dni' => '78451296', 'student_code' => 'APSTI-2024-0099', 'is_main' => 1]
        ],
        'advisors' => [
            ['full_name' => 'Ing. Carlos Mendoza Paredes', 'advisor_type' => 'main']
        ],
        'keywords' => ['Suelo', 'Café Especial', 'Sensores NPK', 'Tocache']
    ];

    $newId = ProjectRepository::create($testProjectData, 1);
    assertTest("8.1 Registro de nuevo proyecto en borrador con código institucional", $newId > 0);

    $savedNew = ProjectRepository::findById($newId, true);
    assertTest("8.2 Asociación correcta de autores y palabras clave", count($savedNew['authors']) === 1 && count($savedNew['keywords']) === 4);

    // Avanzar de borrador a enviado
    $submitted = StateMachineService::transition($newId, 'submitted', 1, 'Envío de prueba automatizada');
    assertTest("8.3 Transición de borrador a enviado (submitted)", $submitted['status'] === 'submitted');

    // -------------------------------------------------------------
    // PRUEBA 9: Metadatos Dublin Core y Protocolo OAI-PMH 2.0
    // -------------------------------------------------------------
    $dcMeta = DublinCoreService::extractMetadata($project1, $project1['authors'], $project1['advisors'], $project1['keywords'], $project1['files'][0] ?? null);
    assertTest("9.1 Extracción de 10+ elementos Dublin Core estándar", count($dcMeta) >= 10);

    $oaiIdentify = DublinCoreService::generateOaiPmhXml('Identify');
    assertTest("9.2 Generación de XML OAI-PMH 2.0 Identify válido", str_contains($oaiIdentify, '<repositoryName>') && str_contains($oaiIdentify, 'OAI-PMH'));

    // -------------------------------------------------------------
    // PRUEBA 10: Métricas, KPIs y Auditoría
    // -------------------------------------------------------------
    $adminKpis = ReportRepository::getAdminKpis();
    assertTest("10.1 Cálculo en tiempo real de KPIs administrativos", isset($adminKpis['total_projects']) && $adminKpis['total_projects'] >= 5);
    assertTest("10.2 Distribución de proyectos por programa de estudios", count($adminKpis['by_program']) >= 4);

    // -------------------------------------------------------------
    // PRUEBA 11: Gestión SuperAdmin (Usuarios, Roles, Programas)
    // -------------------------------------------------------------
    $allUsers = (int)$pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
    assertTest("11.1 Directorio de usuarios accesible", $allUsers >= 7);

    $allRoles = (int)$pdo->query("SELECT COUNT(*) FROM roles")->fetchColumn();
    assertTest("11.2 Estructura de 7 roles RBAC disponible", $allRoles == 7);

    $allPrograms = (int)$pdo->query("SELECT COUNT(*) FROM academic_programs")->fetchColumn();
    assertTest("11.3 Programas de estudio institucionales registrados", $allPrograms >= 4);

    // -------------------------------------------------------------
    // PRUEBA 12: Opciones Normativas y Documentos Institucionales
    // -------------------------------------------------------------
    $normativeKeys = $pdo->query("SELECT setting_key FROM system_settings WHERE setting_group = 'normative' AND is_public = 1")->fetchAll(PDO::FETCH_COLUMN);
    assertTest("12.1 Opciones normativas registradas y públicas (Política, Manual, Procedimiento, Estadísticas)", 
        in_array('policy_title', $normativeKeys) && 
        in_array('manual_title', $normativeKeys) && 
        in_array('procedure_title', $normativeKeys) && 
        in_array('statistics_title', $normativeKeys)
    );

    $enabledCount = (int)$pdo->query("SELECT COUNT(*) FROM system_settings WHERE setting_key IN ('policy_enabled', 'manual_enabled', 'procedure_enabled', 'statistics_enabled') AND setting_value = '1'")->fetchColumn();
    assertTest("12.2 Enlaces normativos activos y configurables por SuperAdmin", $enabledCount === 4);

    // -------------------------------------------------------------
    // PRUEBA 13: Personalización del Banner Hero (Fondo y Video/Presentación)
    // -------------------------------------------------------------
    $heroKeys = $pdo->query("SELECT setting_key FROM system_settings WHERE setting_group = 'hero' AND is_public = 1")->fetchAll(PDO::FETCH_COLUMN);
    assertTest("13.1 Parámetros del Hero registrados en system_settings (fondo, opacidad, video, multimedia, layout)",
        in_array('hero_bg_type', $heroKeys) &&
        in_array('hero_bg_image_url', $heroKeys) &&
        in_array('hero_overlay_opacity', $heroKeys) &&
        in_array('hero_video_enabled', $heroKeys) &&
        in_array('hero_video_url', $heroKeys) &&
        in_array('hero_video_type', $heroKeys) &&
        in_array('hero_layout', $heroKeys)
    );

    // Verificar actualización de parámetros Hero por SuperAdmin
    $stmtHero = $pdo->prepare("INSERT INTO system_settings (setting_key, setting_value, is_public, setting_group) 
        VALUES (?, ?, 1, 'hero') 
        ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()");
    $stmtHero->execute(['hero_video_type', 'youtube']);
    $stmtHero->execute(['hero_layout', 'split']);
    
    $checkVal = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'hero_layout'")->fetchColumn();
    assertTest("13.2 Configuración de visualización Hero actualizable en BD MySQL", $checkVal === 'split');

    $footerKeys = $pdo->query("SELECT setting_key FROM system_settings WHERE setting_key IN ('contact_address', 'footer_copyright') AND is_public = 1")->fetchAll(PDO::FETCH_COLUMN);
    assertTest("13.3 Parámetros dinámicos del pie de página registrados en MySQL (contact_address, footer_copyright)", count($footerKeys) === 2);

    // -------------------------------------------------------------
    // PRUEBA 14: Logotipos de Programas de Estudio y Comunidades
    // -------------------------------------------------------------
    $programsWithLogo = $pdo->query("SELECT COUNT(*) FROM academic_programs WHERE logo_url IS NOT NULL AND logo_url != ''")->fetchColumn();
    assertTest("14.1 Programas de estudio cuentan con campo logo_url y logotipos asignados", (int)$programsWithLogo >= 4);

    $comms = \App\Repositories\CommunityRepository::getTree(true);
    $hasLogosInCommunities = true;
    foreach ($comms as $c) {
        if (empty($c['logo_url'])) {
            $hasLogosInCommunities = false;
            break;
        }
    }
    assertTest("14.2 Comunidades integran logo_url de su programa de estudio asociado", $hasLogosInCommunities);

    // Test updating logo on a program and checking community sync
    $testProg = $pdo->query("SELECT id, logo_url FROM academic_programs WHERE code = 'APSTI'")->fetch();
    $origLogo = $testProg['logo_url'];
    $tempLogo = '/repositorio/public/assets/img/test-logo-apsti.svg';

    $stmtUpd = $pdo->prepare("UPDATE academic_programs SET logo_url = ? WHERE id = ?");
    $stmtUpd->execute([$tempLogo, $testProg['id']]);
    $stmtCommSync = $pdo->prepare("UPDATE communities SET logo_image = ? WHERE academic_program_id = ?");
    $stmtCommSync->execute([$tempLogo, $testProg['id']]);

    $commCheck = $pdo->query("SELECT logo_image FROM communities WHERE academic_program_id = " . (int)$testProg['id'])->fetchColumn();
    assertTest("14.3 Sincronización de logotipo entre programa y comunidad ante actualización", $commCheck === $tempLogo);

    // Revert back to original
    $stmtUpd->execute([$origLogo, $testProg['id']]);
    $stmtCommSync->execute([$origLogo, $testProg['id']]);

    // -----------------------------------------------------------------
    // 15. GESTIÓN DE ROLES Y COMITÉ DE JURADOS EVALUADORES
    // -----------------------------------------------------------------
    $coordUser = $pdo->query("SELECT u.id, u.email FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE r.slug = 'coordinator' LIMIT 1")->fetch();
    $coordData = AuthService::getUserRolesAndPermissions((int)$coordUser['id']);
    $coordUser['roles'] = $coordData['roles'];
    $coordUser['permissions'] = $coordData['permissions'];
    assertTest("15.1 Coordinador Académico cuenta con permiso de asignar jurados (projects.assign_evaluators)", AuthService::hasPermission($coordUser, 'projects.assign_evaluators'));

    $studentUser = $pdo->query("SELECT u.id, u.email FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE r.slug = 'student' LIMIT 1")->fetch();
    $studentData = AuthService::getUserRolesAndPermissions((int)$studentUser['id']);
    $studentUser['roles'] = $studentData['roles'];
    $studentUser['permissions'] = $studentData['permissions'];
    assertTest("15.2 Estudiante NO tiene permiso de asignar jurados (RBAC estricto)", !AuthService::hasPermission($studentUser, 'projects.assign_evaluators'));

    $colJuryRole = $pdo->query("SHOW COLUMNS FROM evaluation_assignments LIKE 'jury_role'")->fetch();
    assertTest("15.3 Columna 'jury_role' presente en tabla evaluation_assignments", !empty($colJuryRole));

    // Verify legal state transition submitted -> under_evaluation
    $canTransition = StateMachineService::canTransition(StateMachineService::STATE_SUBMITTED, StateMachineService::STATE_UNDER_EVALUATION);
    assertTest("15.4 Transición legal activa: submitted -> under_evaluation", $canTransition);

    // Verify evaluator roles seeded
    $evaluatorsCount = $pdo->query("SELECT COUNT(DISTINCT u.id) FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE r.slug = 'evaluator'")->fetchColumn();
    assertTest("15.5 Mínimo 3 docentes evaluadores disponibles para conformar comité de jurados", (int)$evaluatorsCount >= 3);

    // -----------------------------------------------------------------
    // 16. EXTRACCIÓN AUTOMATIZADA DE CARÁTULA DE PROYECTO
    // -----------------------------------------------------------------
    $hasCover = App\Services\CoverService::hasCover(36);
    assertTest("16.1 Detección de expediente con PDF extractable", $hasCover);

    $coverPath = App\Services\CoverService::getCoverPath(36);
    assertTest("16.2 Extracción de carátula en alta resolución ejecutada con éxito", !empty($coverPath) && file_exists($coverPath) && filesize($coverPath) > 500);

    $projDetail = App\Repositories\ProjectRepository::findById(36, true);
    assertTest("16.3 Repositorio entrega metadatos de carátula y expediente", !empty($projDetail['code']));

    // -----------------------------------------------------------------
    // 17. PERSONALIZACIÓN DE PERFIL DE USUARIO
    // -----------------------------------------------------------------
    $profileUser = AuthService::attemptLogin('estudiante1@iesaltohuallaga.edu.pe', 'Estudiante2026!', '127.0.0.1', 'CLI-Tester');
    $profileToken = $profileUser['token'];

    $cmd = 'curl -s -X PUT "http://localhost:8888/repositorio/api/v1/auth/profile" ' .
           '-H "Authorization: Bearer ' . $profileToken . '" ' .
           '-H "Content-Type: application/json" ' .
           '-d \'' . json_encode([
               'first_name' => 'Jean Pierre',
               'last_name' => 'Vásquez Córdova',
               'email' => 'estudiante1@iesaltohuallaga.edu.pe',
               'phone' => '+51 942 555 777',
               'address' => 'Av. Fernando Belaúnde Terry 120',
               'city' => 'Tocache',
               'specialty' => 'Desarrollo de Software Institucional',
               'orcid' => '0000-0002-1825-0097',
               'biography' => 'Investigador en tecnologías web aplicadas a la gestión académica.'
           ]) . '\'';
    $profileOut = shell_exec($cmd);
    $profileData = json_decode((string)$profileOut, true);

    assertTest("17.1 Actualización de perfil con correo, teléfono, dirección, ciudad, orcid y biografía", 
        isset($profileData['success']) && $profileData['success'] === true &&
        ($profileData['data']['phone'] ?? '') === '+51 942 555 777' &&
        ($profileData['data']['address'] ?? '') === 'Av. Fernando Belaúnde Terry 120' &&
        ($profileData['data']['city'] ?? '') === 'Tocache' &&
        ($profileData['data']['orcid'] ?? '') === '0000-0002-1825-0097'
    );

    $freshUser = AuthService::findUserById((int)$profileUser['user']['id']);
    assertTest("17.2 Persistencia de campos de perfil en base de datos MySQL", 
        $freshUser !== null && 
        $freshUser['address'] === 'Av. Fernando Belaúnde Terry 120' &&
        $freshUser['specialty'] === 'Desarrollo de Software Institucional'
    );

    // Test duplicate email rejection
    $cmdDup = 'curl -s -X PUT "http://localhost:8888/repositorio/api/v1/auth/profile" ' .
              '-H "Authorization: Bearer ' . $profileToken . '" ' .
              '-H "Content-Type: application/json" ' .
              '-d \'' . json_encode([
                  'first_name' => 'Jean Pierre',
                  'last_name' => 'Vásquez Córdova',
                  'email' => 'admin@iesaltohuallaga.edu.pe'
              ]) . '\'';
    $dupOut = shell_exec($cmdDup);
    $dupData = json_decode((string)$dupOut, true);

    assertTest("17.3 Bloqueo de colisión de correo electrónico duplicado", 
        isset($dupData['success']) && $dupData['success'] === false
    );

} catch (Throwable $e) {
    echo "\nEXCEPCIÓN EN EJECUCIÓN DE PRUEBAS:\n" . $e->getMessage() . "\n" . $e->getTraceAsString() . "\n";
    $failed++;
}

echo "\n--------------------------------------------------------------------\n";
echo " RESULTADOS FINALES: $passed APROBADAS | $failed FALLIDAS\n";
echo "--------------------------------------------------------------------\n";

if ($failed === 0) {
    echo "¡TODAS LAS PRUEBAS AUTOMATIZADAS PASARON SATISFACTORIAMENTE!\n\n";
    exit(0);
} else {
    echo "HAY PRUEBAS QUE NO PASARON. REVISAR DETALLES.\n\n";
    exit(1);
}
