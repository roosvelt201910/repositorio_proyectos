import apiClient from '../api.js';

export default {
    name: 'ProcedureView',
    setup() {
        const { ref, inject } = Vue;
        const publicSettings = inject('publicSettings', ref({}));

        const isPdf = (url) => {
            return url && (url.toLowerCase().endsWith('.pdf') || url.includes('/docs/'));
        };

        return {
            publicSettings,
            isPdf
        };
    },
    template: `
        <div class="procedure-view py-5 bg-light">
            <div class="container" style="max-width: 1050px;">
                <!-- BREADCRUMB -->
                <nav aria-label="breadcrumb" class="mb-4">
                    <ol class="breadcrumb small">
                        <li class="breadcrumb-item"><router-link to="/" class="text-decoration-none">Inicio</router-link></li>
                        <li class="breadcrumb-item active" aria-current="page">Procedimiento del Repositorio</li>
                    </ol>
                </nav>

                <!-- HEADER CARD -->
                <div class="card border-0 shadow-sm rounded-4 p-4 p-md-5 mb-4 bg-white">
                    <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 border-bottom pb-4 mb-4">
                        <div class="d-flex align-items-center gap-3">
                            <div class="rounded-4 bg-success bg-opacity-10 text-success p-3 d-flex align-items-center justify-content-center" style="width: 64px; height: 64px;">
                                <i class="bi bi-diagram-3 fs-2"></i>
                            </div>
                            <div>
                                <span class="badge bg-iah-primary mb-1">Flujo Reglamentario Oficial</span>
                                <h2 class="fw-bold text-iah-primary mb-1">
                                    {{ publicSettings.procedure_title || 'Procedimiento del Repositorio Institucional' }}
                                </h2>
                                <p class="text-muted small mb-0">
                                    Proceso integral desde la formulación, dictamen y evaluación hasta la publicación definitiva con Handle IESAH
                                </p>
                            </div>
                        </div>

                        <div v-if="publicSettings.procedure_url && isPdf(publicSettings.procedure_url)" class="d-flex gap-2">
                            <a :href="publicSettings.procedure_url" target="_blank" class="btn btn-iah-primary rounded-pill px-4 fw-semibold shadow-sm">
                                <i class="bi bi-file-earmark-pdf me-1"></i> Descargar Directiva (PDF)
                            </a>
                        </div>
                    </div>

                    <!-- SUMMARY -->
                    <div class="alert alert-success bg-opacity-10 border-0 rounded-3 p-3 mb-4 text-dark">
                        <i class="bi bi-check-circle-fill text-success me-2"></i>
                        {{ publicSettings.procedure_content || 'Conoce el flujo reglamentario de 5 etapas para la presentación, dictamen de asesor, evaluación colegiada de jurado, subsanación y publicación oficial en el repositorio institucional.' }}
                    </div>

                    <!-- EMBEDDED PDF VIEWER IF AVAILABLE -->
                    <div v-if="publicSettings.procedure_url && isPdf(publicSettings.procedure_url)" class="mb-5">
                        <h5 class="fw-bold text-iah-primary mb-3">
                            <i class="bi bi-file-pdf me-2 text-danger"></i> Directiva de Procedimiento Oficial (PDF)
                        </h5>
                        <div class="border rounded-4 overflow-hidden shadow-sm" style="height: 600px; background: #525659;">
                            <iframe :src="publicSettings.procedure_url" class="w-100 h-100 border-0" title="Procedimiento Oficial PDF"></iframe>
                        </div>
                    </div>

                    <!-- 5-PHASE INTERACTIVE WORKFLOW -->
                    <h4 class="fw-bold text-iah-primary mb-4">Etapas del Procedimiento</h4>

                    <div class="workflow-timeline position-relative ps-4 border-start border-3 border-primary border-opacity-25 ms-3">
                        <!-- ETAPA 1 -->
                        <div class="timeline-step mb-5 position-relative">
                            <span class="position-absolute translate-middle-x rounded-circle bg-iah-primary text-white d-flex align-items-center justify-content-center shadow-sm" style="left: -32px; width: 36px; height: 36px; font-weight: bold;">
                                1
                            </span>
                            <div class="card p-4 border-0 shadow-sm rounded-4 bg-light">
                                <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                    <h5 class="fw-bold text-iah-primary mb-0">Formulación y Registro del Proyecto</h5>
                                    <span class="badge bg-secondary">Plazo: Durante el periodo lectivo final</span>
                                </div>
                                <p class="small text-muted mb-2">
                                    El estudiante o equipo de egresados (máximo 3 autores según normativa) registra su proyecto de innovación o aplicación tecnológica en la plataforma mediante el asistente guiado:
                                </p>
                                <ul class="small text-muted mb-0">
                                    <li>Datos generales: Título, resumen, palabras clave, línea de investigación y programa de estudios.</li>
                                    <li>Carga del documento completo en formato PDF/A estructurado.</li>
                                    <li>Declaración jurada de autoría y aceptación de licencia abierta <strong>CC BY 4.0</strong>.</li>
                                </ul>
                            </div>
                        </div>

                        <!-- ETAPA 2 -->
                        <div class="timeline-step mb-5 position-relative">
                            <span class="position-absolute translate-middle-x rounded-circle bg-primary text-white d-flex align-items-center justify-content-center shadow-sm" style="left: -32px; width: 36px; height: 36px; font-weight: bold;">
                                2
                            </span>
                            <div class="card p-4 border-0 shadow-sm rounded-4 bg-light">
                                <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                    <h5 class="fw-bold text-iah-primary mb-0">Revisión de Asesor y Coordinación Académica</h5>
                                    <span class="badge bg-primary">Plazo: 5 días hábiles</span>
                                </div>
                                <p class="small text-muted mb-2">
                                    El docente asesor realiza la verificación de originalidad, rigor metodológico y pertinencia tecnológica:
                                </p>
                                <ul class="small text-muted mb-0">
                                    <li>Verificación de estructura según directiva de titulación.</li>
                                    <li>Emisión de visto bueno institucional para habilitar la etapa de evaluación de jurados.</li>
                                </ul>
                            </div>
                        </div>

                        <!-- ETAPA 3 -->
                        <div class="timeline-step mb-5 position-relative">
                            <span class="position-absolute translate-middle-x rounded-circle bg-warning text-dark d-flex align-items-center justify-content-center shadow-sm" style="left: -32px; width: 36px; height: 36px; font-weight: bold;">
                                3
                            </span>
                            <div class="card p-4 border-0 shadow-sm rounded-4 bg-light">
                                <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                    <h5 class="fw-bold text-iah-primary mb-0">Evaluación por Jurado Colegiado (3 Docentes)</h5>
                                    <span class="badge bg-warning text-dark">Plazo: 7 días hábiles</span>
                                </div>
                                <p class="small text-muted mb-2">
                                    Un comité colegiado asignado de 3 jurados docentes evalúa el proyecto de forma independiente:
                                </p>
                                <ul class="small text-muted mb-0">
                                    <li>Aplicación obligatoria de la <strong>Rúbrica Institucional</strong> (10 criterios, máximo 20 puntos).</li>
                                    <li>Condición de Aprobación: Promedio de calificaciones igual o superior a <strong>13.00 pts</strong>.</li>
                                    <li>Registro de observaciones técnicas en la plataforma si se requieren subsanaciones.</li>
                                </ul>
                            </div>
                        </div>

                        <!-- ETAPA 4 -->
                        <div class="timeline-step mb-5 position-relative">
                            <span class="position-absolute translate-middle-x rounded-circle bg-info text-white d-flex align-items-center justify-content-center shadow-sm" style="left: -32px; width: 36px; height: 36px; font-weight: bold;">
                                4
                            </span>
                            <div class="card p-4 border-0 shadow-sm rounded-4 bg-light">
                                <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                    <h5 class="fw-bold text-iah-primary mb-0">Subsanación y Dictamen Final</h5>
                                    <span class="badge bg-info text-white">Plazo: 10 días calendario</span>
                                </div>
                                <p class="small text-muted mb-2">
                                    Si el proyecto tiene observaciones, los autores disponen de 10 días para cargar la versión corregida y el pliego de subsanación. Tras la conformidad del jurado, se emite el <strong>Acta de Aprobación Oficial</strong>.
                                </p>
                            </div>
                        </div>

                        <!-- ETAPA 5 -->
                        <div class="timeline-step position-relative">
                            <span class="position-absolute translate-middle-x rounded-circle bg-success text-white d-flex align-items-center justify-content-center shadow-sm" style="left: -32px; width: 36px; height: 36px; font-weight: bold;">
                                5
                            </span>
                            <div class="card p-4 border-0 shadow-sm rounded-4 bg-light">
                                <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                    <h5 class="fw-bold text-iah-primary mb-0">Publicación Oficial, Handle y OAI-PMH</h5>
                                    <span class="badge bg-success">Inmediato</span>
                                </div>
                                <p class="small text-muted mb-2">
                                    La Administración del Repositorio realiza el depósito institucional definitivo:
                                </p>
                                <ul class="small text-muted mb-0">
                                    <li>Asignación de identificador permanente Handle (ej: <code>handle/IAH/2026/0001</code>).</li>
                                    <li>Exposición de metadatos en <strong>OAI-PMH 2.0</strong> para indexación en ALICIA-CONCYTEC.</li>
                                    <li>Disponibilidad pública con estadísticas de descargas, citas automáticas APA 7 y ficha de consulta.</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
