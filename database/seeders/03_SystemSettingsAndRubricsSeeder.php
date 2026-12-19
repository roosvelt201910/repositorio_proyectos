<?php

declare(strict_types=1);

namespace Database\Seeders;

use PDO;

class SystemSettingsAndRubricsSeeder
{
    public function run(PDO $pdo): void
    {
        // 1. Configuración Institucional
        $settings = [
            ['institution_name', 'Instituto de Educación Superior Público "Alto Huallaga"', 'general', 'Nombre oficial del instituto', 1],
            ['institution_short_name', 'IES Alto Huallaga', 'general', 'Nombre corto o acrónimo', 1],
            ['institution_location', 'Tocache, San Martín, Perú', 'general', 'Ubicación geográfica de la sede central', 1],
            ['repository_title', 'Repositorio Institucional de Proyectos de Innovación y Aplicación Tecnológica', 'general', 'Título del repositorio', 1],
            ['color_primary', '#123B6D', 'appearance', 'Azul institucional', 1],
            ['color_dark', '#092744', 'appearance', 'Azul oscuro secundario', 1],
            ['color_garnet', '#841F3D', 'appearance', 'Granate distintivo', 1],
            ['color_light_gray', '#F4F6F9', 'appearance', 'Gris claro de fondos', 1],
            ['color_approved', '#198754', 'appearance', 'Verde de aprobación', 1],
            ['logo_url', '/assets/img/logo-ies-alto-huallaga.png', 'appearance', 'Ruta del logotipo institucional', 1],
            ['banner_url', '/assets/img/banner-ies-alto-huallaga.jpg', 'appearance', 'Ruta del banner principal de cabecera', 1],
            ['contact_email', 'repositorio@iesaltohuallaga.edu.pe', 'contact', 'Correo de contacto del repositorio', 1],
            ['contact_phone', '+51 42 519230', 'contact', 'Teléfono institucional de mesa de partes', 1],
            ['contact_address', 'Av. Fernando Belaúnde Terry Km 1.5, Tocache, San Martín, Perú', 'contact', 'Dirección física de la sede', 1],
            ['contact_website', 'https://iesaltohuallaga.edu.pe', 'contact', 'Portal web institucional', 1],
            ['handle_prefix', 'IAH', 'repository', 'Prefijo de identificadores persistentes', 1],
            ['persistent_uri_base', 'http://localhost:8888/repositorio/public/handle/IAH', 'repository', 'Base de URI permanente', 1],
            ['max_file_size_mb', '50', 'storage', 'Tamaño máximo permitido por archivo en MB', 0],
            ['allowed_extensions', 'pdf,doc,docx,zip,rar,png,jpg,jpeg', 'storage', 'Extensiones de archivo autorizadas', 0],
            ['default_license', 'Creative Commons Atribución 4.0 Internacional (CC BY 4.0)', 'rights', 'Licencia por defecto', 1],
            ['maintenance_mode', '0', 'system', 'Modo de mantenimiento (1 activo, 0 inactivo)', 0],
            ['eva_integration_enabled', '0', 'integration', 'Integración activa con Entorno Virtual EVA', 0],
            ['eva_api_url', 'https://eva.iesaltohuallaga.edu.pe/api/v1', 'integration', 'URL del API del EVA institucional', 0],
            ['policy_title', 'Política del Repositorio Institucional', 'normative', 'Título visible del enlace de políticas', 1],
            ['policy_url', '/politica', 'normative', 'URL o ruta del documento de políticas del repositorio', 1],
            ['policy_content', 'Lineamientos generales de acceso abierto, preservación digital, propiedad intelectual y licenciamiento CC BY 4.0 según RVM N° 152-2025-MINEDU.', 'normative', 'Resumen o contenido de la política', 1],
            ['policy_enabled', '1', 'normative', 'Mostrar enlace de Política en la cabecera (1=Sí, 0=No)', 1],
            ['manual_title', 'Manual de Usuario y Guía de Depósito', 'normative', 'Título visible del enlace de manual', 1],
            ['manual_url', '/manual', 'normative', 'URL o ruta del manual de usuario para estudiantes, jurados y asesores', 1],
            ['manual_content', 'Guía interactiva paso a paso para el registro, metadatos, evaluación colegiada con rúbrica institucional y publicación de proyectos.', 'normative', 'Resumen del manual', 1],
            ['manual_enabled', '1', 'normative', 'Mostrar enlace de Manual en la cabecera (1=Sí, 0=No)', 1],
            ['procedure_title', 'Procedimiento del Repositorio', 'normative', 'Título visible del enlace de procedimiento', 1],
            ['procedure_url', '/procedimiento', 'normative', 'URL o ruta de la directiva y flujo de aprobación de proyectos', 1],
            ['procedure_content', 'Flujo reglamentario de 5 fases: Formulación, Dictamen de Asesor, Evaluación de Jurado, Subsanación y Publicación con Handle IESAH.', 'normative', 'Resumen del procedimiento', 1],
            ['procedure_enabled', '1', 'normative', 'Mostrar enlace de Procedimiento en la cabecera (1=Sí, 0=No)', 1],
            ['statistics_title', 'Estadísticas del Repositorio', 'normative', 'Título visible del enlace de estadísticas', 1],
            ['statistics_url', '/estadisticas', 'normative', 'URL o ruta del portal de métricas y estadísticas públicas', 1],
            ['statistics_enabled', '1', 'normative', 'Mostrar enlace de Estadísticas en la cabecera (1=Sí, 0=No)', 1],
            ['hero_bg_type', 'default', 'hero', 'Tipo de fondo del Hero (default, image, video)', 1],
            ['hero_bg_image_url', '', 'hero', 'URL de la imagen de fondo institucional del hero', 1],
            ['hero_overlay_opacity', '0.65', 'hero', 'Nivel de oscurecimiento sobre la imagen de fondo (0.1 a 0.9)', 1],
            ['hero_badge_text', 'Plataforma Académica Oficial — IES Alto Huallaga (Tocache)', 'hero', 'Texto de la insignia superior del hero', 1],
            ['hero_title', 'Repositorio Institucional de Proyectos de Innovación y Aplicación Tecnológica', 'hero', 'Título principal del banner hero', 1],
            ['hero_subtitle', 'Preservación, difusión y consulta abierta de la producción científica, tecnológica y proyectos aplicados desarrollados por estudiantes y docentes de educación superior.', 'hero', 'Subtítulo o descripción del banner hero', 1],
            ['hero_video_enabled', '0', 'hero', 'Habilitar video/presentación interactiva en el hero (1=Sí, 0=No)', 1],
            ['hero_video_url', '', 'hero', 'URL o código embed del video/presentación (YouTube, Vimeo, Canva, Prezi)', 1],
            ['hero_video_type', 'youtube', 'hero', 'Plataforma del video embebido (youtube, vimeo, canva, prezi, custom)', 1],
            ['hero_video_title', 'Presentación Institucional del Repositorio', 'hero', 'Título del video o presentación institucional', 1],
            ['hero_layout', 'split', 'hero', 'Modo de diseño del Hero (classic, split, modal)', 1]
        ];

        $stmtSet = $pdo->prepare("INSERT INTO system_settings (setting_key, setting_value, setting_group, description, is_public)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value), description=VALUES(description), is_public=VALUES(is_public)");
        foreach ($settings as $s) {
            $stmtSet->execute($s);
        }

        // 2. Rúbrica de Evaluación Académica
        $stmtRubric = $pdo->prepare("INSERT INTO evaluation_rubrics (title, description, max_score, passing_score, is_active)
            VALUES (?, ?, 20.00, 13.00, 1)");
        $stmtRubric->execute([
            'Rúbrica Institucional para Evaluación de Proyectos de Innovación y Aplicación Tecnológica',
            'Instrumento de evaluación integral según estándares del Ministerio de Educación (MINEDU) y lineamientos de titulación del IES Alto Huallaga.'
        ]);
        $rubricId = (int)$pdo->lastInsertId();

        $criteria = [
            [
                'title' => 'Pertinencia del Problema y Justificación',
                'description' => 'Evalúa la claridad del problema identificado en el entorno socioproductivo de Tocache y la pertinencia de la justificación técnica.',
                'max_points' => 4.00,
                'weight' => 20.00,
                'order' => 1,
                'levels' => json_encode([
                    ['name' => 'Excelente', 'points' => 4.0, 'desc' => 'Problema claramente delimitado con datos reales y justificación contundente.'],
                    ['name' => 'Bueno', 'points' => 3.0, 'desc' => 'Problema delimitado adecuadamente con justificación suficiente.'],
                    ['name' => 'Regular', 'points' => 2.0, 'desc' => 'Problema formulado de forma genérica o justificación débil.'],
                    ['name' => 'Deficiente', 'points' => 1.0, 'desc' => 'No se evidencia un problema real o carece de justificación.']
                ], JSON_UNESCAPED_UNICODE)
            ],
            [
                'title' => 'Rigor Metodológico y Arquitectura Técnica',
                'description' => 'Evalúa el diseño metodológico, fases de desarrollo, selección de tecnologías e instrumentos de recolección/diseño.',
                'max_points' => 5.00,
                'weight' => 25.00,
                'order' => 2,
                'levels' => json_encode([
                    ['name' => 'Excelente', 'points' => 5.0, 'desc' => 'Metodología rigurosa, arquitectura técnica sólida y coherente con el tipo de proyecto.'],
                    ['name' => 'Bueno', 'points' => 4.0, 'desc' => 'Metodología adecuada con detalles técnicos claros.'],
                    ['name' => 'Regular', 'points' => 2.5, 'desc' => 'Metodología incompleta o arquitectura técnica con inconsistencias.'],
                    ['name' => 'Deficiente', 'points' => 1.0, 'desc' => 'Metodología ausente o sin coherencia técnica.']
                ], JSON_UNESCAPED_UNICODE)
            ],
            [
                'title' => 'Nivel de Innovación y Desarrollo de la Solución',
                'description' => 'Evalúa el grado de novedad, funcionalidad y aplicación práctica de la solución tecnológica o prototipo propuesto.',
                'max_points' => 5.00,
                'weight' => 25.00,
                'order' => 3,
                'levels' => json_encode([
                    ['name' => 'Excelente', 'points' => 5.0, 'desc' => 'Solución innovadora, 100% funcional y adaptada al contexto regional.'],
                    ['name' => 'Bueno', 'points' => 4.0, 'desc' => 'Solución funcional con elementos de innovación claros.'],
                    ['name' => 'Regular', 'points' => 2.5, 'desc' => 'Solución básica con funcionalidad parcial.'],
                    ['name' => 'Deficiente', 'points' => 1.0, 'desc' => 'Prototipo no funcional o copia sin aporte propio.']
                ], JSON_UNESCAPED_UNICODE)
            ],
            [
                'title' => 'Validación, Resultados y Evidencias Prácticas',
                'description' => 'Evalúa los ensayos, pruebas de campo, métricas de rendimiento, manuales y evidencias objetivas de implementación.',
                'max_points' => 4.00,
                'weight' => 20.00,
                'order' => 4,
                'levels' => json_encode([
                    ['name' => 'Excelente', 'points' => 4.0, 'desc' => 'Pruebas rigurosas con usuarios reales, métricas claras y evidencias documentadas.'],
                    ['name' => 'Bueno', 'points' => 3.0, 'desc' => 'Pruebas realizadas con resultados verificables y evidencias suficientes.'],
                    ['name' => 'Regular', 'points' => 2.0, 'desc' => 'Validación superficial con evidencias limitadas.'],
                    ['name' => 'Deficiente', 'points' => 1.0, 'desc' => 'Sin pruebas de validación ni evidencias de funcionamiento.']
                ], JSON_UNESCAPED_UNICODE)
            ],
            [
                'title' => 'Calidad del Informe Técnico y Formato Académico',
                'description' => 'Evalúa la redacción técnica, conclusiones fundamentadas, citas bibliográficas en normas APA 7 y presentación de anexos.',
                'max_points' => 2.00,
                'weight' => 10.00,
                'order' => 5,
                'levels' => json_encode([
                    ['name' => 'Excelente', 'points' => 2.0, 'desc' => 'Redacción impecable, citas APA 7 correctas y conclusiones sólidas.'],
                    ['name' => 'Bueno', 'points' => 1.5, 'desc' => 'Buena redacción con mínimas observaciones de formato.'],
                    ['name' => 'Regular', 'points' => 1.0, 'desc' => 'Errores frecuentes de redacción o formato bibliográfico deficiente.'],
                    ['name' => 'Deficiente', 'points' => 0.5, 'desc' => 'Informe descuidado, sin estructura ni referencias apropiadas.']
                ], JSON_UNESCAPED_UNICODE)
            ]
        ];

        $stmtCrit = $pdo->prepare("INSERT INTO evaluation_criteria (rubric_id, title, description, max_points, weight_percentage, order_num, achievement_levels)
            VALUES (?, ?, ?, ?, ?, ?, ?)");
        foreach ($criteria as $c) {
            $stmtCrit->execute([$rubricId, $c['title'], $c['description'], $c['max_points'], $c['weight'], $c['order'], $c['levels']]);
        }
    }
}
