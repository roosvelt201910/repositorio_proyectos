import apiClient from '../api.js';

export default {
    name: 'ManualView',
    setup() {
        const { ref, inject } = Vue;
        const publicSettings = inject('publicSettings', ref({}));
        const selectedRole = ref('student');

        const isPdf = (url) => {
            return url && (url.toLowerCase().endsWith('.pdf') || url.includes('/docs/'));
        };

        return {
            publicSettings,
            selectedRole,
            isPdf
        };
    },
    template: `
        <div class="manual-view py-5 bg-light">
            <div class="container" style="max-width: 1050px;">
                <!-- BREADCRUMB -->
                <nav aria-label="breadcrumb" class="mb-4">
                    <ol class="breadcrumb small">
                        <li class="breadcrumb-item"><router-link to="/" class="text-decoration-none">Inicio</router-link></li>
                        <li class="breadcrumb-item active" aria-current="page">Manual de Usuario</li>
                    </ol>
                </nav>

                <!-- HEADER CARD -->
                <div class="card border-0 shadow-sm rounded-4 p-4 p-md-5 mb-4 bg-white">
                    <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 border-bottom pb-4 mb-4">
                        <div class="d-flex align-items-center gap-3">
                            <div class="rounded-4 bg-info bg-opacity-10 text-info p-3 d-flex align-items-center justify-content-center" style="width: 64px; height: 64px;">
                                <i class="bi bi-book fs-2"></i>
                            </div>
                            <div>
                                <span class="badge bg-iah-primary mb-1">Guía Oficial de Depósito y Consulta</span>
                                <h2 class="fw-bold text-iah-primary mb-1">
                                    {{ publicSettings.manual_title || 'Manual de Usuario del Repositorio' }}
                                </h2>
                                <p class="text-muted small mb-0">
                                    Instructivo para Estudiantes, Asesores Metodológicos, Jurados Evaluadores y Administradores
                                </p>
                            </div>
                        </div>

                        <div v-if="publicSettings.manual_url && isPdf(publicSettings.manual_url)" class="d-flex gap-2">
                            <a :href="publicSettings.manual_url" target="_blank" class="btn btn-iah-primary rounded-pill px-4 fw-semibold shadow-sm">
                                <i class="bi bi-file-earmark-pdf me-1"></i> Descargar Manual en PDF
                            </a>
                        </div>
                    </div>

                    <!-- SUMMARY -->
                    <div class="alert alert-info bg-opacity-10 border-0 rounded-3 p-3 mb-4 text-dark">
                        <i class="bi bi-lightbulb-fill text-info me-2"></i>
                        {{ publicSettings.manual_content || 'Aprende cómo preparar tus archivos, registrar metadatos de titulación, responder observaciones de jurados y consultar la producción científica del IES Alto Huallaga.' }}
                    </div>

                    <!-- EMBEDDED PDF VIEWER IF AVAILABLE -->
                    <div v-if="publicSettings.manual_url && isPdf(publicSettings.manual_url)" class="mb-5">
                        <h5 class="fw-bold text-iah-primary mb-3">
                            <i class="bi bi-file-pdf me-2 text-danger"></i> Documento Oficial del Manual (PDF)
                        </h5>
                        <div class="border rounded-4 overflow-hidden shadow-sm" style="height: 600px; background: #525659;">
                            <iframe :src="publicSettings.manual_url" class="w-100 h-100 border-0" title="Manual Oficial PDF"></iframe>
                        </div>
                    </div>

                    <!-- ROLE TABS -->
                    <h4 class="fw-bold text-iah-primary mb-3">Guías Específicas por Rol</h4>
                    <div class="d-flex flex-wrap gap-2 mb-4">
                        <button
                            class="btn rounded-pill px-4 py-2 fw-semibold"
                            :class="selectedRole === 'student' ? 'btn-iah-primary shadow-sm' : 'btn-outline-secondary'"
                            @click="selectedRole = 'student'"
                        >
                            <i class="bi bi-person-fill me-1"></i> Estudiante / Autor
                        </button>
                        <button
                            class="btn rounded-pill px-4 py-2 fw-semibold"
                            :class="selectedRole === 'advisor' ? 'btn-iah-primary shadow-sm' : 'btn-outline-secondary'"
                            @click="selectedRole = 'advisor'"
                        >
                            <i class="bi bi-person-check-fill me-1"></i> Docente Asesor
                        </button>
                        <button
                            class="btn rounded-pill px-4 py-2 fw-semibold"
                            :class="selectedRole === 'evaluator' ? 'btn-iah-primary shadow-sm' : 'btn-outline-secondary'"
                            @click="selectedRole = 'evaluator'"
                        >
                            <i class="bi bi-award-fill me-1"></i> Jurado Evaluador
                        </button>
                        <button
                            class="btn rounded-pill px-4 py-2 fw-semibold"
                            :class="selectedRole === 'public' ? 'btn-iah-primary shadow-sm' : 'btn-outline-secondary'"
                            @click="selectedRole = 'public'"
                        >
                            <i class="bi bi-search me-1"></i> Investigador / Público
                        </button>
                    </div>

                    <!-- ROLE CONTENT: STUDENT -->
                    <div v-if="selectedRole === 'student'" class="role-guide-panel">
                        <div class="row g-4">
                            <div class="col-md-6">
                                <div class="card p-3 border rounded-3 h-100 bg-white">
                                    <div class="d-flex align-items-center mb-2">
                                        <span class="badge bg-iah-primary rounded-circle me-2 p-2" style="width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;">1</span>
                                        <h6 class="fw-bold mb-0">Preparación de Documentos</h6>
                                    </div>
                                    <p class="small text-muted mb-0">
                                        Genera el informe final del proyecto en formato PDF/A. Verifica que incluya: caratula oficial, resumen estructurado (hasta 300 palabras), palabras clave, introducción, desarrollo metodológico y conclusiones.
                                    </p>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="card p-3 border rounded-3 h-100 bg-white">
                                    <div class="d-flex align-items-center mb-2">
                                        <span class="badge bg-iah-primary rounded-circle me-2 p-2" style="width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;">2</span>
                                        <h6 class="fw-bold mb-0">Asistente de Registro (Wizard)</h6>
                                    </div>
                                    <p class="small text-muted mb-0">
                                        En «Registrar Proyecto» completa los seis pasos: información general y finalidad, participantes, descripción técnica, documentos, derechos y revisión final. Puedes guardar un borrador antes de enviar.
                                    </p>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="card p-3 border rounded-3 h-100 bg-white">
                                    <div class="d-flex align-items-center mb-2">
                                        <span class="badge bg-iah-primary rounded-circle me-2 p-2" style="width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;">3</span>
                                        <h6 class="fw-bold mb-0">Seguimiento en Tiempo Real</h6>
                                    </div>
                                    <p class="small text-muted mb-0">
                                        En "Mis Proyectos", visualiza el estado: Borrador, Enviado, En Revisión, Con Observaciones o Aprobado. Si recibes observaciones, el sistema te indicará las correcciones solicitadas por el jurado.
                                    </p>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="card p-3 border rounded-3 h-100 bg-white">
                                    <div class="d-flex align-items-center mb-2">
                                        <span class="badge bg-iah-primary rounded-circle me-2 p-2" style="width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;">4</span>
                                        <h6 class="fw-bold mb-0">Publicación y Handle Persistente</h6>
                                    </div>
                                    <p class="small text-muted mb-0">
                                        Tras el dictamen colegiado y la autorización administrativa se asigna un identificador persistente. En titulación deben constar las referencias del acta y la grabación. El depósito no equivale a obtener el título.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- ROLE CONTENT: ADVISOR -->
                    <div v-if="selectedRole === 'advisor'" class="role-guide-panel">
                        <div class="p-4 border rounded-3 bg-light mb-3">
                            <h5 class="fw-bold text-iah-primary mb-2">Rol del Asesor Metodológico / Técnico</h5>
                            <p class="small text-muted mb-3">
                                Los docentes asesores acompañan al estudiante en la formulación de proyectos que aporten soluciones tecnológicas a Tocache y San Martín.
                            </p>
                            <ul class="small text-muted mb-0">
                                <li class="mb-2"><strong>Verificación de Originalidad:</strong> Validar que el proyecto cumpla con los estándares de rigor técnico e innovación.</li>
                                <li class="mb-2"><strong>Revisión Metodológica:</strong> Comprobar que la estructura documental se ciña a la directiva de titulación del IES Alto Huallaga.</li>
                                <li><strong>Emisión de Informe:</strong> Otorgar la conformidad para que el proyecto pase a evaluación del jurado examinador.</li>
                            </ul>
                        </div>
                    </div>

                    <!-- ROLE CONTENT: EVALUATOR -->
                    <div v-if="selectedRole === 'evaluator'" class="role-guide-panel">
                        <div class="p-4 border rounded-3 bg-light mb-3">
                            <h5 class="fw-bold text-iah-primary mb-2">Rol del Jurado Evaluador Colegiado</h5>
                            <p class="small text-muted mb-3">
                                Evalúa con la <strong>rúbrica institucional</strong>. Para el trabajo de aplicación profesional se designan de 3 a 5 jurados de especialidades vinculadas, con representación del sector productivo en formación dual o alternancia.
                            </p>
                            <div class="row g-3">
                                <div class="col-md-4">
                                    <div class="p-3 bg-white border rounded-3 text-center">
                                        <i class="bi bi-eye-fill text-primary fs-3"></i>
                                        <h6 class="fw-bold mt-2 mb-1">1. Lectura del PDF</h6>
                                        <p class="small text-muted mb-0">Usa el visor integrado sin necesidad de descargas.</p>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="p-3 bg-white border rounded-3 text-center">
                                        <i class="bi bi-pencil-square text-warning fs-3"></i>
                                        <h6 class="fw-bold mt-2 mb-1">2. Calificación Rúbrica</h6>
                                        <p class="small text-muted mb-0">Asigna puntajes a los 10 criterios de evaluación.</p>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="p-3 bg-white border rounded-3 text-center">
                                        <i class="bi bi-check2-circle text-success fs-3"></i>
                                        <h6 class="fw-bold mt-2 mb-1">3. Dictamen Oficial</h6>
                                        <p class="small text-muted mb-0">Aprobado, Observado con plazo de 10 días, o Desaprobado.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- ROLE CONTENT: PUBLIC -->
                    <div v-if="selectedRole === 'public'" class="role-guide-panel">
                        <div class="p-4 border rounded-3 bg-light mb-3">
                            <h5 class="fw-bold text-iah-primary mb-2">Consulta Abierta y Citas Académicas</h5>
                            <p class="small text-muted mb-3">
                                Cualquier investigador, estudiante o empresa puede explorar libremente el repositorio:
                            </p>
                            <ul class="small text-muted mb-0">
                                <li class="mb-2">Búsqueda avanzada por Programa de Estudio, autores, palabras clave y años.</li>
                                <li class="mb-2">Generador automático de citas bibliográficas en normas <strong>APA 7ma edición</strong>, <strong>BibTeX</strong> y <strong>RIS</strong>.</li>
                                <li>Exportación de registros y enlace persistente Handle para referencias confiables.</li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
