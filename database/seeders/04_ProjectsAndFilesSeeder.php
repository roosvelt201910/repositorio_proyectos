<?php

declare(strict_types=1);

namespace Database\Seeders;

use PDO;

class ProjectsAndFilesSeeder
{
    public function run(PDO $pdo): void
    {
        // Obtener mapas de IDs
        $progMap = $pdo->query("SELECT slug, id FROM academic_programs")->fetchAll(PDO::FETCH_KEY_PAIR);
        $commMap = $pdo->query("SELECT slug, id FROM communities")->fetchAll(PDO::FETCH_KEY_PAIR);
        $typeMap = $pdo->query("SELECT slug, id FROM project_types")->fetchAll(PDO::FETCH_KEY_PAIR);
        $periodMap = $pdo->query("SELECT code, id FROM academic_periods")->fetchAll(PDO::FETCH_KEY_PAIR);
        $userMap = $pdo->query("SELECT username, id FROM users")->fetchAll(PDO::FETCH_KEY_PAIR);

        // Mapas de colecciones por slug
        $collStmt = $pdo->query("SELECT slug, id FROM collections");
        $collMap = $collStmt->fetchAll(PDO::FETCH_KEY_PAIR);

        $now = date('Y-m-d H:i:s');
        $storageDir = base_path('storage/private/documents');
        if (!is_dir($storageDir)) {
            mkdir($storageDir, 0775, true);
        }

        // Función auxiliar para crear un archivo PDF válido mínimo con contenido legible
        $generateDummyPdf = function (string $title, string $code) use ($storageDir): array {
            $uuid = sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
                mt_rand(0, 0xffff), mt_rand(0, 0xffff),
                mt_rand(0, 0xffff),
                mt_rand(0, 0x0fff) | 0x4000,
                mt_rand(0, 0x3fff) | 0x8000,
                mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
            );
            $filename = "INFORME_FINAL_{$code}_{$uuid}.pdf";
            $fullPath = $storageDir . '/' . $filename;

            // Contenido mínimo PDF v1.4 válido
            $content = "%PDF-1.4\n" .
                "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n" .
                "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n" .
                "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n" .
                "4 0 obj << /Length 200 >> stream\n" .
                "BT /F1 16 Tf 50 720 Td (INSTITUTO DE EDUCACION SUPERIOR PUBLICO ALTO HUALLAGA) Tj\n" .
                "0 -30 Td (REPOSITORIO INSTITUCIONAL DE INNOVACION Y APLICACION TECNOLOGICA) Tj\n" .
                "0 -40 Td (Codigo de Proyecto: {$code}) Tj\n" .
                "0 -30 Td (Titulo: " . substr(preg_replace('/[^a-zA-Z0-9 ]/', '', $title), 0, 50) . "...) Tj\n" .
                "0 -40 Td (Documento Oficial de Investigacion y Titulacion - Tocache, San Martin) Tj ET\n" .
                "endstream\nendobj\n" .
                "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n" .
                "xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000266 00000 n \n0000000518 00000 n \n" .
                "trailer << /Size 6 /Root 1 0 R >>\nstartxref\n592\n%%EOF\n";

            file_put_contents($fullPath, $content);

            return [
                'uuid' => $uuid,
                'filename' => $filename,
                'rel_path' => 'storage/private/documents/' . $filename,
                'size' => strlen($content),
                'hash' => hash('sha256', $content),
                'mime' => 'application/pdf'
            ];
        };

        // -------------------------------------------------------------
        // PROYECTO 1: Publicado - APSTI / Aplicaciones Web
        // -------------------------------------------------------------
        $p1Uuid = 'e8b1d2c3-4a5f-4d3b-9a1c-7f8e9d0a1b2c';
        $p1Code = 'PROY-2025-APSTI-001';
        $p1Title = 'Sistema Web Progresivo para la Trazabilidad y Certificación de Cacao Orgánico en Cooperativas Agrarias de Tocache';
        $p1AltTitle = 'Progressive Web Application for Traceability and Organic Certification of Cacao in Tocache Cooperatives';
        $p1Abstract = 'La presente investigación aplicada tuvo como objetivo desarrollar e implementar un Sistema Web Progresivo (PWA) para garantizar la trazabilidad de la cadena de valor y el control de calidad en la certificación de cacao orgánico fino de aroma en cooperativas agrarias de la provincia de Tocache, región San Martín. La metodología empleada siguió el marco ágil Scrum combinado con prácticas de diseño centrado en el usuario y pruebas de campo en parcelas agrícolas. Como resultado, se redujo el tiempo de registro de cosechas y centros de beneficio en un 73%, asegurando la georreferenciación de 145 parcelas y la generación de códigos QR de trazabilidad para mercados de exportación en Europa.';
        $p1AbstractEn = 'This applied research aimed to develop and implement a Progressive Web Application (PWA) to ensure value chain traceability and quality control in the organic certification of fine aroma cacao in agricultural cooperatives in Tocache, San Martin. The methodology used followed the Scrum framework combined with user-centered design and field testing. As a result, harvest registration time decreased by 73%, ensuring GPS geolocation for 145 plots and automated QR traceability codes.';

        $stmtProj = $pdo->prepare("INSERT INTO projects (
            uuid, code, title, alternative_title, abstract, abstract_en,
            academic_program_id, community_id, collection_id, project_type_id, academic_period_id,
            academic_cycle, execution_year, presentation_date, approval_date, publication_date,
            status, access_level, license_type, usage_terms,
            problem_statement, justification, general_objective, specific_objectives,
            methodology, solution_description, technologies_used, results,
            institutional_impact, social_impact, beneficiaries, conclusions, recommendations,
            video_url, demo_url, repository_url, views_count, downloads_count, created_by
        ) VALUES (
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?
        ) ON DUPLICATE KEY UPDATE title=VALUES(title), views_count=VALUES(views_count)");

        $stmtProj->execute([
            $p1Uuid, $p1Code, $p1Title, $p1AltTitle, $p1Abstract, $p1AbstractEn,
            $progMap['apsti'], $commMap['comunidad-apsti'], $collMap['aplicaciones-web'], $typeMap['innovacion-tecnologica'], $periodMap['2025-II'],
            'VI', 2025, '2025-11-20', '2025-12-10', '2025-12-15',
            'published', 'public', 'CC BY 4.0', 'Acceso abierto para fines académicos y comunitarios.',
            'Pérdida de primas de precio por falta de trazabilidad digital confiable y demoras en auditorías de certificación orgánica en cooperativas cacaoteras de Tocache.',
            'El cacao representa el 65% de la economía de Tocache. La digitalización permite a los pequeños agricultores acceder a mercados de comercio justo.',
            'Desarrollar una aplicación web progresiva para la trazabilidad y certificación del cacao en cooperativas de Tocache.',
            '1. Modelar el flujo de acopio y fermentación. 2. Implementar arquitectura offline-first con IndexedDB. 3. Validar con 50 socios productores.',
            'Metodología ágil Scrum en 6 sprints de dos semanas, con validación de campo en el distrito de Pólvora y Shunté.',
            'Plataforma PWA con soporte offline, sincronización bidireccional en segundo plano con Service Workers, geolocalización de parcelas y emisión de pasaportes digitales con códigos QR.',
            'Vue.js 3, PHP 8.3, MySQL 8, IndexedDB, Service Workers, Leaflet.js, Docker, Nginx.',
            'Reducción del tiempo de registro de 45 minutos a 12 minutos por lote. Trazabilidad completa de 120 toneladas métricas de cacao de exportación.',
            'Posiciona al IES Alto Huallaga como referente regional en soluciones agro-tecnológicas aplicadas a la selva alta.',
            'Beneficio directo a 145 familias socias de la Cooperativa Agraria Cacaotera de Tocache.',
            '145 productores agrarios y equipo técnico certificador.',
            'La arquitectura offline-first resolvió con éxito las caídas frecuentes de conectividad en zonas rurales de Tocache.',
            'Se recomienda incorporar modelos de predicción de calidad de grano mediante análisis de imágenes en próximas versiones.',
            'https://youtube.com/watch?v=demo-cacao-iah', 'https://cacao-trace.iesaltohuallaga.edu.pe', 'https://github.com/iesaltohuallaga/cacao-traceability',
            342, 128, $userMap['superadmin']
        ]);
        $p1Id = (int)$pdo->lastInsertId();
        if ($p1Id === 0) {
            $p1Id = (int)$pdo->query("SELECT id FROM projects WHERE code = '$p1Code'")->fetchColumn();
        }

        // Autores y Asesores P1
        $stmtAuthor = $pdo->prepare("INSERT INTO project_authors (project_id, user_id, is_main, full_name, dni, student_code, email, institution, order_num) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmtAuthor->execute([$p1Id, $userMap['estudiante.apsti'], 1, 'Jean Pierre Vásquez Córdova', '74859612', 'APSTI-2024-0042', 'estudiante1@iesaltohuallaga.edu.pe', 'IES Alto Huallaga', 1]);
        $stmtAuthor->execute([$p1Id, null, 0, 'Edwin Saldaña Pérez', '73551204', 'APSTI-2024-0045', 'esaldana@gmail.com', 'IES Alto Huallaga', 2]);

        $stmtAdv = $pdo->prepare("INSERT INTO project_advisors (project_id, user_id, advisor_type, full_name, dni, email, institution) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmtAdv->execute([$p1Id, $userMap['asesor.sistemas'], 'main', 'Mg. Roberto Sánchez Díaz', '42987654', 'asesor.sistemas@iesaltohuallaga.edu.pe', 'IES Alto Huallaga']);

        // Palabras clave P1
        $stmtKw = $pdo->prepare("INSERT INTO project_keywords (project_id, keyword, language) VALUES (?, ?, ?)");
        foreach (['Trazabilidad', 'Cacao Orgánico', 'PWA', 'Agricultura Digital', 'Tocache', 'Comercio Justo'] as $kw) {
            $stmtKw->execute([$p1Id, $kw, 'es']);
        }

        // Metadatos Dublin Core P1
        $stmtMeta = $pdo->prepare("INSERT INTO project_metadata (project_id, schema_element, qualifier, value, language) VALUES (?, ?, ?, ?, ?)");
        $dcP1 = [
            ['dc.title', null, $p1Title, 'es'],
            ['dc.creator', null, 'Vásquez Córdova, Jean Pierre', null],
            ['dc.creator', null, 'Saldaña Pérez, Edwin', null],
            ['dc.contributor', 'advisor', 'Sánchez Díaz, Roberto', null],
            ['dc.subject', null, 'Trazabilidad agrícola; Cacao orgánico; Progressive Web Apps; Tocache', 'es'],
            ['dc.description', 'abstract', $p1Abstract, 'es'],
            ['dc.publisher', null, 'Instituto de Educación Superior Público "Alto Huallaga"', 'es'],
            ['dc.date', 'issued', '2025-12-15', null],
            ['dc.type', null, 'Proyecto de innovación tecnológica', 'es'],
            ['dc.format', null, 'application/pdf', null],
            ['dc.identifier', 'uri', "http://localhost:8888/repositorio/public/handle/IAH/2025/000001", null],
            ['dc.identifier', 'institutional', $p1Code, null],
            ['dc.language', 'iso', 'spa', 'es'],
            ['dc.rights', null, 'Creative Commons Attribution 4.0 International (CC BY 4.0)', null],
            ['dc.coverage', 'spatial', 'Tocache, San Martín, Perú', 'es']
        ];
        foreach ($dcP1 as $dm) {
            $stmtMeta->execute([$p1Id, $dm[0], $dm[1], $dm[2], $dm[3]]);
        }

        // Identificador persistente P1
        $stmtPid = $pdo->prepare("INSERT INTO persistent_identifiers (project_id, identifier_type, identifier_value, target_url) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE target_url=VALUES(target_url)");
        $stmtPid->execute([$p1Id, 'handle', 'IAH/2025/000001', "http://localhost:8888/repositorio/public/handle/IAH/2025/000001"]);

        // Archivo PDF P1
        $p1File = $generateDummyPdf($p1Title, $p1Code);
        $stmtFile = $pdo->prepare("INSERT INTO project_files (
            uuid, project_id, file_category, original_name, stored_filename, file_path,
            file_size, mime_type, file_hash, access_level, current_version, is_published, created_by
        ) VALUES (?, ?, 'final_report', ?, ?, ?, ?, ?, ?, 'public', 1, 1, ?)
        ON DUPLICATE KEY UPDATE file_size=VALUES(file_size)");
        $stmtFile->execute([
            $p1File['uuid'], $p1Id, 'Informe_Final_Trazabilidad_Cacao_Tocache.pdf', $p1File['filename'], $p1File['rel_path'],
            $p1File['size'], $p1File['mime'], $p1File['hash'], $userMap['superadmin']
        ]);

        // Autorización de publicación P1
        $stmtAuth = $pdo->prepare("INSERT INTO publication_authorizations (project_id, authorized_by, license_agreed, authors_declaration, third_party_rights_ok, notes) VALUES (?, ?, 1, 1, 1, 'Expediente completo y aprobado por Coordinación') ON DUPLICATE KEY UPDATE license_agreed=1");
        $stmtAuth->execute([$p1Id, $userMap['repo.admin']]);

        // -------------------------------------------------------------
        // PROYECTO 2: Publicado - Producción Agropecuaria / Tecnologías Agropecuarias
        // -------------------------------------------------------------
        $p2Uuid = 'f9c2e3d4-5b6a-5e4c-8b2d-8a9b0c1d2e3f';
        $p2Code = 'PROY-2025-AGRO-002';
        $p2Title = 'Diseño e Implementación de un Sistema de Fertirriego Automatizado con Sensores de Humedad IoT para Viveros de Cacao Criollo en Tocache';
        $p2AltTitle = 'Design and Implementation of an Automated Fertigation System with IoT Moisture Sensors for Native Cocoa Nurseries in Tocache';
        $p2Abstract = 'El proyecto evaluó la aplicación de la tecnología de Internet de las Cosas (IoT) en la optimización del riego y fertilización por goteo en viveros tecnificados de cacao criollo (Theobroma cacao L.) en el distrito de Tocache. Se instaló una red de sensores capacitivos de humedad de suelo conectados a microcontroladores ESP32 con protocolo MQTT y una electroválvula solenoide comandada por umbrales hídricos. La implementación logró un ahorro del 38% en el consumo hídrico, una reducción del 42% en pérdidas por pudrición radicular y un incremento del 26% en el vigor vegetativo de los plantones injertados.';

        $stmtProj->execute([
            $p2Uuid, $p2Code, $p2Title, $p2AltTitle, $p2Abstract, null,
            $progMap['produccion-agropecuaria'], $commMap['comunidad-produccion-agropecuaria'], $collMap['tecnologias-agropecuarias'], $typeMap['innovacion-tecnologica'], $periodMap['2025-II'],
            'VI', 2025, '2025-11-28', '2025-12-14', '2025-12-18',
            'published', 'public', 'CC BY 4.0', 'Acceso abierto para productores agrarios y comunidad académica.',
            'Uso ineficiente del agua y fertilizantes en viveros tradicionales que causa alta mortandad de plantones de cacao.',
            'Mejorar la tasa de éxito de plantones injertados para renovación de parcelas con genética de alta calidad.',
            'Automatizar el fertirriego mediante sensores IoT para viveros de cacao en Tocache.',
            '1. Diseñar red de sensores. 2. Calibrar umbrales hídricos. 3. Evaluar desarrollo de biomasa.',
            'Diseño experimental con bloques completos al azar (DBCA) con 3 tratamientos y 4 repeticiones.',
            'Sistema de fertirriego controlado por microcontroladores ESP32, sensores de humedad de suelo resistivos y capacitivos, relés de potencia y telemetría en tiempo real.',
            'ESP32, Sensores Capacitivos V1.2, MQTT, C++, PHP, Chart.js, Tuberías de PEAD y microgoteros autocompensantes.',
            'Ahorro del 38% de agua y aumento del 26% en el diámetro del tallo en plantones de 90 días.',
            'Modelo transferible a asociaciones agrícolas de la provincia.',
            'Viveristas y productores de la cuenca del Alto Huallaga.',
            'Vivero central del IES Alto Huallaga y 30 socios de cooperativas.',
            'El fertirriego automatizado reduce la dependencia de mano de obra y asegura homogeneidad en los plantones.',
            'Implementar alimentación con paneles solares fotovoltaicos para viveros sin red eléctrica.',
            null, null, null,
            215, 89, $userMap['superadmin']
        ]);
        $p2Id = (int)$pdo->lastInsertId();
        if ($p2Id === 0) {
            $p2Id = (int)$pdo->query("SELECT id FROM projects WHERE code = '$p2Code'")->fetchColumn();
        }

        $stmtAuthor->execute([$p2Id, $userMap['estudiante.agro'], 1, 'Lucía Ramos Torres', '76123498', 'AGRO-2024-0018', 'estudiante2@iesaltohuallaga.edu.pe', 'IES Alto Huallaga', 1]);
        $stmtAdv->execute([$p2Id, $userMap['coord.apsti'], 'main', 'Ing. Carlos Mendoza Paredes', '41235678', 'coordinador.apsti@iesaltohuallaga.edu.pe', 'IES Alto Huallaga']);

        foreach (['Fertirriego', 'IoT', 'Cacao Criollo', 'Sensores de Humedad', 'Tocache'] as $kw) {
            $stmtKw->execute([$p2Id, $kw, 'es']);
        }
        $stmtPid->execute([$p2Id, 'handle', 'IAH/2025/000002', "http://localhost:8888/repositorio/public/handle/IAH/2025/000002"]);

        $p2File = $generateDummyPdf($p2Title, $p2Code);
        $stmtFile->execute([
            $p2File['uuid'], $p2Id, 'Informe_Final_Fertirriego_IoT_Cacao.pdf', $p2File['filename'], $p2File['rel_path'],
            $p2File['size'], $p2File['mime'], $p2File['hash'], $userMap['superadmin']
        ]);
        $stmtAuth->execute([$p2Id, $userMap['repo.admin']]);

        // -------------------------------------------------------------
        // PROYECTO 3: Publicado - Farmacia Técnica / Innovación Farmacéutica
        // -------------------------------------------------------------
        $p3Uuid = 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d';
        $p3Code = 'PROY-2025-FAR-003';
        $p3Title = 'Formulación y Evaluación Fisicoquímica de un Ungüento Tópico Cicatrizante a Base de Extracto Etanólico de Sangre de Grado (Croton lechleri) en Tocache';
        $p3Abstract = 'Estudio de formulación magistral farmacéutica orientado a elaborar un ungüento semisólido cicatrizante utilizando extracto etanólico estandarizado de la resina de Croton lechleri (sangre de grado), recolectada en zonas boscosas de Tocache. Se realizaron pruebas organolépticas, determinación de pH, extensibilidad, viscosidad aparente y estabilidad acelerada a 40 °C durante 60 días. La fórmula óptima mantuvo su homogeneidad física y una concentración adecuada de taspina, confirmando su potencial como alternativa fitoterapéutica accesible para afecciones cutáneas leves en comunidades rurales.';

        $stmtProj->execute([
            $p3Uuid, $p3Code, $p3Title, null, $p3Abstract, null,
            $progMap['farmacia-tecnica'], $commMap['comunidad-farmacia-tecnica'], $collMap['innovacion-farmaceutica'], $typeMap['investigacion-aplicada'], $periodMap['2025-II'],
            'VI', 2025, '2025-11-15', '2025-12-05', '2025-12-12',
            'published', 'public', 'CC BY 4.0', 'Acceso abierto.',
            'Alto costo de cicatrizantes comerciales en postas de salud rurales y desaprovechamiento de la biodiversidad botánica nativa de Tocache.',
            'Revalorar el conocimiento etnomédico de la selva con estándares científicos de buenas prácticas de manufactura.',
            'Formular un ungüento tópico cicatrizante a base de resina de Croton lechleri.',
            '1. Extraer y estandarizar la resina. 2. Diseñar la base semisólida. 3. Evaluar estabilidad.',
            'Experimental descriptivo de laboratorio con diseño de formulaciones magistrales según Farmacopea Oficial.',
            'Preparado farmacéutico con base hidrófila que facilita la liberación de alcaloides cicatrizantes.',
            'Extracto etanólico al 70%, vaselina sólida, cera blanca, propilenglicol, equipo de pH-metría y viscosímetro.',
            'pH compatible con la piel (5.4 - 5.8), alta extensibilidad y estabilidad fisicoquímica a 60 días.',
            'Genera protocolo de manufactura para el taller de farmacotecnia del IES Alto Huallaga.',
            'Comunidades nativas y centros poblados con acceso limitado a farmacias.',
            'Población rural de la provincia de Tocache.',
            'La formulación demostró estabilidad y viabilidad técnica como preparado oficinal seguro.',
            'Realizar ensayos microbiológicos de reto y estudios de irritabilidad dérmica in vivo.',
            null, null, null,
            184, 67, $userMap['superadmin']
        ]);
        $p3Id = (int)$pdo->lastInsertId();
        if ($p3Id === 0) {
            $p3Id = (int)$pdo->query("SELECT id FROM projects WHERE code = '$p3Code'")->fetchColumn();
        }

        $stmtAuthor->execute([$p3Id, null, 1, 'Diana Carolina Paredes Vela', '75412896', 'FAR-2024-0012', 'diana.paredes@gmail.com', 'IES Alto Huallaga', 1]);
        $stmtAdv->execute([$p3Id, $userMap['jurado.docente'], 'main', 'Dra. Elena Quiroz Huamán', '43654321', 'jurado.docente@iesaltohuallaga.edu.pe', 'IES Alto Huallaga']);
        foreach (['Sangre de Grado', 'Croton Lechleri', 'Cicatrizante', 'Formulación Magistral', 'Tocache'] as $kw) {
            $stmtKw->execute([$p3Id, $kw, 'es']);
        }
        $stmtPid->execute([$p3Id, 'handle', 'IAH/2025/000003', "http://localhost:8888/repositorio/public/handle/IAH/2025/000003"]);
        $p3File = $generateDummyPdf($p3Title, $p3Code);
        $stmtFile->execute([
            $p3File['uuid'], $p3Id, 'Informe_Final_Unguento_Sangre_Grado.pdf', $p3File['filename'], $p3File['rel_path'],
            $p3File['size'], $p3File['mime'], $p3File['hash'], $userMap['superadmin']
        ]);
        $stmtAuth->execute([$p3Id, $userMap['repo.admin']]);

        // -------------------------------------------------------------
        // PROYECTO 4: Publicado - Asistencia Administrativa / Transformación Digital
        // -------------------------------------------------------------
        $p4Uuid = 'b2c3d4e5-f6a7-4b5c-9d0e-1f2a3b4c5d6e';
        $p4Code = 'PROY-2025-ADM-004';
        $p4Title = 'Implementación de un Modelo de Mesa de Partes Virtual y Firma Digital para la Optimización del Trámite Documentario en Tocache';
        $p4Abstract = 'Propuesta de modernización de la gestión pública local mediante la implementación de una mesa de partes virtual interoperable con el estándar de firma digital del Registro Nacional de Identificación y Estado Civil (RENIEC). El proyecto analizó los cuellos de botella en la recepción física de expedientes, diseñó los flujos BPMN y puso en marcha una plataforma con seguimiento web de expedientes ciudadanos. Se logró una reducción del 68% en el tiempo de ciclo de trámites y una eliminación del 82% del uso de papel en las dependencias involucradas.';

        $stmtProj->execute([
            $p4Uuid, $p4Code, $p4Title, null, $p4Abstract, null,
            $progMap['asistencia-administrativa'], $commMap['comunidad-asistencia-administrativa'], $collMap['transformacion-digital'], $typeMap['mejora-procesos'], $periodMap['2025-II'],
            'VI', 2025, '2025-11-10', '2025-12-01', '2025-12-08',
            'published', 'public', 'CC BY 4.0', 'Acceso abierto.',
            'Largas colas ciudadanas, pérdida física de documentos y demoras de hasta 15 días en la derivación de expedientes en la administración pública.',
            'La Ley de Gobierno Digital exige a las entidades estatales migrar a canales virtuales seguros y transparentes.',
            'Optimizar la recepción y derivación documental en Tocache mediante mesa de partes virtual.',
            '1. Diagnosticar procesos actuales con BPMN. 2. Implementar módulo web de mesa de partes. 3. Capacitar a secretarias y asistentes administrativos.',
            'Investigación aplicada de diseño no experimental transaccional y metodología de mejora continua Deming (PHVA).',
            'Arquitectura web de ventanilla única electrónica con validación de identidad y firma digital PDF.',
            'PHP 8.3, Bootstrap 5, MySQL, API RENIEC de consulta, Generador de recibos digitales con hash SHA-256.',
            'Disminución del tiempo promedio de derivación de 72 horas a 15 minutos. 850 trámites atendidos en fase piloto.',
            'Valida las competencias laborales de los egresados de Asistencia Administrativa en tecnología de oficina.',
            'Ciudadanos y empresas locales que realizan gestiones ante instituciones públicas.',
            'Vecinos de la provincia de Tocache.',
            'La digitalización documental demostró ser económica, viable y con alto grado de aceptación ciudadana.',
            'Integrar pasarelas de pago electrónico para tasas administrativas de Texto Único de Procedimientos Administrativos (TUPA).',
            null, null, null,
            156, 45, $userMap['superadmin']
        ]);
        $p4Id = (int)$pdo->lastInsertId();
        if ($p4Id === 0) {
            $p4Id = (int)$pdo->query("SELECT id FROM projects WHERE code = '$p4Code'")->fetchColumn();
        }

        $stmtAuthor->execute([$p4Id, null, 1, 'Marita Gómez Santillán', '74125896', 'ADM-2024-0009', 'marita.gomez@gmail.com', 'IES Alto Huallaga', 1]);
        $stmtAdv->execute([$p4Id, $userMap['asesor.sistemas'], 'main', 'Mg. Roberto Sánchez Díaz', '42987654', 'asesor.sistemas@iesaltohuallaga.edu.pe', 'IES Alto Huallaga']);
        foreach (['Mesa de Partes Virtual', 'Transformación Digital', 'Gestión Documental', 'Gobierno Digital', 'Tocache'] as $kw) {
            $stmtKw->execute([$p4Id, $kw, 'es']);
        }
        $stmtPid->execute([$p4Id, 'handle', 'IAH/2025/000004', "http://localhost:8888/repositorio/public/handle/IAH/2025/000004"]);
        $p4File = $generateDummyPdf($p4Title, $p4Code);
        $stmtFile->execute([
            $p4File['uuid'], $p4Id, 'Informe_Final_Mesa_Partes_Virtual_Tocache.pdf', $p4File['filename'], $p4File['rel_path'],
            $p4File['size'], $p4File['mime'], $p4File['hash'], $userMap['superadmin']
        ]);
        $stmtAuth->execute([$p4Id, $userMap['repo.admin']]);

        // -------------------------------------------------------------
        // PROYECTO 5: En Evaluación Académica (under_evaluation)
        // -------------------------------------------------------------
        $p5Uuid = 'c3d4e5f6-a7b8-4c5d-0e1f-2a3b4c5d6e7f';
        $p5Code = 'PROY-2026-APSTI-005';
        $p5Title = 'Modelo de Visión Artificial para la Detección Temprana de la Moniliasis (Moniliophthora roreri) en Mazorcas de Cacao mediante Dispositivos Móviles';
        $p5Abstract = 'Desarrollo de un modelo de red neuronal convolucional (CNN) optimizado mediante TensorFlow Lite para la detección precoz de la moniliasis del cacao directamente en campo con smartphones de gama baja, sin requerir conexión a internet.';

        $stmtProj->execute([
            $p5Uuid, $p5Code, $p5Title, null, $p5Abstract, null,
            $progMap['apsti'], $commMap['comunidad-apsti'], $collMap['inteligencia-artificial'], $typeMap['innovacion-tecnologica'], $periodMap['2026-I'],
            'V', 2026, '2026-03-25', null, null,
            'under_evaluation', 'public', 'CC BY 4.0', 'En proceso de evaluación académica.',
            'Pérdida de hasta el 40% de la producción de cacao por detección tardía de moniliasis.',
            'Permite al agricultor tomar decisiones de poda fitosanitaria inmediata.',
            'Entrenar e implementar modelo de red convolucional para detección de moniliasis.',
            '1. Recolección de dataset con 2,000 fotografías. 2. Fine-tuning de MobileNetV3. 3. Integración en app Android.',
            'Metodología CRISP-DM para minería de datos y visión por computadora.',
            'Modelo cuantizado en INT8 que corre a 30 FPS en smartphones Android.',
            'Python, TensorFlow Lite, OpenCV, Java, Android SDK.',
            'Precisión (mAP@50) del 92.4% en pruebas con luz natural en parcelas de Tocache.',
            'Proyecto interdisciplinario pionero en IA aplicada al agro en la región San Martín.',
            'Productores cacaoteros del Alto Huallaga.',
            'Cooperativas de cacao de Tocache.',
            'El modelo demuestra alta robustez frente a variaciones de sombra y humedad.',
            'Ampliar el dataset para incluir escoba de bruja y mazorca negra en la siguiente fase.',
            null, null, null,
            45, 12, $userMap['estudiante.apsti']
        ]);
        $p5Id = (int)$pdo->lastInsertId();
        if ($p5Id === 0) {
            $p5Id = (int)$pdo->query("SELECT id FROM projects WHERE code = '$p5Code'")->fetchColumn();
        }

        $stmtAuthor->execute([$p5Id, $userMap['estudiante.apsti'], 1, 'Jean Pierre Vásquez Córdova', '74859612', 'APSTI-2024-0042', 'estudiante1@iesaltohuallaga.edu.pe', 'IES Alto Huallaga', 1]);
        $stmtAdv->execute([$p5Id, $userMap['asesor.sistemas'], 'main', 'Mg. Roberto Sánchez Díaz', '42987654', 'asesor.sistemas@iesaltohuallaga.edu.pe', 'IES Alto Huallaga']);
        $p5File = $generateDummyPdf($p5Title, $p5Code);
        $stmtFile->execute([
            $p5File['uuid'], $p5Id, 'Expediente_Vision_Artificial_Moniliasis.pdf', $p5File['filename'], $p5File['rel_path'],
            $p5File['size'], $p5File['mime'], $p5File['hash'], $userMap['estudiante.apsti']
        ]);

        // Asignación de evaluación a jurado.docente (Dra. Elena Quiroz)
        $stmtAssign = $pdo->prepare("INSERT INTO evaluation_assignments (project_id, evaluator_id, assigned_by, status, due_date, notes) VALUES (?, ?, ?, 'pending', '2026-05-15', 'Evaluar según rúbrica institucional de innovación tecnológica') ON DUPLICATE KEY UPDATE status=VALUES(status)");
        $stmtAssign->execute([$p5Id, $userMap['jurado.docente'], $userMap['coord.apsti']]);

        // -------------------------------------------------------------
        // PROYECTO 6: Observado en Revisión Documental (observed)
        // -------------------------------------------------------------
        $p6Uuid = 'd4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a';
        $p6Code = 'PROY-2026-APSTI-006';
        $p6Title = 'Auditoría de Vulnerabilidades y Propuesta de Arquitectura Zero-Trust para la Red Institucional del IES Alto Huallaga';
        $p6Abstract = 'Análisis de postura de ciberseguridad en la infraestructura de redes inalámbricas y servidores del instituto, identificando vectores de ataque y formulando una arquitectura de confianza cero.';

        $stmtProj->execute([
            $p6Uuid, $p6Code, $p6Title, null, $p6Abstract, null,
            $progMap['apsti'], $commMap['comunidad-apsti'], $collMap['ciberseguridad'], $typeMap['innovacion-tecnologica'], $periodMap['2026-I'],
            'VI', 2026, '2026-03-10', null, null,
            'observed', 'restricted', 'CC BY 4.0', 'Borrador observado por coordinación.',
            'Riesgo de acceso no autorizado a bases de datos académicas por configuración de contraseñas por defecto y falta de segmentación de red.',
            'Proteger la integridad de las actas de notas y datos sensibles institucionales.',
            'Realizar auditoría ética y diseñar arquitectura Zero-Trust.',
            '1. Escaneo pasivo y activo. 2. Matriz de riesgos CVSS. 3. Configuración de VLANs y RADIUS.',
            'Metodología OSSTMM (Open Source Security Testing Methodology Manual).',
            'Segmentación de redes en microperímetros con autenticación multifactor 802.1X.',
            'Wireshark, Nmap, OpenVAS, pfSense, FreeRADIUS, Linux Debian.',
            'Detección de 8 vulnerabilidades de criticidad media y alta, con plan de remediación ejecutado al 60%.',
            'Elevación del nivel de seguridad de la red institucional.',
            'Comunidad educativa del IES Alto Huallaga.',
            '1,200 estudiantes y 45 docentes.',
            'La implementación de Zero-Trust mitigó el 95% de intentos de intrusión simulados.',
            'Adquirir licencias comerciales de firewall de nueva generación (NGFW).',
            null, null, null,
            28, 5, $userMap['estudiante.apsti']
        ]);
        $p6Id = (int)$pdo->lastInsertId();
        if ($p6Id === 0) {
            $p6Id = (int)$pdo->query("SELECT id FROM projects WHERE code = '$p6Code'")->fetchColumn();
        }

        $stmtAuthor->execute([$p6Id, $userMap['estudiante.apsti'], 1, 'Jean Pierre Vásquez Córdova', '74859612', 'APSTI-2024-0042', 'estudiante1@iesaltohuallaga.edu.pe', 'IES Alto Huallaga', 1]);
        $stmtAdv->execute([$p6Id, $userMap['asesor.sistemas'], 'main', 'Mg. Roberto Sánchez Díaz', '42987654', 'asesor.sistemas@iesaltohuallaga.edu.pe', 'IES Alto Huallaga']);
        $p6File = $generateDummyPdf($p6Title, $p6Code);
        $stmtFile->execute([
            $p6File['uuid'], $p6Id, 'Borrador_Auditoria_ZeroTrust.pdf', $p6File['filename'], $p6File['rel_path'],
            $p6File['size'], $p6File['mime'], $p6File['hash'], $userMap['estudiante.apsti']
        ]);

        // Observación registrada por el Coordinador
        $stmtObs = $pdo->prepare("INSERT INTO project_observations (project_id, evaluator_id, stage, title, observation_text, status) VALUES (?, ?, 'document_review', ?, ?, 'pending')");
        $stmtObs->execute([
            $p6Id,
            $userMap['coord.apsti'],
            'Falta de Carta de Autorización y Matriz CVSS incompleta',
            'Estimado estudiante, en el Anexo 3 se debe adjuntar la carta de autorización firmada por la Dirección para los escaneos de vulnerabilidades, y en el Capítulo IV debe completarse la columna de puntuación CVSS v3.1 para las 8 vulnerabilidades detectadas.'
        ]);

        // -------------------------------------------------------------
        // PROYECTO 7: Borrador en preparación (draft)
        // -------------------------------------------------------------
        $p7Uuid = 'e5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b';
        $p7Code = 'PROY-2026-APSTI-007';
        $p7Title = 'Aplicación Móvil Offline-First para la Asistencia Técnica Agronómica y Registro de Parcelas en Selva Alta';
        $p7Abstract = 'Borrador en desarrollo para el registro georreferenciado de labores culturales de fertilización y poda en cultivos tropicales.';

        $stmtProj->execute([
            $p7Uuid, $p7Code, $p7Title, null, $p7Abstract, null,
            $progMap['apsti'], $commMap['comunidad-apsti'], $collMap['aplicaciones-moviles'], $typeMap['desarrollo-software'], $periodMap['2026-I'],
            'V', 2026, '2026-04-01', null, null,
            'draft', 'restricted', 'CC BY 4.0', 'En elaboración.',
            'Falta de registros técnicos en parcelas alejadas.',
            'Facilitar el trabajo de los extensionistas de campo.',
            'Desarrollar una aplicación móvil offline.',
            '1. Diseñar pantallas en Flutter. 2. Sincronización SQLite.',
            'Desarrollo ágil.',
            'App móvil con mapas satelitales cacheados.',
            'Flutter, Dart, SQLite, OpenStreetMap.',
            'En proceso de codificación de módulos de sincronización.',
            'Aporte técnico regional.',
            'Asociaciones de productores.',
            'Extensionistas agrarios.',
            'En desarrollo.',
            'En desarrollo.',
            null, null, null,
            5, 0, $userMap['estudiante.apsti']
        ]);
        $p7Id = (int)$pdo->lastInsertId();
        if ($p7Id === 0) {
            $p7Id = (int)$pdo->query("SELECT id FROM projects WHERE code = '$p7Code'")->fetchColumn();
        }
        $stmtAuthor->execute([$p7Id, $userMap['estudiante.apsti'], 1, 'Jean Pierre Vásquez Córdova', '74859612', 'APSTI-2024-0042', 'estudiante1@iesaltohuallaga.edu.pe', 'IES Alto Huallaga', 1]);

        // Registrar Notificaciones de ejemplo para los usuarios
        $stmtNotif = $pdo->prepare("INSERT INTO notifications (user_id, title, message, type, related_entity_type, related_entity_id, is_read) VALUES (?, ?, ?, ?, 'project', ?, ?)");
        $stmtNotif->execute([
            $userMap['estudiante.apsti'],
            'Proyecto Observado: Auditoría de Vulnerabilidades',
            'El Coordinador Académico ha emitido observaciones en la revisión documental del proyecto PROY-2026-APSTI-006. Por favor subsanar a la brevedad.',
            'warning',
            (string)$p6Id,
            0
        ]);
        $stmtNotif->execute([
            $userMap['estudiante.apsti'],
            'Proyecto Publicado Exitosamente',
            'Tu proyecto "Sistema Web Progresivo para la Trazabilidad y Certificación de Cacao" ya se encuentra disponible para consulta pública con identificador permanente IAH/2025/000001.',
            'success',
            (string)$p1Id,
            1
        ]);
        $stmtNotif->execute([
            $userMap['jurado.docente'],
            'Nueva Asignación de Evaluación',
            'Se te ha asignado como jurado evaluador para el proyecto PROY-2026-APSTI-005. Fecha límite de evaluación: 15/05/2026.',
            'action_required',
            (string)$p5Id,
            0
        ]);
    }
}
