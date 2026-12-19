import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'EvaluatorDashboardView',
    setup() {
        const { ref, reactive, computed, onMounted } = Vue;
        const router = VueRouter.useRouter();

        const user = ref(JSON.parse(localStorage.getItem('iah_user') || '{}'));
        const loading = ref(true);
        const kpis = ref({});
        const assignments = ref([]);
        const rubric = ref(null);

        // Evaluation Modal State
        const showEvalModal = ref(false);
        const selectedAssignment = ref(null);
        const evalScores = reactive({}); // criterion_id => number
        const evalComments = reactive({});
        const generalComments = ref('');
        const recommendation = ref('');
        const evalResult = ref('approved');
        const isSubmitting = ref(false);

        const fetchEvaluatorData = async () => {
            loading.value = true;
            try {
                const [dashRes, rubricRes] = await Promise.all([
                    apiClient.get('/dashboard/evaluator'),
                    apiClient.get('/rubrics')
                ]);

                kpis.value = dashRes.data?.data?.kpis || {};
                assignments.value = dashRes.data?.data?.assignments || [];
                rubric.value = rubricRes.data?.data;

                // Init scores
                if (rubric.value?.criteria) {
                    rubric.value.criteria.forEach(c => {
                        evalScores[c.id] = parseFloat(c.max_points);
                    });
                }
            } catch (err) {
                console.error("Error al cargar dashboard de evaluador:", err);
                if (err.response?.status === 401) {
                    router.push('/login');
                }
            } finally {
                loading.value = false;
            }
        };

        const totalScore = computed(() => {
            let sum = 0;
            for (const key in evalScores) {
                sum += parseFloat(evalScores[key] || 0);
            }
            return Math.min(20, Math.max(0, sum)).toFixed(1);
        });

        const openEvaluationModal = (assignment) => {
            selectedAssignment.value = assignment;
            generalComments.value = '';
            recommendation.value = '';
            evalResult.value = 'approved';

            if (rubric.value?.criteria) {
                rubric.value.criteria.forEach(c => {
                    evalScores[c.id] = parseFloat(c.max_points);
                    evalComments[c.id] = '';
                });
            }
            showEvalModal.value = true;
        };

        const submitEvaluation = async () => {
            const numScore = parseFloat(totalScore.value);
            if (numScore < 13 && evalResult.value === 'approved') {
                Swal.fire('Nota Desaprobatoria', 'Una nota menor a 13.0 no puede ser calificada como Aprobada según el reglamento.', 'warning');
                return;
            }

            const confirmResult = await Swal.fire({
                title: '¿Confirmar Dictamen Académico?',
                html: `Nota Final calculada: <strong>${totalScore.value} / 20.0</strong><br>Dictamen: <strong>${evalResult.value.toUpperCase()}</strong>`,
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#123B6D',
                confirmButtonText: 'Sí, registrar evaluación',
                cancelButtonText: 'Cancelar'
            });

            if (!confirmResult.isConfirmed) return;

            isSubmitting.value = true;

            const scoresPayload = [];
            for (const cId in evalScores) {
                scoresPayload.push({
                    criterion_id: parseInt(cId),
                    score: parseFloat(evalScores[cId]),
                    comments: evalComments[cId] || ''
                });
            }

            const payload = {
                rubric_id: rubric.value?.id || 1,
                scores: scoresPayload,
                result: evalResult.value,
                general_comments: generalComments.value,
                recommendation: recommendation.value
            };

            try {
                await apiClient.post(`/projects/${selectedAssignment.value.project_id}/evaluate`, payload);
                showEvalModal.value = false;
                await Swal.fire('Evaluación Registrada', 'El dictamen y puntaje fueron consolidados en el expediente.', 'success');
                fetchEvaluatorData();
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al guardar la evaluación.', 'error');
            } finally {
                isSubmitting.value = false;
            }
        };

        onMounted(() => {
            fetchEvaluatorData();
        });

        return {
            user,
            loading,
            kpis,
            assignments,
            rubric,
            showEvalModal,
            selectedAssignment,
            evalScores,
            evalComments,
            generalComments,
            recommendation,
            evalResult,
            isSubmitting,
            totalScore,
            openEvaluationModal,
            submitEvaluation
        };
    },
    template: `
        <div class="evaluator-dashboard-view py-4">
            <div class="container">
                <!-- Header Banner -->
                <div class="card p-4 border-0 shadow-sm rounded-4 mb-4" style="background: linear-gradient(135deg, #092744 0%, #123B6D 100%); color: #fff;">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
                        <div>
                            <span class="badge bg-white bg-opacity-20 text-white rounded-pill px-3 py-1 mb-2">Panel de Jurado Evaluador y Asesor</span>
                            <h2 class="fw-bold mb-1">Dra. / Doc. {{ user.first_name }} {{ user.last_name }}</h2>
                            <p class="mb-0 text-white text-opacity-75 small">
                                IES Alto Huallaga — Evaluaciones Académicas Oficiales (Escala Vigesimal 0 - 20)
                            </p>
                        </div>
                    </div>
                </div>

                <!-- KPI Cards -->
                <div class="row g-3 mb-4">
                    <div class="col-md-4">
                        <div class="card p-3 border-0 shadow-sm rounded-4 bg-white text-center">
                            <span class="small text-muted fw-semibold">Proyectos Asignados</span>
                            <h3 class="fw-bold text-dark mb-0">{{ kpis.total_assigned || 0 }}</h3>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="card p-3 border-0 shadow-sm rounded-4 bg-white text-center">
                            <span class="small text-muted fw-semibold">Pendientes de Calificación</span>
                            <h3 class="fw-bold text-warning mb-0">{{ kpis.pending_evaluations || 0 }}</h3>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="card p-3 border-0 shadow-sm rounded-4 bg-white text-center">
                            <span class="small text-muted fw-semibold">Evaluaciones Completadas</span>
                            <h3 class="fw-bold text-success mb-0">{{ kpis.completed_evaluations || 0 }}</h3>
                        </div>
                    </div>
                </div>

                <!-- ASSIGNED PROJECTS LIST -->
                <div class="card p-4 border-0 shadow-sm rounded-4 bg-white">
                    <h5 class="fw-bold text-iah-primary mb-3">Expedientes Asignados para Dictamen</h5>

                    <div v-if="loading" class="text-center py-4">
                        <div class="spinner-border text-primary" role="status"></div>
                    </div>

                    <div v-else-if="assignments.length === 0" class="text-center py-5">
                        <i class="bi bi-journal-check display-3 text-muted opacity-50 mb-3"></i>
                        <h5 class="fw-bold">No tienes proyectos asignados pendientes de evaluación</h5>
                        <p class="text-muted small">Cuando la Coordinación te asigne como jurado, aparecerán en este panel.</p>
                    </div>

                    <div v-else class="table-responsive">
                        <table class="table table-hover align-middle mb-0">
                            <thead class="table-light small">
                                <tr>
                                    <th>Código</th>
                                    <th>Título del Proyecto</th>
                                    <th>Programa</th>
                                    <th>Cargo Jurado</th>
                                    <th>Plazo Límite</th>
                                    <th>Estado Evaluación</th>
                                    <th class="text-end">Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="assign in assignments" :key="assign.assignment_id">
                                    <td>
                                        <span class="fw-bold font-monospace small">{{ assign.code }}</span>
                                    </td>
                                    <td>
                                        <router-link :to="'/proyecto/' + assign.project_id" class="text-decoration-none fw-semibold text-dark hover-primary" style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-width: 320px;">
                                            {{ assign.title }}
                                        </router-link>
                                    </td>
                                    <td>
                                        <span class="badge bg-light text-dark border">{{ assign.program_name }}</span>
                                    </td>
                                    <td>
                                        <span class="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 small">
                                            <i class="bi bi-award me-1"></i> {{ assign.jury_role || 'Evaluador' }}
                                        </span>
                                    </td>
                                    <td class="small text-muted">
                                        {{ assign.due_date ? assign.due_date : 'Por definir' }}
                                    </td>
                                    <td>
                                        <span :class="['badge rounded-pill', assign.assignment_status === 'completed' ? 'bg-success' : 'bg-warning text-dark']">
                                            {{ assign.assignment_status === 'completed' ? 'Evaluado' : 'Pendiente' }}
                                        </span>
                                    </td>
                                    <td class="text-end">
                                        <div class="btn-group btn-group-sm">
                                            <button
                                                @click="openEvaluationModal(assign)"
                                                class="btn btn-iah-primary rounded-pill px-3"
                                            >
                                                <i class="bi bi-pencil-square me-1"></i>
                                                {{ assign.assignment_status === 'completed' ? 'Re-evaluar' : 'Calificar con Rúbrica' }}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- MODAL: RÚBRICA DE EVALUACIÓN ACADÉMICA -->
            <div v-if="showEvalModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.65);">
                <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                    <div class="modal-content rounded-4 border-0 shadow-lg">
                        <div class="modal-header bg-iah-primary text-white">
                            <div>
                                <h5 class="modal-title fw-bold fs-6 mb-0">
                                    <i class="bi bi-journal-text me-1"></i> Evaluación con Rúbrica Institucional
                                </h5>
                                <span class="small text-white text-opacity-75">{{ selectedAssignment?.code }} — {{ selectedAssignment?.title }}</span>
                            </div>
                            <button type="button" class="btn-close btn-close-white" @click="showEvalModal = false"></button>
                        </div>

                        <div class="modal-body p-4">
                            <!-- Live Score Summary Banner -->
                            <div class="card p-3 bg-light border-primary border mb-4 text-center">
                                <span class="small text-muted fw-bold text-uppercase">Puntuación Total Consolidada</span>
                                <h2 class="display-6 fw-bold mb-0" :class="parseFloat(totalScore) >= 13 ? 'text-success' : 'text-danger'">
                                    {{ totalScore }} <span class="fs-6 text-muted">/ 20.0 pts</span>
                                </h2>
                                <span class="small fw-semibold" :class="parseFloat(totalScore) >= 13 ? 'text-success' : 'text-danger'">
                                    {{ parseFloat(totalScore) >= 13 ? 'Cumple con el puntaje mínimo aprobatorio (≥ 13.0)' : 'Puntaje inferior a la nota aprobatoria' }}
                                </span>
                            </div>

                            <!-- Criteria List from Real DB -->
                            <h6 class="fw-bold text-iah-primary mb-3">Criterios de Evaluación</h6>

                            <div v-for="c in (rubric?.criteria || [])" :key="c.id" class="card p-3 mb-3 bg-light border">
                                <div class="d-flex justify-content-between align-items-start mb-2">
                                    <div>
                                        <strong class="d-block text-dark">{{ c.order_num }}. {{ c.title }}</strong>
                                        <p class="small text-muted mb-0">{{ c.description }}</p>
                                    </div>
                                    <span class="badge bg-primary text-white text-nowrap ms-2">
                                        Máx: {{ c.max_points }} pts ({{ c.weight_percentage }}%)
                                    </span>
                                </div>

                                <div class="row align-items-center g-2 mt-2">
                                    <div class="col-md-4">
                                        <label class="form-label small fw-semibold mb-0">Puntaje Asignado:</label>
                                        <input
                                            type="number"
                                            v-model.number="evalScores[c.id]"
                                            :max="c.max_points"
                                            min="0"
                                            step="0.5"
                                            class="form-control form-control-sm"
                                            required
                                        >
                                    </div>
                                    <div class="col-md-8">
                                        <label class="form-label small fw-semibold mb-0">Observación / Retroalimentación:</label>
                                        <input
                                            type="text"
                                            v-model="evalComments[c.id]"
                                            class="form-control form-control-sm"
                                            placeholder="Comentarios sobre este criterio..."
                                        >
                                    </div>
                                </div>
                            </div>

                            <!-- Dictamen y Conclusión -->
                            <div class="card p-3 bg-white border mt-4">
                                <h6 class="fw-bold text-dark mb-3">Dictamen y Recomendación del Jurado</h6>

                                <div class="mb-3">
                                    <label class="form-label small fw-semibold">Dictamen Final</label>
                                    <div class="d-flex gap-3">
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" value="approved" v-model="evalResult" id="radApp">
                                            <label class="form-check-label fw-bold text-success" for="radApp">Aprobado</label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" value="observed" v-model="evalResult" id="radObs">
                                            <label class="form-check-label fw-bold text-warning text-dark" for="radObs">Observado</label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" value="rejected" v-model="evalResult" id="radRej">
                                            <label class="form-check-label fw-bold text-danger" for="radRej">Rechazado</label>
                                        </div>
                                    </div>
                                </div>

                                <div class="mb-3">
                                    <label class="form-label small fw-semibold">Comentarios Generales del Expediente</label>
                                    <textarea v-model="generalComments" rows="2" class="form-control" placeholder="Apreciación global sobre el rigor técnico y relevancia regional..."></textarea>
                                </div>

                                <div class="mb-0">
                                    <label class="form-label small fw-semibold">Recomendaciones para el Autor / Titulación</label>
                                    <textarea v-model="recommendation" rows="2" class="form-control" placeholder="Recomendaciones para la sustentación o difusión..."></textarea>
                                </div>
                            </div>
                        </div>

                        <div class="modal-footer bg-light">
                            <button type="button" class="btn btn-secondary rounded-pill" @click="showEvalModal = false">Cancelar</button>
                            <button type="button" class="btn btn-iah-primary rounded-pill px-4 fw-bold" :disabled="isSubmitting" @click="submitEvaluation()">
                                Registrar Evaluación Oficial
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
