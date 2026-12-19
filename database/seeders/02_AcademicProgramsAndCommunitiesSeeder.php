<?php

declare(strict_types=1);

namespace Database\Seeders;

use PDO;

class AcademicProgramsAndCommunitiesSeeder
{
    public function run(PDO $pdo): void
    {
        // 1. Programas Académicos
        $programs = [
            [
                'code' => 'APSTI',
                'name' => 'Arquitectura de Plataformas y Servicios de Tecnologías de Información',
                'slug' => 'apsti',
                'description' => 'Programa orientado a la ingeniería de software, arquitectura en la nube, ciberseguridad y servicios digitales.',
                'logo_url' => '/repositorio/public/assets/img/program-apsti.svg'
            ],
            [
                'code' => 'FAR',
                'name' => 'Farmacia Técnica',
                'slug' => 'farmacia-tecnica',
                'description' => 'Programa especializado en dispensación farmacéutica, control de calidad y salud comunitaria.',
                'logo_url' => '/repositorio/public/assets/img/program-far.svg'
            ],
            [
                'code' => 'AGRO',
                'name' => 'Producción Agropecuaria',
                'slug' => 'produccion-agropecuaria',
                'description' => 'Programa enfocado en cultivos tropicales sostenibles, manejo pecuario e innovación agroindustrial en la cuenca del Alto Huallaga.',
                'logo_url' => '/repositorio/public/assets/img/program-agro.svg'
            ],
            [
                'code' => 'ADM',
                'name' => 'Asistencia Administrativa',
                'slug' => 'asistencia-administrativa',
                'description' => 'Programa centrado en la gestión documental, transformación digital de oficinas y optimización de procesos empresariales.',
                'logo_url' => '/repositorio/public/assets/img/program-adm.svg'
            ],
        ];

        $stmtProg = $pdo->prepare("INSERT INTO academic_programs (code, name, slug, description, logo_url, is_active)
            VALUES (?, ?, ?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), logo_url=VALUES(logo_url)");
        foreach ($programs as $p) {
            $stmtProg->execute([$p['code'], $p['name'], $p['slug'], $p['description'], $p['logo_url']]);
        }

        $progMap = $pdo->query("SELECT code, id FROM academic_programs")->fetchAll(PDO::FETCH_KEY_PAIR);

        // 2. Periodos Académicos
        $periods = [
            ['code' => '2026-I', 'year' => 2026, 'semester' => 1, 'start_date' => '2026-03-15', 'end_date' => '2026-07-31', 'is_current' => 1],
            ['code' => '2025-II', 'year' => 2025, 'semester' => 2, 'start_date' => '2025-08-15', 'end_date' => '2025-12-20', 'is_current' => 0],
            ['code' => '2025-I', 'year' => 2025, 'semester' => 1, 'start_date' => '2025-03-15', 'end_date' => '2025-07-30', 'is_current' => 0],
            ['code' => '2024-II', 'year' => 2024, 'semester' => 2, 'start_date' => '2024-08-15', 'end_date' => '2024-12-20', 'is_current' => 0],
        ];

        $stmtPer = $pdo->prepare("INSERT INTO academic_periods (code, year, semester, start_date, end_date, is_current)
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE is_current=VALUES(is_current)");
        foreach ($periods as $per) {
            $stmtPer->execute([$per['code'], $per['year'], $per['semester'], $per['start_date'], $per['end_date'], $per['is_current']]);
        }

        // 3. Tipos de Proyecto
        $types = [
            ['name' => 'Proyectos de innovación tecnológica', 'slug' => 'innovacion-tecnologica', 'sort_order' => 1],
            ['name' => 'Proyectos de investigación aplicada', 'slug' => 'investigacion-aplicada', 'sort_order' => 2],
            ['name' => 'Proyectos de aplicación profesional', 'slug' => 'aplicacion-profesional', 'sort_order' => 3],
            ['name' => 'Proyectos productivos', 'slug' => 'productivos', 'sort_order' => 4],
            ['name' => 'Proyectos de emprendimiento', 'slug' => 'emprendimiento', 'sort_order' => 5],
            ['name' => 'Proyectos de desarrollo de software', 'slug' => 'desarrollo-software', 'sort_order' => 6],
            ['name' => 'Proyectos de mejora de procesos', 'slug' => 'mejora-procesos', 'sort_order' => 7],
            ['name' => 'Proyectos interdisciplinarios', 'slug' => 'interdisciplinarios', 'sort_order' => 8],
            ['name' => 'Proyectos de responsabilidad social', 'slug' => 'responsabilidad-social', 'sort_order' => 9],
            ['name' => 'Proyectos de titulación', 'slug' => 'titulacion', 'sort_order' => 10],
        ];

        $stmtType = $pdo->prepare("INSERT INTO project_types (name, slug, sort_order, is_active)
            VALUES (?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE name=VALUES(name), sort_order=VALUES(sort_order)");
        foreach ($types as $t) {
            $stmtType->execute([$t['name'], $t['slug'], $t['sort_order']]);
        }

        // 4. Comunidades Académicas
        $communities = [
            [
                'prog_code' => 'APSTI',
                'name' => 'Comunidad de Arquitectura de Plataformas y TI (APSTI)',
                'slug' => 'comunidad-apsti',
                'description' => 'Proyectos tecnológicos, plataformas de software, redes, ciberseguridad e inteligencia artificial desarrollados por la comunidad de APSTI.',
                'sort' => 1,
                'collections' => [
                    ['Desarrollo de Software', 'desarrollo-de-software', 'Sistemas de información, backends, bases de datos y algoritmos computacionales.'],
                    ['Aplicaciones Web', 'aplicaciones-web', 'Portales interactivos, plataformas SaaS y aplicaciones web responsivas.'],
                    ['Aplicaciones Móviles', 'aplicaciones-moviles', 'Apps nativas e híbridas para Android y multiplataforma.'],
                    ['Redes y Telecomunicaciones', 'redes-y-telecomunicaciones', 'Diseño e implementación de infraestructura de conectividad y enlaces.'],
                    ['Ciberseguridad', 'ciberseguridad', 'Seguridad de la información, auditorías y protección de activos digitales.'],
                    ['Inteligencia Artificial', 'inteligencia-artificial', 'Modelos predictivos, visión computacional y procesamiento del lenguaje natural.'],
                    ['Infraestructura Tecnológica', 'infraestructura-tecnologica', 'Servidores, virtualización, contenedores y computación perimetral.'],
                    ['Automatización de Procesos', 'automatizacion-de-procesos', 'Robotic Process Automation (RPA), IoT e integración de flujos de trabajo.'],
                    ['Innovación Tecnológica', 'innovacion-tecnologica', 'Prototipos experimentales e innovaciones disruptivas para la región San Martín.']
                ]
            ],
            [
                'prog_code' => 'FAR',
                'name' => 'Comunidad de Farmacia Técnica',
                'slug' => 'comunidad-farmacia-tecnica',
                'description' => 'Investigaciones en fitoterapia, control de calidad farmacológico, buenas prácticas de dispensación y salud pública.',
                'sort' => 2,
                'collections' => [
                    ['Innovación Farmacéutica', 'innovacion-farmaceutica', 'Formulaciones magistrales y derivados de flora amazónica con fines terapéuticos.'],
                    ['Gestión de Establecimientos Farmacéuticos', 'gestion-establecimientos-farmaceuticos', 'Sistemas de almacenamiento, trazabilidad y buenas prácticas de oficina de farmacia.'],
                    ['Salud Comunitaria', 'salud-comunitaria', 'Intervenciones sanitarias, campañas educativas y prevención epidemiológica.'],
                    ['Control de Calidad', 'control-de-calidad', 'Evaluación organoléptica, fisicoquímica y microbiológica de productos.'],
                    ['Proyectos de Investigación Aplicada', 'investigacion-aplicada-farmacia', 'Estudios de estabilidad, interacciones y farmacovigilancia regional.']
                ]
            ],
            [
                'prog_code' => 'AGRO',
                'name' => 'Comunidad de Producción Agropecuaria',
                'slug' => 'comunidad-produccion-agropecuaria',
                'description' => 'Proyectos de investigación y desarrollo tecnológico aplicados al cacao, café, palma aceitera, ganadería y bioinsumos.',
                'sort' => 3,
                'collections' => [
                    ['Innovación Agrícola', 'innovacion-agricola', 'Técnicas de injertación, propagación clonal y manejo integrado de plagas en cacao y café.'],
                    ['Producción Pecuaria', 'produccion-pecuaria', 'Nutrición animal, ensilaje, mejoramiento genético y sanidad animal.'],
                    ['Tecnologías Agropecuarias', 'tecnologias-agropecuarias', 'Sistemas de fertirriego, sensores de humedad IoT y mecanización agrícola adaptada.'],
                    ['Sostenibilidad Ambiental', 'sostenibilidad-ambiental', 'Sistemas agroforestales, captura de carbono y biofertilización con residuos orgánicos.'],
                    ['Emprendimientos Agroindustriales', 'emprendimientos-agroindustriales', 'Transformación de derivados de cacao, néctares tropicales y valor agregado.']
                ]
            ],
            [
                'prog_code' => 'ADM',
                'name' => 'Comunidad de Asistencia Administrativa',
                'slug' => 'comunidad-asistencia-administrativa',
                'description' => 'Modernización de la gestión pública, archivos digitales, calidad en atención al ciudadano y productividad corporativa.',
                'sort' => 4,
                'collections' => [
                    ['Innovación Administrativa', 'innovacion-administrativa', 'Modelos ágiles de gestión de trámites y simplificación administrativa.'],
                    ['Gestión Documental', 'gestion-documental', 'Tablas de retención, digitalización con valor legal y archivos institucionales.'],
                    ['Transformación Digital', 'transformacion-digital', 'Cero papel, mesas de partes virtuales y flujos de trabajo electrónicos.'],
                    ['Gestión Empresarial', 'gestion-empresarial', 'Planes de negocio, control presupuestal y logística para mypes locales.'],
                    ['Emprendimiento', 'emprendimiento-administrativo', 'Modelos Canvas, incubación de servicios y estrategias de comercialización.'],
                    ['Mejora de Procesos', 'mejora-de-procesos', 'Diagramación BPMN, reingeniería de atención al usuario y manuales de procedimientos.']
                ]
            ]
        ];

        $stmtComm = $pdo->prepare("INSERT INTO communities (academic_program_id, name, slug, description, sort_order, is_active)
            VALUES (?, ?, ?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), sort_order=VALUES(sort_order)");

        $stmtColl = $pdo->prepare("INSERT INTO collections (community_id, name, slug, description, sort_order, is_active)
            VALUES (?, ?, ?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), sort_order=VALUES(sort_order)");

        foreach ($communities as $comm) {
            $progId = $progMap[$comm['prog_code']] ?? null;
            $stmtComm->execute([$progId, $comm['name'], $comm['slug'], $comm['description'], $comm['sort']]);

            $commId = (int)$pdo->lastInsertId();
            if ($commId === 0) {
                $q = $pdo->prepare("SELECT id FROM communities WHERE slug = ?");
                $q->execute([$comm['slug']]);
                $commId = (int)$q->fetchColumn();
            }

            $order = 1;
            foreach ($comm['collections'] as $coll) {
                $stmtColl->execute([$commId, $coll[0], $coll[1], $coll[2], $order++]);
            }
        }

        // 5. Líneas de Investigación Iniciales
        $lines = [
            ['APSTI', 'LTI-01', 'Desarrollo de Software y Arquitecturas Cloud'],
            ['APSTI', 'LTI-02', 'Ciberseguridad y Protección de Datos'],
            ['APSTI', 'LTI-03', 'Inteligencia Artificial y Ciencia de Datos'],
            ['FAR', 'LF-01', 'Fitoterapia y Recursos Naturales Amazónicos'],
            ['FAR', 'LF-02', 'Gestión Sanitaria y Atención Farmacéutica'],
            ['AGRO', 'LA-01', 'Sistemas Agroforestales y Cacao Sostenible'],
            ['AGRO', 'LA-02', 'Biotecnología y Producción Animal Sostenible'],
            ['ADM', 'LADM-01', 'Gobierno Digital y Gestión Documental'],
            ['ADM', 'LADM-02', 'Competitividad Empresarial e Innovación de Servicios'],
        ];

        $stmtLine = $pdo->prepare("INSERT INTO research_lines (academic_program_id, code, name, description, is_active)
            VALUES (?, ?, ?, ?, 1)");
        foreach ($lines as $l) {
            $progId = $progMap[$l[0]] ?? null;
            $stmtLine->execute([$progId, $l[1], $l[2], 'Línea de investigación oficial aprobada por IES Alto Huallaga']);
        }
    }
}
