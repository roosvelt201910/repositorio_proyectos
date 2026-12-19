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
                                    <span class="badge bg-secondary">Registro</span>
                                </div>
                                <p class="small text-muted mb-2">
                                    Selecciona la finalidad: formativa, docente o de titulación. Para el trabajo de aplicación profesional de nivel profesional técnico se admiten hasta dos bachilleres técnicos del mismo programa o hasta cuatro en un equipo multidisciplinario.
                                </p>
                                <ul class="small text-muted mb-0">
                                    <li>Identifica el programa de cada autor y al docente asesor cuando corresponda.</li>
                                    <li>Describe el problema, la metodología, la solución y los resultados. Para innovación explica la mejora significativa y la tecnología usada.</li>
                                    <li>Adjunta el informe PDF y confirma la autoría, autorización de difusión y derechos de terceros.</li>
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
                                    <span class="badge bg-primary">Revisión documental</span>
                                </div>
                                <p class="small text-muted mb-2">
                                    El docente asesor realiza la verificación de originalidad, rigor metodológico y pertinencia tecnológica:
                                </p>
                                <ul class="small text-muted mb-0">
                                    <li>En titulación, la institución verifica el grado de bachiller técnico y la especialidad del docente asesor y del jurado.</li>
                                    <li>Registra el informe del servicio de detección de plagio y su porcentaje de similitud (hasta 25 %). El repositorio no calcula la similitud.</li>
                                    <li>La designación del jurado no sustituye el visto bueno documental.</li>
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
                                    <h5 class="fw-bold text-iah-primary mb-0">Evaluación y sustentación</h5>
                                </div>
                                <p class="small text-muted mb-2">
                                    Para el trabajo de aplicación profesional, el jurado calificador debe tener de tres a cinco integrantes de especialidades vinculadas al programa. En formación dual o alternancia debe incluir un representante del sector productivo afín.
                                </p>
                                <ul class="small text-muted mb-0">
                                    <li>Cada evaluador designado registra su dictamen con la rúbrica institucional vigente.</li>
                                    <li>El repositorio espera todos los dictámenes. Si discrepan, el expediente vuelve a revisión. Es un control interno, no una regla de votación del MINEDU.</li>
                                    <li>La institución registra la sustentación y conserva la grabación en su servidor.</li>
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
                                </div>
                                <p class="small text-muted mb-2">
                                    Si hay observaciones, corrige y reenvía el expediente dentro del plazo establecido por el instituto. El jurado debe emitir el acta de titulación con el resultado de la sustentación.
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
                                </div>
                                <p class="small text-muted mb-2">
                                    Antes del depósito de un trabajo de titulación, Administración consigna las referencias internas del acta aprobatoria y de la grabación. El depósito no otorga el título ni sustituye los trámites académicos.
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
