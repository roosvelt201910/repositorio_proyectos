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

        const showError = (err, fallback) => {
            const data = err.response?.data;
            const details = Object.values(data?.errors || {}).flat().join(' ');
            Swal.fire({ title: 'Error', text: details || data?.message || fallback, icon: 'error' });
        };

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
            } catch (err) {
                showError(err, 'No se pudieron cargar las asignaciones y la rúbrica.');
                if (err.response?.status === 401) {
                    router.push('/login');
                }
            } finally {
                loading.value = false;
            }
        };

        const passingScore = computed(() => parseFloat(rubric.value?.passing_score));
        const totalScore = computed(() => (rubric.value?.criteria || [])
            .reduce((sum, c) => sum + Number(evalScores[c.id] || 0), 0).toFixed(2));
        const meetsMinimum = computed(() => Number(totalScore.value) >= passingScore.value);
        const canEvaluate = (assignment) => assignment?.project_status === 'under_evaluation'
            && ['pending', 'in_progress'].includes(assignment.assignment_status);

        const openEvaluationModal = (assignment) => {
            if (!canEvaluate(assignment) || isSubmitting.value) return;
            if (!rubric.value?.id || !rubric.value.criteria?.length || !Number.isFinite(passingScore.value)) {
                Swal.fire('Rúbrica no disponible', 'Se requiere una rúbrica vigente con criterios y puntaje mínimo.', 'warning');
                return;
            }
            selectedAssignment.value = assignment;
            generalComments.value = '';
            recommendation.value = '';
            evalResult.value = 'approved';

            rubric.value.criteria.forEach(c => {
                evalScores[c.id] = parseFloat(c.max_points);
                evalComments[c.id] = '';
            });
            showEvalModal.value = true;
        };

        const submitEvaluation = async () => {
            const assignment = selectedAssignment.value;
            if (isSubmitting.value || !showEvalModal.value || !canEvaluate(assignment)) return;
            if (!meetsMinimum.value && evalResult.value === 'approved') {
                Swal.fire('Puntaje insuficiente', `La rúbrica exige al menos ${passingScore.value} puntos para aprobar.`, 'warning');
                return;
            }

            const payload = {
                rubric_id: rubric.value.id,
                scores: rubric.value.criteria.map(c => ({
                    criterion_id: Number(c.id),
                    score: evalScores[c.id],
                    comments: evalComments[c.id] || ''
                })),
                result: evalResult.value,
                general_comments: generalComments.value,
                recommendation: recommendation.value
            };

            isSubmitting.value = true;
            try {
                const resultLabel = { approved: 'Aprobado', observed: 'Observado', rejected: 'Rechazado' }[payload.result];
                const confirmResult = await Swal.fire({
                    title: '¿Confirmar dictamen académico?',
                    text: `${resultLabel} (${totalScore.value} puntos). No podrá modificar este dictamen. La decisión final requiere los dictámenes de todo el comité.`,
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonColor: '#123B6D',
                    confirmButtonText: 'Sí, registrar evaluación',
                    cancelButtonText: 'Cancelar'
                });
                if (!confirmResult.isConfirmed || !canEvaluate(assignment)) return;
                const res = await apiClient.post(`/projects/${assignment.project_id}/evaluate`, payload);
                assignment.assignment_status = 'completed';
                showEvalModal.value = false;
                await Swal.fire({ title: 'Evaluación registrada', text: res.data?.message || 'Dictamen registrado.', icon: 'success' });
                await fetchEvaluatorData();
            } catch (err) {
                showError(err, 'Error al guardar la evaluación.');
            } finally {
                isSubmitting.value = false;
            }
        };

        onMounted(() => {
            fetchEvaluatorData();
        });

        return {
            API_BASE,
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
            passingScore,
            meetsMinimum,
            canEvaluate,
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
                    <p class="small text-muted">Puede calificar cuando el expediente esté en evaluación. La decisión final requiere los dictámenes de todos los integrantes del comité.</p>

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
                                        <div class="small text-muted">{{ assign.purpose_label || assign.project_type_name }}</div>
                                        <div v-if="assign.evaluations_count != null && assign.evaluators_count != null" class="small text-muted">
                                            Dictámenes: {{ assign.evaluations_count }} / {{ assign.evaluators_count }}
                                        </div>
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
                                            {{ assign.assignment_status === 'completed' ? 'Evaluado' : assign.assignment_status === 'in_progress' ? 'En curso' : 'Pendiente' }}
                                        </span>
                                    </td>
                                    <td class="text-end">
                                        <div v-if="canEvaluate(assign)" class="btn-group btn-group-sm">
                                            <button
                                                @click="openEvaluationModal(assign)"
                                                :disabled="isSubmitting"
                                                class="btn btn-iah-primary rounded-pill px-3"
                                            >
                                                <i class="bi bi-pencil-square me-1"></i>
                                                Calificar con rúbrica
                                            </button>
                                        </div>
                                        <span v-else class="small text-muted">{{ assign.assignment_status === 'completed' ? 'Dictamen registrado' : 'Calificación no habilitada' }}</span>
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
                    <form class="modal-content rounded-4 border-0 shadow-lg" method="post" aria-labelledby="evaluation-title"
                          :action="API_BASE + '/projects/' + selectedAssignment.project_id + '/evaluate'" @submit.prevent="submitEvaluation">
                        <div class="modal-header bg-iah-primary text-white">
                            <div>
                                <h5 id="evaluation-title" class="modal-title fw-bold fs-6 mb-0">
                                    <i class="bi bi-journal-text me-1"></i> Evaluación con Rúbrica Institucional
                                </h5>
                                <span class="small text-white text-opacity-75">{{ selectedAssignment?.code }} — {{ selectedAssignment?.title }}</span>
                                <div class="small">{{ selectedAssignment.purpose_label || selectedAssignment.project_type_name }}</div>
                            </div>
                            <button type="button" class="btn-close btn-close-white" aria-label="Cerrar" :disabled="isSubmitting" @click="showEvalModal = false"></button>
                        </div>

                        <div class="modal-body p-4">
                            <!-- Live Score Summary Banner -->
                            <div class="card p-3 bg-light border-primary border mb-4 text-center">
                                <span class="small text-muted fw-bold text-uppercase">Puntaje de su dictamen</span>
                                <h2 class="display-6 fw-bold mb-0" :class="meetsMinimum ? 'text-success' : 'text-danger'">
                                    {{ totalScore }} <span class="fs-6 text-muted">/ {{ rubric.max_score }} pts</span>
                                </h2>
                                <span class="small fw-semibold" :class="meetsMinimum ? 'text-success' : 'text-danger'">
                                    {{ meetsMinimum ? 'Alcanza' : 'No alcanza' }} el mínimo aprobatorio de la rúbrica: {{ passingScore }} puntos.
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
                                        <label :for="'score-' + c.id" class="form-label small fw-semibold mb-0">Puntaje asignado *</label>
                                        <input
                                            :id="'score-' + c.id" :name="'score-' + c.id"
                                            type="number"
                                            inputmode="decimal"
                                            v-model.number="evalScores[c.id]"
                                            :max="c.max_points"
                                            min="0"
                                            step="0.01"
                                            class="form-control form-control-sm"
                                            required
                                        >
                                    </div>
                                    <div class="col-md-8">
                                        <label :for="'feedback-' + c.id" class="form-label small fw-semibold mb-0">Observación / Retroalimentación:</label>
                                        <input
                                            :id="'feedback-' + c.id" :name="'feedback-' + c.id"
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

                                <fieldset class="mb-3">
                                    <legend class="form-label small fw-semibold">Dictamen individual</legend>
                                    <div class="d-flex flex-wrap gap-3">
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" name="result" value="approved" v-model="evalResult" id="radApp">
                                            <label class="form-check-label fw-bold text-success" for="radApp">Aprobado</label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" name="result" value="observed" v-model="evalResult" id="radObs">
                                            <label class="form-check-label fw-bold text-warning text-dark" for="radObs">Observado</label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" name="result" value="rejected" v-model="evalResult" id="radRej">
                                            <label class="form-check-label fw-bold text-danger" for="radRej">Rechazado</label>
                                        </div>
                                    </div>
                                </fieldset>

                                <div class="mb-3">
                                    <label for="general-comments" class="form-label small fw-semibold">Comentarios Generales del Expediente</label>
                                    <textarea id="general-comments" name="general_comments" v-model="generalComments" rows="2" class="form-control" placeholder="Apreciación global sobre el rigor técnico y relevancia regional..."></textarea>
                                </div>

                                <div class="mb-0">
                                    <label for="recommendation" class="form-label small fw-semibold">Recomendaciones para el Autor / Titulación</label>
                                    <textarea id="recommendation" name="recommendation" v-model="recommendation" rows="2" class="form-control" placeholder="Recomendaciones para la sustentación o difusión..."></textarea>
                                </div>
                            </div>
                        </div>

                        <div class="modal-footer bg-light">
                            <button type="button" class="btn btn-secondary rounded-pill" :disabled="isSubmitting" @click="showEvalModal = false">Cancelar</button>
                            <button type="submit" class="btn btn-iah-primary rounded-pill px-4 fw-bold" :disabled="isSubmitting || !canEvaluate(selectedAssignment)">
                                Registrar Evaluación Oficial
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `
};
