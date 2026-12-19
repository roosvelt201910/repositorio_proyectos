import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'StudentDashboardView',
    setup() {
        const { ref, reactive, onMounted } = Vue;
        const router = VueRouter.useRouter();

        const user = ref(JSON.parse(localStorage.getItem('iah_user') || '{}'));
        const loading = ref(true);
        const myProjects = ref([]);
        const pendingObservations = ref([]);
        const kpis = ref({});

        // Modal observation response
        const showRespondModal = ref(false);
        const selectedObservation = ref(null);
        const responseText = ref('');
        const isSubmitting = ref(false);

        const fetchStudentData = async () => {
            loading.value = true;
            try {
                const [statsRes, projRes] = await Promise.all([
                    apiClient.get('/dashboard/student'),
                    apiClient.get('/projects/my-projects')
                ]);

                kpis.value = statsRes.data?.data?.kpis || {};
                pendingObservations.value = statsRes.data?.data?.pending_observations || [];
                myProjects.value = projRes.data?.data || [];
            } catch (err) {
                console.error("Error al cargar dashboard estudiantil:", err);
                if (err.response?.status === 401) {
                    router.push('/login');
                }
            } finally {
                loading.value = false;
            }
        };

        const openRespondModal = (obs) => {
            selectedObservation.value = obs;
            responseText.value = '';
            showRespondModal.value = true;
        };

        const submitResponse = async () => {
            if (!responseText.value.trim()) {
                Swal.fire('Respuesta requerida', 'Por favor describe las subsanaciones realizadas.', 'warning');
                return;
            }

            isSubmitting.value = true;
            try {
                await apiClient.post(`/observations/${selectedObservation.value.id}/respond`, {
                    response_text: responseText.value
                });

                showRespondModal.value = false;
                Swal.fire('Subsanación Enviada', 'Tu respuesta fue enviada exitosamente para revisión.', 'success');
                fetchStudentData();
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al enviar subsanación.', 'error');
            } finally {
                isSubmitting.value = false;
            }
        };

        const submitDraft = async (projectId) => {
            const confirmResult = await Swal.fire({
                title: '¿Enviar a revisión?',
                text: 'El expediente pasará a la Coordinación Académica.',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Sí, enviar',
                cancelButtonText: 'Cancelar'
            });

            if (confirmResult.isConfirmed) {
                try {
                    await apiClient.post(`/projects/${projectId}/submit`, { comment: 'Envío formal del estudiante' });
                    Swal.fire('Proyecto Enviado', 'Tu expediente se encuentra en revisión documental.', 'success');
                    fetchStudentData();
                } catch (err) {
                    Swal.fire('Error', err.response?.data?.message || 'Error al enviar.', 'error');
                }
            }
        };

        const getStepIndex = (status) => {
            switch (status) {
                case 'draft': return 0;
                case 'submitted': return 1;
                case 'under_review': return 2;
                case 'observed': return 2;
                case 'corrected': return 2;
                case 'under_evaluation': return 3;
                case 'approved': return 4;
                case 'published': return 5;
                default: return 1;
            }
        };

        onMounted(() => {
            fetchStudentData();
        });

        return {
            user,
            loading,
            myProjects,
            pendingObservations,
            kpis,
            showRespondModal,
            selectedObservation,
            responseText,
            isSubmitting,
            openRespondModal,
            submitResponse,
            submitDraft,
            getStepIndex,
            openProfileModal: () => window.dispatchEvent(new Event('open-profile-modal'))
        };
    },
    template: `
        <div class="student-dashboard-view py-4">
            <div class="container">
                <!-- Welcome Banner -->
                <div class="card p-4 border-0 shadow-sm rounded-4 mb-4" style="background: linear-gradient(135deg, #123B6D 0%, #092744 100%); color: #fff;">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
                        <div>
                            <span class="badge bg-white bg-opacity-20 text-white rounded-pill px-3 py-1 mb-2">Panel del Estudiante / Autor</span>
                            <h2 class="fw-bold mb-1">¡Hola, {{ user.first_name || 'Estudiante' }}!</h2>
                            <p class="mb-0 text-white text-opacity-75 small">
                                Código: <strong>{{ user.student_code || 'APSTI-2024' }}</strong> &nbsp;|&nbsp;
                                Correo: {{ user.email }}
                            </p>
                        </div>
                        <div class="d-flex flex-wrap gap-2">
                            <button @click="openProfileModal()" class="btn btn-outline-light rounded-pill px-3 py-2 fw-semibold shadow-sm">
                                <i class="bi bi-person-gear me-1"></i> Mi Perfil
                            </button>
                            <router-link to="/registro-proyecto" class="btn btn-warning rounded-pill px-4 py-2 fw-bold text-dark shadow-sm">
                                <i class="bi bi-plus-circle me-1"></i> Registrar Nuevo Proyecto
                            </router-link>
                        </div>
                    </div>
                </div>

                <!-- KPI Mini Cards -->
                <div class="row g-3 mb-4">
                    <div class="col-6 col-md-3">
                        <div class="card p-3 border-0 shadow-sm rounded-4 bg-white text-center">
                            <span class="small text-muted fw-semibold">Mis Proyectos</span>
                            <h3 class="fw-bold text-dark mb-0">{{ kpis.total_projects || 0 }}</h3>
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="card p-3 border-0 shadow-sm rounded-4 bg-white text-center">
                            <span class="small text-muted fw-semibold">En Borrador</span>
                            <h3 class="fw-bold text-secondary mb-0">{{ kpis.draft_count || 0 }}</h3>
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="card p-3 border-0 shadow-sm rounded-4 bg-white text-center">
                            <span class="small text-muted fw-semibold">Observaciones Pendientes</span>
                            <h3 class="fw-bold text-warning mb-0">{{ kpis.observed_count || 0 }}</h3>
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="card p-3 border-0 shadow-sm rounded-4 bg-white text-center">
                            <span class="small text-muted fw-semibold">Publicados en Repositorio</span>
                            <h3 class="fw-bold text-success mb-0">{{ kpis.published_count || 0 }}</h3>
                        </div>
                    </div>
                </div>

                <!-- OBSERVATIONS INBOX (ALERT) -->
                <div v-if="pendingObservations.length > 0" class="card p-4 border-warning border-2 shadow-sm rounded-4 mb-4 bg-warning bg-opacity-10">
                    <div class="d-flex align-items-center mb-3">
                        <i class="bi bi-exclamation-triangle-fill text-warning fs-3 me-2"></i>
                        <div>
                            <h5 class="fw-bold text-dark mb-0">Observaciones Requeridas</h5>
                            <span class="small text-muted">Tienes observaciones pendientes de subsanar emitidas por los revisores.</span>
                        </div>
                    </div>

                    <div v-for="obs in pendingObservations" :key="obs.id" class="p-3 bg-white border rounded-3 mb-2 shadow-sm">
                        <div class="d-flex justify-content-between align-items-start mb-1">
                            <span class="badge bg-secondary">{{ obs.project_code }}</span>
                            <span class="badge bg-warning text-dark">Pendiente</span>
                        </div>
                        <h6 class="fw-bold text-dark mb-1">{{ obs.title }}</h6>
                        <p class="text-secondary small mb-2">{{ obs.observation_text }}</p>
                        <button @click="openRespondModal(obs)" class="btn btn-sm btn-iah-primary rounded-pill px-3">
                            <i class="bi bi-reply me-1"></i> Subsanar y Responder
                        </button>
                    </div>
                </div>

                <!-- MY PROJECTS & PROGRESS TIMELINE -->
                <div class="card p-4 border-0 shadow-sm rounded-4 bg-white">
                    <h5 class="fw-bold text-iah-primary mb-3">Mis Expedientes y Línea de Avance</h5>

                    <div v-if="loading" class="text-center py-4">
                        <div class="spinner-border text-primary" role="status"></div>
                    </div>

                    <div v-else-if="myProjects.length === 0" class="text-center py-5">
                        <i class="bi bi-folder2-open display-3 text-muted opacity-50 mb-3"></i>
                        <h5 class="fw-bold">Aún no has registrado ningún proyecto</h5>
                        <p class="text-muted small">Inicia el registro de tu investigación o innovación tecnológica.</p>
                        <router-link to="/registro-proyecto" class="btn btn-iah-primary rounded-pill px-4">
                            Comenzar Registro
                        </router-link>
                    </div>

                    <div v-else class="list-group list-group-flush">
                        <div v-for="proj in myProjects" :key="proj.id" class="list-group-item py-4 px-0 border-bottom">
                            <div class="d-flex flex-wrap justify-content-between align-items-start mb-2">
                                <div>
                                    <span class="badge bg-light text-dark border me-2">{{ proj.code }}</span>
                                    <span class="badge bg-iah-primary">{{ proj.program_code }}</span>
                                </div>
                                <div class="mt-2 mt-sm-0">
                                    <button
                                        v-if="proj.status === 'draft'"
                                        @click="submitDraft(proj.id)"
                                        class="btn btn-sm btn-success rounded-pill px-3 me-2"
                                    >
                                        <i class="bi bi-send me-1"></i> Enviar a Revisión
                                    </button>
                                    <router-link :to="'/proyecto/' + proj.id" class="btn btn-sm btn-outline-primary rounded-pill px-3">
                                        Ver Ficha
                                    </router-link>
                                </div>
                            </div>

                            <h5 class="fw-bold text-dark fs-6 mb-2">{{ proj.title }}</h5>

                            <!-- TIMELINE STEPPER -->
                            <div class="my-3 p-3 bg-light rounded-3 border">
                                <div class="d-flex justify-content-between position-relative">
                                    <div class="text-center" style="width: 16%;">
                                        <div :class="['rounded-circle mx-auto mb-1 d-flex align-items-center justify-content-center text-white', getStepIndex(proj.status) >= 0 ? 'bg-success' : 'bg-secondary']" style="width: 26px; height: 26px; font-size: 0.75rem;">
                                            <i class="bi bi-check"></i>
                                        </div>
                                        <span class="d-block text-muted" style="font-size: 0.7rem;">Borrador</span>
                                    </div>
                                    <div class="text-center" style="width: 16%;">
                                        <div :class="['rounded-circle mx-auto mb-1 d-flex align-items-center justify-content-center text-white', getStepIndex(proj.status) >= 1 ? 'bg-success' : 'bg-secondary']" style="width: 26px; height: 26px; font-size: 0.75rem;">
                                            <i class="bi bi-check"></i>
                                        </div>
                                        <span class="d-block text-muted" style="font-size: 0.7rem;">Enviado</span>
                                    </div>
                                    <div class="text-center" style="width: 16%;">
                                        <div :class="['rounded-circle mx-auto mb-1 d-flex align-items-center justify-content-center text-white', getStepIndex(proj.status) >= 2 ? (proj.status === 'observed' ? 'bg-warning' : 'bg-success') : 'bg-secondary']" style="width: 26px; height: 26px; font-size: 0.75rem;">
                                            <i :class="proj.status === 'observed' ? 'bi bi-exclamation' : 'bi bi-check'"></i>
                                        </div>
                                        <span class="d-block text-muted" style="font-size: 0.7rem;">Revisión Doc.</span>
                                    </div>
                                    <div class="text-center" style="width: 16%;">
                                        <div :class="['rounded-circle mx-auto mb-1 d-flex align-items-center justify-content-center text-white', getStepIndex(proj.status) >= 3 ? 'bg-success' : 'bg-secondary']" style="width: 26px; height: 26px; font-size: 0.75rem;">
                                            <i class="bi bi-check"></i>
                                        </div>
                                        <span class="d-block text-muted" style="font-size: 0.7rem;">Evaluación</span>
                                    </div>
                                    <div class="text-center" style="width: 16%;">
                                        <div :class="['rounded-circle mx-auto mb-1 d-flex align-items-center justify-content-center text-white', getStepIndex(proj.status) >= 4 ? 'bg-success' : 'bg-secondary']" style="width: 26px; height: 26px; font-size: 0.75rem;">
                                            <i class="bi bi-check"></i>
                                        </div>
                                        <span class="d-block text-muted" style="font-size: 0.7rem;">Aprobado</span>
                                    </div>
                                    <div class="text-center" style="width: 16%;">
                                        <div :class="['rounded-circle mx-auto mb-1 d-flex align-items-center justify-content-center text-white', getStepIndex(proj.status) >= 5 ? 'bg-success' : 'bg-secondary']" style="width: 26px; height: 26px; font-size: 0.75rem;">
                                            <i class="bi bi-check"></i>
                                        </div>
                                        <span class="d-block text-muted" style="font-size: 0.7rem;">Publicado</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- MODAL: SUBSANAR OBSERVACIÓN -->
            <div v-if="showRespondModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content rounded-4 border-0 shadow">
                        <div class="modal-header bg-iah-primary text-white">
                            <h5 class="modal-title fw-bold fs-6">
                                <i class="bi bi-reply me-1"></i> Subsanar Observación
                            </h5>
                            <button type="button" class="btn-close btn-close-white" @click="showRespondModal = false"></button>
                        </div>
                        <div class="modal-body p-4">
                            <div class="p-3 bg-light rounded-3 mb-3 border">
                                <strong class="d-block text-dark small mb-1">{{ selectedObservation?.title }}</strong>
                                <p class="small text-muted mb-0">{{ selectedObservation?.observation_text }}</p>
                            </div>

                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Detalle de las correcciones realizadas <span class="text-danger">*</span></label>
                                <textarea v-model="responseText" rows="4" class="form-control" placeholder="Explica detalladamente qué cambios realizaste en el expediente..."></textarea>
                            </div>
                        </div>
                        <div class="modal-footer bg-light">
                            <button type="button" class="btn btn-secondary rounded-pill" @click="showRespondModal = false">Cancelar</button>
                            <button type="button" class="btn btn-iah-primary rounded-pill" :disabled="isSubmitting" @click="submitResponse()">
                                Enviar Subsanación
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
