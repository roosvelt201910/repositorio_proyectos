import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'PolicyView',
    setup() {
        const { ref, inject } = Vue;
        const publicSettings = inject('publicSettings', ref({}));

        const isPdf = (url) => {
            return url && (url.toLowerCase().endsWith('.pdf') || url.includes('/docs/'));
        };

        return {
            publicSettings,
            isPdf,
            API_BASE
        };
    },
    template: `
        <div class="policy-view py-5 bg-light">
            <div class="container" style="max-width: 1000px;">
                <!-- BREADCRUMB -->
                <nav aria-label="breadcrumb" class="mb-4">
                    <ol class="breadcrumb small">
                        <li class="breadcrumb-item"><router-link to="/" class="text-decoration-none">Inicio</router-link></li>
                        <li class="breadcrumb-item active" aria-current="page">Política del Repositorio</li>
                    </ol>
                </nav>

                <!-- HEADER CARD -->
                <div class="card border-0 shadow-sm rounded-4 p-4 p-md-5 mb-4 bg-white">
                    <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 border-bottom pb-4 mb-4">
                        <div class="d-flex align-items-center gap-3">
                            <div class="rounded-4 bg-warning bg-opacity-10 text-warning p-3 d-flex align-items-center justify-content-center" style="width: 64px; height: 64px;">
                                <i class="bi bi-shield-check fs-2"></i>
                            </div>
                            <div>
                                <span class="badge bg-iah-primary mb-1">Normativa Institucional Oficial</span>
                                <h2 class="fw-bold text-iah-primary mb-1">
                                    {{ publicSettings.policy_title || 'Política del Repositorio Institucional' }}
                                </h2>
                                <p class="text-muted small mb-0">
                                    {{ publicSettings.institution_name || 'Instituto de Educación Superior Público "Alto Huallaga"' }} — Tocache, Perú
                                </p>
                            </div>
                        </div>

                        <div v-if="publicSettings.policy_url && isPdf(publicSettings.policy_url)" class="d-flex gap-2">
                            <a :href="publicSettings.policy_url" target="_blank" class="btn btn-iah-primary rounded-pill px-4 fw-semibold shadow-sm">
                                <i class="bi bi-file-earmark-pdf me-1"></i> Descargar PDF Oficial
                            </a>
                        </div>
                    </div>

                    <!-- POLICY SUMMARY -->
                    <div class="alert alert-primary bg-opacity-10 border-0 rounded-3 p-3 mb-4 text-iah-dark">
                        <i class="bi bi-info-circle-fill me-2 text-iah-primary"></i>
                        {{ publicSettings.policy_content || 'Lineamientos oficiales de acceso abierto, preservación digital, propiedad intelectual y licenciamiento Creative Commons según normativa del Ministerio de Educación (MINEDU) y lineamientos de titulación del IES Alto Huallaga.' }}
                    </div>

                    <!-- EMBEDDED PDF VIEWER IF AVAILABLE -->
                    <div v-if="publicSettings.policy_url && isPdf(publicSettings.policy_url)" class="mb-5">
                        <h5 class="fw-bold text-iah-primary mb-3">
                            <i class="bi bi-file-pdf me-2 text-danger"></i> Visualizador del Documento Oficial Aprobado
                        </h5>
                        <div class="border rounded-4 overflow-hidden shadow-sm" style="height: 600px; background: #525659;">
                            <iframe :src="publicSettings.policy_url" class="w-100 h-100 border-0" title="Política Oficial PDF"></iframe>
                        </div>
                    </div>

                    <!-- POLICY ARTICLES & DETAILS -->
                    <div class="policy-sections">
                        <h4 class="fw-bold text-iah-primary mb-3">Capítulo I: Principios Fundamentales</h4>
                        
                        <div class="row g-4 mb-4">
                            <div class="col-md-6">
                                <div class="p-3 border rounded-3 h-100 bg-white shadow-xs">
                                    <h6 class="fw-bold text-iah-primary mb-2">
                                        <i class="bi bi-unlock-fill text-success me-1"></i> 1. Acceso Abierto
                                    </h6>
                                    <p class="small text-muted mb-0" style="line-height: 1.6;">
                                        Todo proyecto de innovación y aplicación tecnológica aprobado y depositado en el repositorio estará disponible de forma libre, gratuita, inmediata y permanente, sin barreras económicas ni técnicas.
                                    </p>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="p-3 border rounded-3 h-100 bg-white shadow-xs">
                                    <h6 class="fw-bold text-iah-primary mb-2">
                                        <i class="bi bi-c-circle text-primary me-1"></i> 2. Propiedad Intelectual y Licenciamiento
                                    </h6>
                                    <p class="small text-muted mb-0" style="line-height: 1.6;">
                                        Los autores conservan la titularidad de los derechos morales de sus creaciones. Los proyectos se difunden bajo licencia <strong>Creative Commons Atribución 4.0 Internacional (CC BY 4.0)</strong>, exigiendo reconocimiento obligatorio de autoría.
                                    </p>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="p-3 border rounded-3 h-100 bg-white shadow-xs">
                                    <h6 class="fw-bold text-iah-primary mb-2">
                                        <i class="bi bi-archive-fill text-warning me-1"></i> 3. Preservación Digital a Largo Plazo
                                    </h6>
                                    <p class="small text-muted mb-0" style="line-height: 1.6;">
                                        Garantía de integridad de los archivos depositados, almacenamiento en formatos abiertos estándar (PDF/A) y asignación de identificadores permanentes institucionales (Handle IESAH).
                                    </p>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="p-3 border rounded-3 h-100 bg-white shadow-xs">
                                    <h6 class="fw-bold text-iah-primary mb-2">
                                        <i class="bi bi-hdd-network-fill text-danger me-1"></i> 4. Interoperabilidad Nacional e Internacional
                                    </h6>
                                    <p class="small text-muted mb-0" style="line-height: 1.6;">
                                        Adopción del esquema Dublin Core calificado y el protocolo OAI-PMH 2.0 para su recolección automática por la Red Nacional de Repositorios ALICIA-CONCYTEC y LA Referencia.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <h4 class="fw-bold text-iah-primary mb-3">Capítulo II: Compromiso Institucional y Ética</h4>
                        <p class="small text-muted mb-3" style="line-height: 1.7;">
                            El IES Alto Huallaga promueve el desarrollo tecnológico y la investigación formativa orientada a resolver problemáticas reales de la provincia de Tocache y la cuenca del Alto Huallaga. Se exige el cumplimiento irrestricto de las normas de probidad académica, prohibiendo el plagio y la falsificación de resultados.
                        </p>

                        <div class="card p-3 bg-light border-0 rounded-3">
                            <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                                <div>
                                    <span class="fw-bold small d-block">Marco Normativo Aplicable:</span>
                                    <span class="text-muted small">RVM N° 152-2025-MINEDU | Ley N° 30035 de Repositorios Digitales de Ciencia, Tecnología e Innovación</span>
                                </div>
                                <router-link to="/procedimiento" class="btn btn-outline-primary btn-sm rounded-pill px-3">
                                    Ver Procedimiento de Aprobación <i class="bi bi-arrow-right ms-1"></i>
                                </router-link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
