import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'ProjectWizardView',
    setup() {
        const { ref, reactive, onMounted, computed } = Vue;
        const router = VueRouter.useRouter();

        const currentStep = ref(1);
        const isSaving = ref(false);
        const programs = ref([]);
        const communities = ref([]);
        const collections = ref([]);
        const projectTypes = ref([]);
        const academicPeriods = ref([]);

        // Form state
        const form = reactive({
            title: '',
            alternative_title: '',
            abstract: '',
            abstract_en: '',
            academic_program_id: '',
            community_id: '',
            collection_id: '',
            project_type_id: '',
            academic_period_id: '',
            academic_cycle: 'VI',
            execution_year: new Date().getFullYear(),
            presentation_date: new Date().toISOString().split('T')[0],
            // Step 2: Participants
            authors: [
                { full_name: '', dni: '', student_code: '', email: '', is_main: 1 }
            ],
            advisors: [
                { full_name: '', dni: '', email: '', advisor_type: 'main' }
            ],
            // Step 3: Technical Description
            problem_statement: '',
            justification: '',
            general_objective: '',
            specific_objectives: '',
            methodology: '',
            solution_description: '',
            technologies_used: '',
            results: '',
            institutional_impact: '',
            social_impact: '',
            beneficiaries: '',
            conclusions: '',
            recommendations: '',
            video_url: '',
            demo_url: '',
            repository_url: '',
            // Step 4: Documents
            keywords: '',
            uploadedFile: null,
            // Step 5: Rights
            license_type: 'CC BY 4.0',
            access_level: 'public',
            embargo_lift_date: '',
            authorship_declared: false,
            publication_authorized: false,
            third_party_rights_ok: false
        });

        const fetchCatalogs = async () => {
            try {
                const [progRes, commRes, typeRes, perRes] = await Promise.all([
                    apiClient.get('/academic-programs'),
                    apiClient.get('/communities'),
                    apiClient.get('/project-types'),
                    apiClient.get('/academic-periods')
                ]);
                programs.value = progRes.data?.data || [];
                communities.value = commRes.data?.data || [];
                projectTypes.value = typeRes.data?.data || [];
                academicPeriods.value = perRes.data?.data || [];

                if (programs.value.length > 0) form.academic_program_id = programs.value[0].id;
                if (communities.value.length > 0) form.community_id = communities.value[0].id;
                if (projectTypes.value.length > 0) form.project_type_id = projectTypes.value[0].id;
                if (academicPeriods.value.length > 0) form.academic_period_id = academicPeriods.value[0].id;

                updateCollections();
            } catch (err) {
                console.error("Error al cargar catálogos en wizard:", err);
            }
        };

        const updateCollections = () => {
            const comm = communities.value.find(c => c.id == form.community_id);
            collections.value = comm ? (comm.collections || []) : [];
            if (collections.value.length > 0) {
                form.collection_id = collections.value[0].id;
            } else {
                form.collection_id = '';
            }
        };

        const addAuthor = () => {
            form.authors.push({ full_name: '', dni: '', student_code: '', email: '', is_main: 0 });
        };

        const removeAuthor = (index) => {
            if (form.authors.length > 1) {
                form.authors.splice(index, 1);
            }
        };

        const addAdvisor = () => {
            form.advisors.push({ full_name: '', dni: '', email: '', advisor_type: 'co_advisor' });
        };

        const removeAdvisor = (index) => {
            if (form.advisors.length > 1) {
                form.advisors.splice(index, 1);
            }
        };

        const handleFileUpload = (e) => {
            const file = e.target.files[0];
            if (file) {
                if (file.size > 50 * 1024 * 1024) {
                    Swal.fire('Archivo muy pesado', 'El tamaño máximo permitido es 50 MB.', 'warning');
                    e.target.value = '';
                    return;
                }
                form.uploadedFile = file;
            }
        };

        const nextStep = () => {
            // Validation per step
            if (currentStep.value === 1) {
                if (!form.title || !form.abstract || !form.academic_program_id || !form.community_id || !form.collection_id) {
                    Swal.fire('Campos requeridos', 'Por favor complete el título, resumen, programa, comunidad y colección.', 'warning');
                    return;
                }
            } else if (currentStep.value === 2) {
                if (!form.authors[0].full_name) {
                    Swal.fire('Autor requerido', 'Debe indicar al menos el nombre del autor principal.', 'warning');
                    return;
                }
            } else if (currentStep.value === 5) {
                if (!form.authorship_declared || !form.publication_authorized) {
                    Swal.fire('Declaraciones obligatorias', 'Debe aceptar la declaración de autoría y autorización de publicación.', 'warning');
                    return;
                }
            }
            currentStep.value++;
            window.scrollTo({ top: 120, behavior: 'smooth' });
        };

        const prevStep = () => {
            if (currentStep.value > 1) {
                currentStep.value--;
                window.scrollTo({ top: 120, behavior: 'smooth' });
            }
        };

        const saveProject = async (asDraft = false) => {
            const user = JSON.parse(localStorage.getItem('iah_user') || 'null');
            if (!user) {
                Swal.fire('Inicio de sesión requerido', 'Debe iniciar sesión para registrar proyectos.', 'info');
                router.push('/login');
                return;
            }

            const confirmResult = await Swal.fire({
                title: asDraft ? '¿Guardar como borrador?' : '¿Enviar proyecto a revisión?',
                text: asDraft
                    ? 'Podrás continuar editando tu expediente en cualquier momento.'
                    : 'El expediente será derivado a la Coordinación Académica para su revisión.',
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#123B6D',
                cancelButtonColor: '#6c757d',
                confirmButtonText: asDraft ? 'Sí, guardar borrador' : 'Sí, enviar expediente',
                cancelButtonText: 'Cancelar'
            });

            if (!confirmResult.isConfirmed) return;

            isSaving.value = true;

            const payload = {
                title: form.title,
                alternative_title: form.alternative_title,
                abstract: form.abstract,
                abstract_en: form.abstract_en,
                academic_program_id: form.academic_program_id,
                community_id: form.community_id,
                collection_id: form.collection_id,
                project_type_id: form.project_type_id,
                academic_period_id: form.academic_period_id,
                academic_cycle: form.academic_cycle,
                execution_year: form.execution_year,
                presentation_date: form.presentation_date,
                status: asDraft ? 'draft' : 'submitted',
                access_level: form.access_level,
                license_type: form.license_type,
                problem_statement: form.problem_statement,
                justification: form.justification,
                general_objective: form.general_objective,
                specific_objectives: form.specific_objectives,
                methodology: form.methodology,
                solution_description: form.solution_description,
                technologies_used: form.technologies_used,
                results: form.results,
                institutional_impact: form.institutional_impact,
                social_impact: form.social_impact,
                beneficiaries: form.beneficiaries,
                conclusions: form.conclusions,
                recommendations: form.recommendations,
                video_url: form.video_url,
                demo_url: form.demo_url,
                repository_url: form.repository_url,
                authors: form.authors,
                advisors: form.advisors,
                keywords: form.keywords.split(',').map(k => k.trim()).filter(Boolean)
            };

            try {
                const res = await apiClient.post('/projects', payload);
                const projectId = res.data?.data?.id;

                // If file is selected, upload it
                if (form.uploadedFile && projectId) {
                    const formData = new FormData();
                    formData.append('file', form.uploadedFile);
                    formData.append('project_id', projectId);
                    formData.append('file_category', 'final_report');
                    formData.append('access_level', form.access_level);

                    await apiClient.post('/files/upload', formData, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                    });
                }

                await Swal.fire({
                    title: asDraft ? 'Borrador Guardado' : '¡Proyecto Enviado!',
                    text: asDraft
                        ? 'Tu proyecto fue guardado en borrador con éxito.'
                        : 'El proyecto fue enviado correctamente y se ha notificado a la Coordinación Académica.',
                    icon: 'success',
                    confirmButtonColor: '#123B6D'
                });

                router.push('/estudiante/dashboard');
            } catch (err) {
                console.error("Error al registrar proyecto:", err);
                Swal.fire('Error', err.response?.data?.message || 'Ocurrió un error al registrar el proyecto.', 'error');
            } finally {
                isSaving.value = false;
            }
        };

        onMounted(() => {
            const token = localStorage.getItem('iah_token');
            const userStr = localStorage.getItem('iah_user');
            if (!token || !userStr) {
                Swal.fire({
                    title: 'Inicio de Sesión Requerido',
                    text: 'Debe iniciar sesión para registrar proyectos.',
                    icon: 'info',
                    confirmButtonColor: '#123B6D'
                });
                router.replace({ path: '/login', query: { redirect: '/registro-proyecto' } });
                return;
            }

            let user = null;
            try { user = JSON.parse(userStr); } catch {}
            const roles = user?.roles || [];
            const canCreate = roles.includes('student') || roles.includes('admin') || roles.includes('super_admin');
            if (!canCreate) {
                Swal.fire({
                    title: 'Acceso Restringido',
                    text: 'Su rol actual no tiene autorización para registrar nuevos proyectos.',
                    icon: 'warning',
                    confirmButtonColor: '#123B6D'
                });
                router.replace('/');
                return;
            }

            fetchCatalogs();
        });

        return {
            currentStep,
            isSaving,
            programs,
            communities,
            collections,
            projectTypes,
            academicPeriods,
            form,
            updateCollections,
            addAuthor,
            removeAuthor,
            addAdvisor,
            removeAdvisor,
            handleFileUpload,
            nextStep,
            prevStep,
            saveProject
        };
    },
    template: `
        <div class="project-wizard-view py-4">
            <div class="container" style="max-width: 950px;">
                <div class="text-center mb-4">
                    <span class="badge bg-iah-primary px-3 py-2 text-uppercase mb-2">Asistente de Registro</span>
                    <h2 class="fw-bold">Registro de Proyecto de Innovación y Aplicación Tecnológica</h2>
                    <p class="text-muted small">
                        Completa la información técnica, autores, evidencias y derechos para el ingreso al Repositorio Institucional.
                    </p>
                </div>

                <!-- STEPPER PROGRESS BAR -->
                <div class="card p-3 mb-4 shadow-sm border-0 rounded-4">
                    <div class="d-flex justify-content-between flex-wrap gap-2">
                        <div :class="['wizard-step', currentStep === 1 ? 'active' : '', currentStep > 1 ? 'completed' : '']" @click="currentStep = 1">
                            <div class="wizard-step-circle">1</div>
                            <span class="small fw-semibold d-none d-md-inline">Información General</span>
                        </div>
                        <div :class="['wizard-step', currentStep === 2 ? 'active' : '', currentStep > 2 ? 'completed' : '']" @click="currentStep >= 2 ? currentStep = 2 : null">
                            <div class="wizard-step-circle">2</div>
                            <span class="small fw-semibold d-none d-md-inline">Participantes</span>
                        </div>
                        <div :class="['wizard-step', currentStep === 3 ? 'active' : '', currentStep > 3 ? 'completed' : '']" @click="currentStep >= 3 ? currentStep = 3 : null">
                            <div class="wizard-step-circle">3</div>
                            <span class="small fw-semibold d-none d-md-inline">Descripción Técnica</span>
                        </div>
                        <div :class="['wizard-step', currentStep === 4 ? 'active' : '', currentStep > 4 ? 'completed' : '']" @click="currentStep >= 4 ? currentStep = 4 : null">
                            <div class="wizard-step-circle">4</div>
                            <span class="small fw-semibold d-none d-md-inline">Documentos</span>
                        </div>
                        <div :class="['wizard-step', currentStep === 5 ? 'active' : '', currentStep > 5 ? 'completed' : '']" @click="currentStep >= 5 ? currentStep = 5 : null">
                            <div class="wizard-step-circle">5</div>
                            <span class="small fw-semibold d-none d-md-inline">Derechos</span>
                        </div>
                        <div :class="['wizard-step', currentStep === 6 ? 'active' : '']" @click="currentStep === 6 ? currentStep = 6 : null">
                            <div class="wizard-step-circle">6</div>
                            <span class="small fw-semibold d-none d-md-inline">Revisión y Envío</span>
                        </div>
                    </div>
                </div>

                <!-- STEP 1: INFORMACIÓN GENERAL -->
                <div v-if="currentStep === 1" class="card p-4 border-0 shadow-sm rounded-4 mb-4">
                    <h5 class="fw-bold text-iah-primary mb-3">Paso 1: Información General del Proyecto</h5>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Título Oficial del Proyecto <span class="text-danger">*</span></label>
                        <input type="text" v-model="form.title" class="form-control" placeholder="Ej: Sistema Web Progresivo para la Trazabilidad de Cacao en Tocache" required>
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Título Alternativo (Inglés / Secundario)</label>
                        <input type="text" v-model="form.alternative_title" class="form-control" placeholder="Ej: Progressive Web Application for Cacao Traceability...">
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Programa de Estudios <span class="text-danger">*</span></label>
                            <select v-model="form.academic_program_id" class="form-select" required>
                                <option v-for="p in programs" :key="p.id" :value="p.id">{{ p.name }} ({{ p.code }})</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Tipo de Proyecto <span class="text-danger">*</span></label>
                            <select v-model="form.project_type_id" class="form-select" required>
                                <option v-for="t in projectTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
                            </select>
                        </div>
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Comunidad Académica <span class="text-danger">*</span></label>
                            <select v-model="form.community_id" @change="updateCollections()" class="form-select" required>
                                <option v-for="c in communities" :key="c.id" :value="c.id">{{ c.name }}</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Colección <span class="text-danger">*</span></label>
                            <select v-model="form.collection_id" class="form-select" required>
                                <option v-for="coll in collections" :key="coll.id" :value="coll.id">{{ coll.name }}</option>
                            </select>
                        </div>
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-4">
                            <label class="form-label fw-semibold">Año de Ejecución <span class="text-danger">*</span></label>
                            <input type="number" v-model="form.execution_year" class="form-control" required>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label fw-semibold">Periodo Académico</label>
                            <select v-model="form.academic_period_id" class="form-select">
                                <option v-for="per in academicPeriods" :key="per.id" :value="per.id">{{ per.code }}</option>
                            </select>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label fw-semibold">Ciclo Académico</label>
                            <select v-model="form.academic_cycle" class="form-select">
                                <option value="V">Ciclo V</option>
                                <option value="VI">Ciclo VI</option>
                                <option value="Egresado">Egresado / Titulación</option>
                            </select>
                        </div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Resumen Académico (Español) <span class="text-danger">*</span></label>
                        <textarea v-model="form.abstract" rows="4" class="form-control" placeholder="Describe el objetivo, metodología, resultados principales y conclusiones..." required></textarea>
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Abstract (Inglés)</label>
                        <textarea v-model="form.abstract_en" rows="3" class="form-control" placeholder="Optional abstract in English..."></textarea>
                    </div>
                </div>

                <!-- STEP 2: PARTICIPANTES -->
                <div v-else-if="currentStep === 2" class="card p-4 border-0 shadow-sm rounded-4 mb-4">
                    <h5 class="fw-bold text-iah-primary mb-3">Paso 2: Participantes e Investigadores</h5>

                    <h6 class="fw-bold text-dark mb-2">Autores del Proyecto</h6>
                    <div v-for="(author, idx) in form.authors" :key="idx" class="card p-3 mb-3 bg-light border">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <span class="small fw-bold text-muted">Autor #{{ idx + 1 }} {{ author.is_main ? '(Principal)' : '(Coautor)' }}</span>
                            <button v-if="idx > 0" type="button" @click="removeAuthor(idx)" class="btn btn-sm btn-outline-danger py-0 px-2">
                                <i class="bi bi-trash"></i> Eliminar
                            </button>
                        </div>
                        <div class="row g-2">
                            <div class="col-md-6">
                                <input type="text" v-model="author.full_name" class="form-control form-control-sm" placeholder="Apellidos y Nombres completos *" required>
                            </div>
                            <div class="col-md-3">
                                <input type="text" v-model="author.dni" class="form-control form-control-sm" placeholder="DNI (Privado)">
                            </div>
                            <div class="col-md-3">
                                <input type="text" v-model="author.student_code" class="form-control form-control-sm" placeholder="Código de Estudiante">
                            </div>
                        </div>
                    </div>
                    <button type="button" @click="addAuthor()" class="btn btn-outline-primary btn-sm rounded-pill mb-4">
                        <i class="bi bi-person-plus me-1"></i> Agregar Coautor
                    </button>

                    <h6 class="fw-bold text-dark mb-2">Docente Asesor y Coasesor</h6>
                    <div v-for="(adv, idx) in form.advisors" :key="'adv-' + idx" class="card p-3 mb-3 bg-light border">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <span class="small fw-bold text-muted">{{ adv.advisor_type === 'main' ? 'Asesor Principal' : 'Coasesor' }}</span>
                            <button v-if="idx > 0" type="button" @click="removeAdvisor(idx)" class="btn btn-sm btn-outline-danger py-0 px-2">
                                <i class="bi bi-trash"></i> Eliminar
                            </button>
                        </div>
                        <div class="row g-2">
                            <div class="col-md-6">
                                <input type="text" v-model="adv.full_name" class="form-control form-control-sm" placeholder="Nombre completo del Asesor">
                            </div>
                            <div class="col-md-3">
                                <input type="text" v-model="adv.dni" class="form-control form-control-sm" placeholder="DNI">
                            </div>
                            <div class="col-md-3">
                                <input type="email" v-model="adv.email" class="form-control form-control-sm" placeholder="Correo institucional">
                            </div>
                        </div>
                    </div>
                    <button type="button" @click="addAdvisor()" class="btn btn-outline-secondary btn-sm rounded-pill">
                        <i class="bi bi-person-plus me-1"></i> Agregar Coasesor
                    </button>
                </div>

                <!-- STEP 3: DESCRIPCIÓN TÉCNICA -->
                <div v-else-if="currentStep === 3" class="card p-4 border-0 shadow-sm rounded-4 mb-4">
                    <h5 class="fw-bold text-iah-primary mb-3">Paso 3: Descripción Técnica de la Solución</h5>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Planteamiento del Problema</label>
                        <textarea v-model="form.problem_statement" rows="2" class="form-control" placeholder="¿Qué problemática específica de Tocache o la región busca resolver?"></textarea>
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Justificación</label>
                        <textarea v-model="form.justification" rows="2" class="form-control" placeholder="Relevancia tecnológica, social y productiva..."></textarea>
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Objetivo General</label>
                            <textarea v-model="form.general_objective" rows="2" class="form-control"></textarea>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Metodología Aplicada</label>
                            <textarea v-model="form.methodology" rows="2" class="form-control" placeholder="Ej: Scrum, experimental, diseño de bloques..."></textarea>
                        </div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Tecnologías / Herramientas Utilizadas</label>
                        <input type="text" v-model="form.technologies_used" class="form-control" placeholder="Ej: Vue.js 3, PHP 8.3, MySQL, ESP32, MQTT, Leaflet.js">
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Resultados Obtenidos y Evidencias</label>
                        <textarea v-model="form.results" rows="3" class="form-control" placeholder="Métricas, ahorro de tiempo, reducción de mermas, pruebas de usuario..."></textarea>
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Conclusiones</label>
                            <textarea v-model="form.conclusions" rows="2" class="form-control"></textarea>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Recomendaciones</label>
                            <textarea v-model="form.recommendations" rows="2" class="form-control"></textarea>
                        </div>
                    </div>

                    <div class="row g-2">
                        <div class="col-md-4">
                            <label class="form-label small fw-semibold">URL de Demostración</label>
                            <input type="url" v-model="form.demo_url" class="form-control form-control-sm" placeholder="https://...">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label small fw-semibold">URL de Video / Pitch</label>
                            <input type="url" v-model="form.video_url" class="form-control form-control-sm" placeholder="https://youtube.com/...">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label small fw-semibold">Repositorio de Código</label>
                            <input type="url" v-model="form.repository_url" class="form-control form-control-sm" placeholder="https://github.com/...">
                        </div>
                    </div>
                </div>

                <!-- STEP 4: DOCUMENTOS Y EVIDENCIAS -->
                <div v-else-if="currentStep === 4" class="card p-4 border-0 shadow-sm rounded-4 mb-4">
                    <h5 class="fw-bold text-iah-primary mb-3">Paso 4: Evidencias y Documentos Adjuntos</h5>

                    <div class="mb-4">
                        <label class="form-label fw-semibold">Informe Final de Proyecto (Formato PDF) <span class="text-danger">*</span></label>
                        <div class="p-4 border border-2 border-dashed rounded-4 text-center bg-light">
                            <i class="bi bi-cloud-arrow-up display-4 text-iah-primary mb-2"></i>
                            <h6 class="fw-bold">Selecciona o arrastra el archivo PDF del informe final</h6>
                            <p class="small text-muted mb-3">Máximo 50 MB. Se verificará el contenido real y la integridad mediante hash SHA-256.</p>
                            <input type="file" @change="handleFileUpload" accept=".pdf" class="form-control w-auto mx-auto">
                            <div v-if="form.uploadedFile" class="mt-2 text-success small fw-bold">
                                <i class="bi bi-check-circle-fill me-1"></i> Archivo seleccionado: {{ form.uploadedFile.name }} ({{ (form.uploadedFile.size / 1024).toFixed(1) }} KB)
                            </div>
                        </div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold">Palabras clave (separadas por comas) <span class="text-danger">*</span></label>
                        <input type="text" v-model="form.keywords" class="form-control" placeholder="Ej: Trazabilidad, Cacao, PWA, Tocache, Agricultura Digital">
                        <div class="form-text small">Ingresa términos representativos para facilitar la indexación en buscadores y OAI-PMH.</div>
                    </div>
                </div>

                <!-- STEP 5: DERECHOS Y AUTORIZACIÓN -->
                <div v-else-if="currentStep === 5" class="card p-4 border-0 shadow-sm rounded-4 mb-4">
                    <h5 class="fw-bold text-iah-primary mb-3">Paso 5: Derechos, Licenciamiento y Autorización</h5>

                    <div class="row g-3 mb-4">
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Tipo de Licencia de Publicación</label>
                            <select v-model="form.license_type" class="form-select">
                                <option value="CC BY 4.0">Creative Commons Atribución 4.0 Internacional (CC BY 4.0)</option>
                                <option value="CC BY-NC 4.0">Creative Commons Atribución-NoComercial 4.0 (CC BY-NC 4.0)</option>
                                <option value="CC BY-NC-ND 4.0">Atribución-NoComercial-SinDerivadas (CC BY-NC-ND 4.0)</option>
                                <option value="Derechos Reservados">Todos los derechos reservados (Institucional)</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-semibold">Nivel de Acceso</label>
                            <select v-model="form.access_level" class="form-select">
                                <option value="public">Acceso Abierto (Público a nivel mundial)</option>
                                <option value="restricted">Acceso Restringido (Solo comunidad IES Alto Huallaga)</option>
                                <option value="embargoed">Acceso Embargado (Con fecha de liberación futura)</option>
                            </select>
                        </div>
                    </div>

                    <div class="card p-3 bg-light border mb-4">
                        <h6 class="fw-bold text-dark mb-3">Declaraciones Juradas Académicas</h6>

                        <div class="form-check mb-2">
                            <input class="form-check-input" type="checkbox" v-model="form.authorship_declared" id="chkAuthor">
                            <label class="form-check-label small" for="chkAuthor">
                                <strong>Declaración de Autoría:</strong> Declaro bajo juramento que este proyecto es de mi autoría intelectual exclusiva y/o de los coautores registrados, no contiene plagio y las fuentes han sido debidamente citadas según normas APA 7.ª edición.
                            </label>
                        </div>

                        <div class="form-check mb-2">
                            <input class="form-check-input" type="checkbox" v-model="form.publication_authorized" id="chkPub">
                            <label class="form-check-label small" for="chkPub">
                                <strong>Autorización de Difusión Institucional:</strong> Autorizo al IES Alto Huallaga a preservar, digitalizar, catalogar y difundir este trabajo en el Repositorio Institucional sin fines de lucro.
                            </label>
                        </div>

                        <div class="form-check">
                            <input class="form-check-input" type="checkbox" v-model="form.third_party_rights_ok" id="chkRights">
                            <label class="form-check-label small" for="chkRights">
                                <strong>Protección de Datos:</strong> Confirmo que el contenido respeta la Ley N.° 29733 (Ley de Protección de Datos Personales del Perú) y no expone secretos comerciales indebidos.
                            </label>
                        </div>
                    </div>
                </div>

                <!-- STEP 6: REVISIÓN Y ENVÍO -->
                <div v-else-if="currentStep === 6" class="card p-4 border-0 shadow-sm rounded-4 mb-4">
                    <h5 class="fw-bold text-iah-primary mb-3">Paso 6: Revisión Final del Expediente</h5>

                    <div class="alert alert-info small mb-4">
                        <i class="bi bi-info-circle-fill me-1"></i> Por favor verifica la información antes de enviar. Si aún tienes datos pendientes por confirmar, puedes <strong>Guardar como Borrador</strong> y completarlo más tarde.
                    </div>

                    <div class="card p-3 bg-light border mb-3">
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <strong class="text-iah-primary">Título:</strong>
                            <span class="text-end fw-semibold text-dark">{{ form.title }}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <strong class="text-iah-primary">Programa:</strong>
                            <span>{{ (programs.find(p => p.id == form.academic_program_id) || {}).name }}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <strong class="text-iah-primary">Autores:</strong>
                            <span>{{ form.authors.map(a => a.full_name).join(', ') }}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <strong class="text-iah-primary">Asesor:</strong>
                            <span>{{ form.advisors[0]?.full_name || 'No especificado' }}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <strong class="text-iah-primary">Documento:</strong>
                            <span :class="form.uploadedFile ? 'text-success fw-bold' : 'text-danger'">
                                {{ form.uploadedFile ? form.uploadedFile.name : 'Ningún archivo adjuntado' }}
                            </span>
                        </div>
                        <div class="d-flex justify-content-between">
                            <strong class="text-iah-primary">Licencia:</strong>
                            <span>{{ form.license_type }} ({{ form.access_level === 'restricted' ? 'Acceso Restringido' : (form.access_level === 'embargoed' ? 'Acceso Embargado' : 'Acceso Abierto') }})</span>
                        </div>
                    </div>
                </div>

                <!-- NAVIGATION BUTTONS -->
                <div class="d-flex justify-content-between align-items-center">
                    <button v-if="currentStep > 1" type="button" @click="prevStep()" class="btn btn-outline-secondary rounded-pill px-4">
                        <i class="bi bi-arrow-left me-1"></i> Anterior
                    </button>
                    <div v-else></div>

                    <div class="d-flex gap-2">
                        <button type="button" @click="saveProject(true)" :disabled="isSaving" class="btn btn-outline-primary rounded-pill px-4">
                            <i class="bi bi-save me-1"></i> Guardar Borrador
                        </button>
                        <button v-if="currentStep < 6" type="button" @click="nextStep()" class="btn btn-iah-primary rounded-pill px-4">
                            Siguiente <i class="bi bi-arrow-right ms-1"></i>
                        </button>
                        <button v-else type="button" @click="saveProject(false)" :disabled="isSaving" class="btn btn-success rounded-pill px-4 fw-bold">
                            <i class="bi bi-send-check me-1"></i> Enviar Expediente Definitivo
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `
};
