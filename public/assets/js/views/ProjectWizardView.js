import apiClient, { API_BASE } from '../api.js';

const steps = ['Información general', 'Participantes', 'Descripción técnica', 'Documentos', 'Derechos', 'Revisión y envío'];
const purposes = {
    formativo: 'Formativo',
    titulacion: 'Titulación',
    docente: 'Docente'
};
const innovationAreas = {
    bien: 'Bien', servicio: 'Servicio', proceso: 'Proceso', marketing: 'Estrategia de marketing', organizacion: 'Gestión organizacional'
};
const declarations = ['authorship_declared', 'publication_authorized', 'third_party_rights_ok'];
const isChecked = value => value === true || value === 1 || value === '1';
const inCatalog = (catalog, id) => catalog.some(entry => entry.id == id);
const emptyAuthor = programId => ({
    full_name: '', dni: '', student_code: '', email: '', is_main: 0, academic_program_id: programId
});
const emptyAdvisor = advisor_type => ({ full_name: '', dni: '', email: '', advisor_type });

function errorMessages(error) {
    const data = error.response?.data;
    const details = value => value && typeof value === 'object'
        ? Object.values(value).flatMap(details)
        : [value];
    return [...new Set([data?.message || error.message, ...details(data?.errors)].filter(Boolean))];
}

export default {
    name: 'ProjectWizardView',
    setup() {
        const { ref, reactive, onMounted, computed, nextTick, watch } = Vue;
        const router = VueRouter.useRouter();
        const route = VueRouter.useRoute();

        const currentStep = ref(1);
        const stepHeading = ref(null);
        const errorSummary = ref(null);
        const errors = ref([]);
        const loading = ref(true);
        const loadFailed = ref(false);
        const projectId = ref(null);
        const observed = ref(false);
        const uploadedFile = ref(null);
        const savedReport = ref('');
        const canTeach = ref(false);
        const canRegister = ref(true);
        const isStudent = ref(false);
        const isSaving = ref(false);
        const programs = ref([]);
        const communities = ref([]);
        const projectTypes = ref([]);
        const academicPeriods = ref([]);

        // Form state
        const initialForm = () => ({
            title: '',
            alternative_title: '',
            abstract: '',
            abstract_en: '',
            purpose: canTeach.value && !isStudent.value ? 'docente' : 'formativo',
            innovation_area: '',
            academic_program_id: '',
            community_id: '',
            collection_id: '',
            project_type_id: '',
            academic_period_id: '',
            academic_cycle: 'VI',
            execution_year: new Date().getFullYear(),
            presentation_date: new Date().toISOString().split('T')[0],
            // Step 2: Participants
            authors: [{ ...emptyAuthor(''), is_main: 1 }],
            advisors: [emptyAdvisor('main')],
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
            // Step 5: Rights
            license_type: 'CC BY 4.0',
            access_level: 'public',
            authorship_declared: false,
            publication_authorized: false,
            third_party_rights_ok: false
        });
        const form = reactive(initialForm());
        const collections = computed(() =>
            communities.value.find(c => c.id == form.community_id)?.collections || []
        );
        const typeSlug = computed(() => projectTypes.value.find(t => t.id == form.project_type_id)?.slug);
        const degreeTypeSlugs = ['aplicacion-profesional', 'titulacion'];
        const requiresDegree = computed(() => degreeTypeSlugs.includes(typeSlug.value));
        const availableProjectTypes = computed(() => canRegister.value
            ? projectTypes.value
            : projectTypes.value.filter(type => !degreeTypeSlugs.includes(type.slug)));
        const availablePurposes = computed(() => Object.fromEntries(
            Object.entries(purposes).filter(([key]) => key === 'docente' ? canTeach.value : canRegister.value)
        ));
        const isDegree = computed(() => form.purpose === 'titulacion');
        const isInnovation = computed(() => typeSlug.value === 'innovacion-tecnologica');
        const multidisciplinary = computed(() =>
            new Set(form.authors.map(a => Number(a.academic_program_id)).filter(Boolean)).size > 1
        );
        const keywords = computed(() => form.keywords.split(',').map(k => k.trim()).filter(Boolean));
        const draftLabel = computed(() => observed.value ? 'Guardar cambios' : 'Guardar borrador');
        const reportName = computed(() => uploadedFile.value?.name || savedReport.value);
        const updateCollections = () => { form.collection_id = collections.value[0]?.id || ''; };
        const updatePurpose = () => {
            if (!canRegister.value) {
                form.purpose = 'docente';
                return;
            }
            if (requiresDegree.value) form.purpose = 'titulacion';
        };
        watch(() => form.academic_program_id, programId => {
            form.authors[0].academic_program_id = programId;
        });

        const loadProject = (project) => {
            if (!['draft', 'observed'].includes(project?.status)) {
                throw new Error('Solo se pueden editar borradores o proyectos observados.');
            }
            if (project.purpose === 'docente' && !canTeach.value) {
                throw new Error('Tu rol no permite editar un proyecto docente.');
            }
            observed.value = project.status === 'observed';
            // Solo copiar los campos editables, nunca el estado ni los metadatos del expediente.
            for (const key of Object.keys(form)) {
                if (!['authors', 'advisors', 'keywords'].includes(key)) {
                    form[key] = project[key] ?? form[key];
                }
            }
            declarations.forEach(key => { form[key] = isChecked(project[key]); });
            form.keywords = (project.keywords || []).map(k => k.keyword ?? k).join(', ');
            const report = project.files?.find(file =>
                file.file_category === 'final_report' && file.mime_type === 'application/pdf'
            );
            savedReport.value = report ? report.original_name || 'Informe final PDF' : '';

            // El primer registro de cada grupo es el único principal, incluso en borradores antiguos.
            const authors = [...(project.authors || [])];
            const main = authors.findIndex(a => isChecked(a.is_main));
            if (main > 0) authors.unshift(...authors.splice(main, 1));
            if (!authors.length) authors.push(emptyAuthor(form.academic_program_id));
            form.authors = authors.map((author, index) => ({
                ...author,
                is_main: index === 0 ? 1 : 0,
                academic_program_id: index === 0 ? form.academic_program_id : author.academic_program_id || ''
            }));
            const advisors = [...(project.advisors || [])];
            const advisor = advisors.findIndex(a => a.advisor_type === 'main');
            if (advisor === -1) advisors.unshift(emptyAdvisor('main'));
            else if (advisor > 0) advisors.unshift(...advisors.splice(advisor, 1));
            form.advisors = advisors.map((entry, index) => ({
                ...entry, advisor_type: index === 0 ? 'main' : 'co_advisor'
            }));
        };

        const loadWizard = async (id) => {
            if (projectId.value && String(projectId.value) === id) return;
            loading.value = true;
            loadFailed.value = false;
            errors.value = [];
            currentStep.value = 1;
            projectId.value = null;
            observed.value = false;
            savedReport.value = '';
            uploadedFile.value = null;
            Object.assign(form, initialForm());
            try {
                if (id !== undefined && (typeof id !== 'string' || !/^[1-9]\d*$/.test(id))) {
                    throw new Error('El identificador del proyecto no es válido.');
                }
                const [progRes, commRes, typeRes, perRes, projectRes] = await Promise.all([
                    apiClient.get('/academic-programs'),
                    apiClient.get('/communities'),
                    apiClient.get('/project-types'),
                    apiClient.get('/academic-periods'),
                    id ? apiClient.get(`/projects/${id}`) : null
                ]);
                if (id !== route.query.editar) return;
                programs.value = progRes.data?.data || [];
                communities.value = commRes.data?.data || [];
                projectTypes.value = typeRes.data?.data || [];
                academicPeriods.value = perRes.data?.data || [];

                if (id) {
                    loadProject(projectRes.data?.data);
                    projectId.value = id;
                } else {
                    form.academic_program_id = programs.value[0]?.id || '';
                    form.community_id = communities.value[0]?.id || '';
                    form.project_type_id = availableProjectTypes.value[0]?.id || '';
                    form.academic_period_id = academicPeriods.value[0]?.id || '';
                    updateCollections();
                }
                updatePurpose();
            } catch (err) {
                if (id !== route.query.editar) return;
                loadFailed.value = true;
                errors.value = ['No se pudo cargar el registro.', ...errorMessages(err)];
            } finally {
                if (id === route.query.editar) loading.value = false;
            }
        };

        const addAuthor = () => {
            form.authors.push(emptyAuthor(form.academic_program_id));
        };

        const removeAuthor = (index) => {
            if (form.authors.length > 1) {
                form.authors.splice(index, 1);
            }
        };

        const addAdvisor = () => {
            form.advisors.push(emptyAdvisor('co_advisor'));
        };

        const removeAdvisor = (index) => {
            if (form.advisors.length > 1) {
                form.advisors.splice(index, 1);
            }
        };

        const goToStep = async (step, messages = []) => {
            currentStep.value = step;
            errors.value = messages;
            await nextTick();
            const target = messages.length ? errorSummary.value : stepHeading.value;
            target?.focus();
            target?.scrollIntoView({ block: 'center' });
        };

        const handleFileUpload = (e) => {
            const file = e.target.files[0];
            uploadedFile.value = null;
            if (!file) return;
            if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf') ||
                !file.size || file.size > 50 * 1024 * 1024) {
                e.target.value = '';
                goToStep(4, ['Selecciona un PDF no vacío de hasta 50 MB.']);
                return;
            }
            errors.value = [];
            uploadedFile.value = file;
        };

        // Se puede recorrer el asistente incompleto. Solo el envío exige el expediente íntegro.
        const validate = (asDraft) => {
            const issues = [];
            const requireText = (field, message) => {
                if (!form[field]?.trim()) issues.push(message);
            };
            const fail = step => {
                goToStep(step, issues);
                return false;
            };
            requireText('title', 'Escribe el título del proyecto.');
            if (!inCatalog(programs.value, form.academic_program_id)) issues.push('Elige el programa de estudios.');
            if (!inCatalog(communities.value, form.community_id)) issues.push('Elige una comunidad.');
            if (!inCatalog(collections.value, form.collection_id)) issues.push('Selecciona una colección de la comunidad.');
            if (!inCatalog(projectTypes.value, form.project_type_id)) issues.push('Elige el tipo de proyecto.');
            if (!Object.hasOwn(availablePurposes.value, form.purpose)) {
                issues.push('Selecciona una finalidad permitida para tu rol.');
            }
            if (!canRegister.value && requiresDegree.value) {
                issues.push('Su perfil solo permite proyectos docentes. Elija un tipo que no sea de titulación.');
            }
            if (requiresDegree.value && !isDegree.value) issues.push('Este tipo de proyecto exige la finalidad de titulación.');
            if (!asDraft) {
                requireText('abstract', 'Completa el resumen académico.');
                if (!form.execution_year) issues.push('Indica el año de ejecución.');
            }
            if (issues.length) return fail(1);
            if (asDraft) return true;

            if (form.authors.filter(a => a.is_main).length !== 1 || !form.authors[0].is_main) {
                issues.push('El primer autor debe ser el único autor principal.');
            }
            form.authors.forEach((author, index) => {
                if (!author.full_name?.trim()) issues.push(`Autor ${index + 1}: indica el nombre completo.`);
                if (!inCatalog(programs.value, author.academic_program_id)) {
                    issues.push(`Autor ${index + 1}: elige un programa de estudios.`);
                }
            });
            if (isDegree.value && form.authors.length > (multidisciplinary.value ? 4 : 2)) {
                issues.push('En titulación se admiten hasta 2 autores de un solo programa o hasta 4 en un equipo multidisciplinario.');
            }
            if (form.purpose !== 'docente' && form.advisors.filter(a => a.advisor_type === 'main' && a.full_name?.trim()).length !== 1) {
                issues.push('Indica el nombre del asesor principal.');
            }
            if (issues.length) return fail(2);

            requireText('problem_statement', 'Describe el problema.');
            if (isDegree.value) requireText('justification', 'Justifica el trabajo de aplicación profesional.');
            requireText('methodology', 'Describe la metodología.');
            requireText('solution_description', 'Describe la solución.');
            if (isInnovation.value) {
                if (!Object.hasOwn(innovationAreas, form.innovation_area)) issues.push('Elige el ámbito de mejora.');
                requireText('technologies_used', 'Indica la tecnología nueva o disponible utilizada.');
            }
            requireText('results', 'Indica los resultados obtenidos.');
            if (issues.length) return fail(3);

            if (!reportName.value) issues.push('Adjunta el informe final en PDF.');
            if (!keywords.value.length) issues.push('Escribe al menos una palabra clave.');
            if (issues.length) return fail(4);
            if (!declarations.every(key => form[key])) {
                issues.push('Para enviar, confirma la autoría, la autorización de publicación y el respeto de los derechos de terceros.');
                return fail(5);
            }
            return true;
        };

        const saveProject = async (asDraft = false) => {
            if (loading.value || loadFailed.value || isSaving.value) return;
            if (!localStorage.getItem('iah_user') || !localStorage.getItem('iah_token')) {
                Swal.fire('Inicio de sesión requerido', 'Debe iniciar sesión para registrar proyectos.', 'info');
                router.push({ path: '/login', query: { redirect: route.fullPath } });
                return;
            }
            if (!validate(asDraft)) return;

            isSaving.value = true;
            const confirmResult = await Swal.fire({
                title: asDraft ? `¿${draftLabel.value}?` : '¿Enviar proyecto a revisión?',
                text: asDraft
                    ? 'Podrás continuar editando tu expediente en cualquier momento.'
                    : 'El expediente será derivado a la Coordinación Académica para su revisión.',
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#123B6D',
                cancelButtonColor: '#6c757d',
                confirmButtonText: asDraft ? 'Sí, guardar' : 'Sí, enviar expediente',
                cancelButtonText: 'Cancelar'
            });

            if (!confirmResult.isConfirmed) {
                isSaving.value = false;
                return;
            }
            errors.value = [];
            const payload = {
                ...form,
                title: form.title.trim(),
                academic_period_id: form.academic_period_id || null,
                execution_year: form.execution_year || new Date().getFullYear(),
                authors: form.authors.map(a => ({
                    ...a, academic_program_id: a.is_main ? form.academic_program_id : a.academic_program_id
                })),
                advisors: form.advisors.filter(a => a.full_name?.trim() || a.dni || a.email),
                keywords: keywords.value
            };

            let failure = 'No se pudo guardar el proyecto.';
            try {
                if (projectId.value) {
                    await apiClient.put(`/projects/${projectId.value}`, payload);
                } else {
                    const res = await apiClient.post('/projects', { ...payload, status: 'draft' });
                    projectId.value = res.data?.data?.id;
                    if (!projectId.value) throw new Error('El servidor no devolvió el identificador del proyecto.');
                    // Conservar el borrador antes de subir el archivo o intentar el envío.
                    await router.replace({ path: '/registro-proyecto', query: { editar: String(projectId.value) } });
                }
                if (uploadedFile.value) {
                    failure = 'Se guardaron los datos, pero no se pudo subir el informe. Reintenta desde este registro.';
                    const formData = new FormData();
                    formData.append('file', uploadedFile.value);
                    formData.append('project_id', projectId.value);
                    formData.append('file_category', 'final_report');
                    formData.append('access_level', form.access_level);

                    await apiClient.post('/files/upload', formData, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                    });
                    savedReport.value = uploadedFile.value.name;
                    uploadedFile.value = null;
                }
                if (!asDraft) {
                    failure = 'Se guardó el proyecto, pero no se pudo enviar a revisión.';
                    await apiClient.post(`/projects/${projectId.value}/submit`);
                }

                await Swal.fire({
                    title: asDraft ? 'Cambios guardados' : '¡Proyecto enviado!',
                    text: asDraft
                        ? 'Podrás seguir editando el proyecto antes de enviarlo a revisión.'
                        : 'El proyecto fue enviado correctamente y se ha notificado a la Coordinación Académica.',
                    icon: 'success',
                    confirmButtonColor: '#123B6D'
                });

                router.push(isStudent.value ? '/estudiante/dashboard' : `/proyecto/${projectId.value}`);
            } catch (err) {
                goToStep(currentStep.value, [failure, ...errorMessages(err)]);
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
                router.replace({ path: '/login', query: { redirect: route.fullPath } });
                return;
            }

            let user = null;
            try { user = JSON.parse(userStr); } catch {}
            const roles = user?.roles || [];
            const permissions = Array.isArray(user?.permissions) ? user.permissions : null;
            isStudent.value = roles.includes('student');
            canTeach.value = ['advisor', 'evaluator', 'coordinator', 'admin', 'super_admin'].some(role => roles.includes(role));
            canRegister.value = permissions
                ? permissions.includes('projects.create') || roles.includes('super_admin')
                : roles.some(role => ['student', 'admin', 'super_admin'].includes(role));
            if (!isStudent.value && !canTeach.value) {
                Swal.fire({
                    title: 'Acceso Restringido',
                    text: 'Su rol actual no tiene autorización para registrar nuevos proyectos.',
                    icon: 'warning',
                    confirmButtonColor: '#123B6D'
                });
                router.replace('/');
                return;
            }

            const wizardPath = route.path;
            watch(() => route.query.editar, id => {
                if (route.path === wizardPath) loadWizard(id);
            }, { immediate: true });
        });

        return {
            projectsUrl: `${API_BASE}/projects`,
            steps, stepHeading, errors, errorSummary, loading, loadFailed,
            purposes, availablePurposes, canTeach, canRegister, isDegree, isInnovation, requiresDegree, updatePurpose,
            innovationAreas, multidisciplinary, draftLabel, observed, projectId,
            uploadedFile, savedReport, reportName,
            currentStep,
            isSaving,
            programs,
            communities,
            collections,
            projectTypes,
            availableProjectTypes,
            academicPeriods,
            form,
            updateCollections,
            addAuthor,
            removeAuthor,
            addAdvisor,
            removeAdvisor,
            handleFileUpload,
            goToStep,
            saveProject
        };
    },
    template: `
        <div class="project-wizard-view py-4">
            <div class="container" style="max-width: 950px;">
                <div class="text-center mb-4">
                    <span class="badge bg-iah-primary px-3 py-2 text-uppercase mb-2">Asistente de Registro</span>
                    <h2 id="wizard-title" class="fw-bold">{{ projectId ? 'Edición del proyecto' : 'Registro de Proyecto de Innovación y Aplicación Tecnológica' }}</h2>
                    <p class="text-muted small">
                        <template v-if="observed">Corrige las observaciones y vuelve a enviar el expediente. Guardar cambios no lo envía a revisión.</template>
                        <template v-else>Para guardar un borrador basta con el título, la finalidad, el programa, el tipo, la comunidad y la colección.</template>
                        Los campos con * son obligatorios para el envío.
                    </p>
                </div>

                <p v-if="loading" role="status" class="text-center">Cargando el registro…</p>
                <form v-else :action="projectsUrl" method="post" aria-labelledby="wizard-title" novalidate
                    @submit.prevent="currentStep < steps.length ? goToStep(currentStep + 1) : saveProject(false)">
                <!-- STEPPER PROGRESS BAR -->
                <nav v-if="!loadFailed" aria-label="Pasos del registro" class="card p-2 mb-4 shadow-sm border-0 rounded-4">
                    <div class="d-flex justify-content-between flex-wrap gap-1">
                        <button v-for="(step, idx) in steps" :key="step" type="button" :disabled="isSaving"
                            class="wizard-step border-0 bg-transparent px-0 py-2" :class="{ active: currentStep === idx + 1, completed: currentStep > idx + 1 }"
                            :aria-current="currentStep === idx + 1 ? 'step' : null" :aria-label="'Paso ' + (idx + 1) + ': ' + step"
                            @click="goToStep(idx + 1)">
                            <span class="wizard-step-circle">{{ idx + 1 }}</span>
                            <span class="small fw-semibold d-none d-lg-inline">{{ step }}</span>
                        </button>
                    </div>
                </nav>
                <div v-if="errors.length" ref="errorSummary" tabindex="-1" role="alert" class="alert alert-danger text-break">
                    <ul class="mb-0"><li v-for="(message, idx) in errors" :key="idx">{{ message }}</li></ul>
                </div>

                <fieldset v-if="!loadFailed" :disabled="isSaving" class="card p-3 p-md-4 border-0 shadow-sm rounded-4 mb-4">
                    <legend ref="stepHeading" tabindex="-1" class="h5 fw-bold text-iah-primary mb-3">
                        Paso {{ currentStep }}: {{ steps[currentStep - 1] }}
                    </legend>

                <!-- STEP 1: INFORMACIÓN GENERAL -->
                <div v-if="currentStep === 1">
                    <div class="mb-3">
                        <label for="title" class="form-label fw-semibold">Título Oficial del Proyecto <span class="text-danger">*</span></label>
                        <input id="title" name="title" type="text" v-model="form.title" class="form-control" placeholder="Ej: Sistema Web Progresivo para la Trazabilidad de Cacao en Tocache" required>
                    </div>

                    <div class="mb-3">
                        <label for="alternative-title" class="form-label fw-semibold">Título Alternativo (Inglés / Secundario)</label>
                        <input id="alternative-title" name="alternative_title" type="text" v-model="form.alternative_title" class="form-control" placeholder="Ej: Progressive Web Application for Cacao Traceability...">
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label for="program" class="form-label fw-semibold">Programa del autor principal <span class="text-danger">*</span></label>
                            <select id="program" name="academic_program_id" v-model="form.academic_program_id" class="form-select" required>
                                <option v-for="p in programs" :key="p.id" :value="p.id">{{ p.name }} ({{ p.code }})</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label for="project-type" class="form-label fw-semibold">Tipo de Proyecto <span class="text-danger">*</span></label>
                            <select id="project-type" name="project_type_id" v-model="form.project_type_id" @change="updatePurpose" class="form-select" required>
                                <option v-for="t in availableProjectTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
                            </select>
                        </div>
                    </div>

                    <fieldset class="mb-3" aria-describedby="purpose-help">
                        <legend class="fs-6 fw-semibold">Finalidad académica *</legend>
                        <template v-for="(label, key) in availablePurposes" :key="key">
                            <div class="form-check form-check-inline">
                                <input type="radio" class="form-check-input" name="purpose" :id="'purpose-' + key"
                                    v-model="form.purpose" :value="key" :disabled="requiresDegree && key !== 'titulacion'" required>
                                <label class="form-check-label" :for="'purpose-' + key">{{ label }}</label>
                            </div>
                        </template>
                        <div id="purpose-help" class="alert alert-info small mt-2 mb-0" role="status">
                            <strong v-if="requiresDegree">Este tipo de proyecto exige titulación. </strong>
                            <span v-if="isDegree">Trabajo de aplicación profesional de nivel profesional técnico. Requiere justificación y asesor principal. Se admiten hasta 2 autores de un programa o hasta 4 si participan distintos programas.</span>
                            <span v-else-if="form.purpose === 'docente'">Proyecto docente: el asesor es opcional y no se aplican los límites de autores de titulación.</span>
                            <span v-else>Proyecto formativo: requiere asesor principal y no tiene los límites de autores de titulación. Elegir «Egresado» no cambia la finalidad.</span>
                            <span v-if="isInnovation"> En innovación tecnológica indica el ámbito de mejora y la tecnología nueva o disponible en el paso 3.</span>
                        </div>
                    </fieldset>

                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label for="community" class="form-label fw-semibold">Comunidad Académica <span class="text-danger">*</span></label>
                            <select id="community" name="community_id" v-model="form.community_id" @change="updateCollections()" class="form-select" required>
                                <option v-for="c in communities" :key="c.id" :value="c.id">{{ c.name }}</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label for="collection" class="form-label fw-semibold">Colección <span class="text-danger">*</span></label>
                            <select id="collection" name="collection_id" v-model="form.collection_id" class="form-select" required>
                                <option v-for="coll in collections" :key="coll.id" :value="coll.id">{{ coll.name }}</option>
                            </select>
                        </div>
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-4">
                            <label for="year" class="form-label fw-semibold">Año de Ejecución <span class="text-danger">*</span></label>
                            <input id="year" name="execution_year" type="number" v-model="form.execution_year" class="form-control" required>
                        </div>
                        <div class="col-md-4">
                            <label for="period" class="form-label fw-semibold">Periodo Académico</label>
                            <select id="period" name="academic_period_id" v-model="form.academic_period_id" class="form-select">
                                <option value="">Sin especificar</option>
                                <option v-for="per in academicPeriods" :key="per.id" :value="per.id">{{ per.code }}</option>
                            </select>
                        </div>
                        <div class="col-md-4">
                            <label for="cycle" class="form-label fw-semibold">Ciclo Académico</label>
                            <select id="cycle" name="academic_cycle" v-model="form.academic_cycle" class="form-select">
                                <option value="V">Ciclo V</option>
                                <option value="VI">Ciclo VI</option>
                                <option value="Egresado">Egresado</option>
                            </select>
                        </div>
                    </div>

                    <div class="mb-3">
                        <label for="abstract" class="form-label fw-semibold">Resumen Académico (Español) <span class="text-danger">*</span></label>
                        <textarea id="abstract" name="abstract" v-model="form.abstract" rows="4" class="form-control" placeholder="Describe el objetivo, metodología, resultados principales y conclusiones..." required></textarea>
                    </div>

                    <div class="mb-3">
                        <label for="abstract-en" class="form-label fw-semibold">Abstract (Inglés)</label>
                        <textarea id="abstract-en" name="abstract_en" v-model="form.abstract_en" rows="3" class="form-control" placeholder="Optional abstract in English..."></textarea>
                    </div>
                </div>

                <!-- STEP 2: PARTICIPANTES -->
                <div v-else-if="currentStep === 2">
                    <h6 class="fw-bold text-dark mb-2">Autores del Proyecto</h6>
                    <p class="small" role="status">
                        {{ multidisciplinary ? 'Equipo multidisciplinario' : 'Un solo programa' }} · {{ form.authors.length }} autor(es).
                        <span v-if="isDegree">Para titulación: hasta 2 autores de un mismo programa o hasta 4 en total si participan distintos programas.</span>
                    </p>
                    <fieldset v-for="(author, idx) in form.authors" :key="idx" class="card p-3 mb-3 bg-light border">
                        <legend class="visually-hidden">Autor {{ idx + 1 }}</legend>
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <span class="small fw-bold text-muted">Autor #{{ idx + 1 }} {{ author.is_main ? '(Principal)' : '(Coautor)' }}</span>
                            <button v-if="idx > 0" type="button" @click="removeAuthor(idx)" class="btn btn-sm btn-outline-danger" :aria-label="'Eliminar autor ' + (idx + 1)">
                                <i class="bi bi-trash"></i> Eliminar
                            </button>
                        </div>
                        <div class="row g-2">
                            <div class="col-md-6">
                                <label :for="'author-name-' + idx" class="form-label small">Apellidos y nombres completos *</label>
                                <input :id="'author-name-' + idx" :name="'authors[' + idx + '][full_name]'" type="text" v-model="author.full_name" class="form-control" required>
                            </div>
                            <div class="col-md-3">
                                <label :for="'author-dni-' + idx" class="form-label small">DNI (privado)</label>
                                <input :id="'author-dni-' + idx" :name="'authors[' + idx + '][dni]'" type="text" inputmode="numeric" v-model="author.dni" class="form-control">
                            </div>
                            <div class="col-md-3">
                                <label :for="'author-code-' + idx" class="form-label small">Código de estudiante</label>
                                <input :id="'author-code-' + idx" :name="'authors[' + idx + '][student_code]'" type="text" v-model="author.student_code" class="form-control" spellcheck="false">
                            </div>
                            <div class="col-12">
                                <label :for="'author-program-' + idx" class="form-label small">
                                    Programa de estudios * {{ author.is_main ? '(se modifica en el paso 1)' : '' }}
                                </label>
                                <select :id="'author-program-' + idx" :name="'authors[' + idx + '][academic_program_id]'"
                                    v-model="author.academic_program_id" :disabled="!!author.is_main" class="form-select" required>
                                    <option disabled value="">Selecciona el programa</option>
                                    <option v-for="p in programs" :key="p.id" :value="p.id">{{ p.name }} ({{ p.code }})</option>
                                </select>
                            </div>
                        </div>
                    </fieldset>
                    <button type="button" @click="addAuthor()" class="btn btn-outline-primary btn-sm rounded-pill mb-4">
                        <i class="bi bi-person-plus me-1"></i> Agregar Coautor
                    </button>

                    <h6 class="fw-bold text-dark mb-2">Docente Asesor y Coasesor</h6>
                    <fieldset v-for="(adv, idx) in form.advisors" :key="'adv-' + idx" class="card p-3 mb-3 bg-light border">
                        <legend class="visually-hidden">Asesor {{ idx + 1 }}</legend>
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <span class="small fw-bold text-muted">{{ adv.advisor_type === 'main' ? 'Asesor Principal' : 'Coasesor' }}</span>
                            <button v-if="idx > 0" type="button" @click="removeAdvisor(idx)" class="btn btn-sm btn-outline-danger" :aria-label="'Eliminar asesor ' + (idx + 1)">
                                <i class="bi bi-trash"></i> Eliminar
                            </button>
                        </div>
                        <div class="row g-2">
                            <div class="col-md-6">
                                <label :for="'advisor-name-' + idx" class="form-label small">
                                    Nombre completo {{ idx === 0 && form.purpose !== 'docente' ? '*' : '(opcional)' }}
                                </label>
                                <input :id="'advisor-name-' + idx" :name="'advisors[' + idx + '][full_name]'" type="text" v-model="adv.full_name"
                                    class="form-control" :required="idx === 0 && form.purpose !== 'docente'">
                            </div>
                            <div class="col-md-3">
                                <label :for="'advisor-dni-' + idx" class="form-label small">DNI</label>
                                <input :id="'advisor-dni-' + idx" :name="'advisors[' + idx + '][dni]'" type="text" inputmode="numeric" v-model="adv.dni" class="form-control">
                            </div>
                            <div class="col-md-3">
                                <label :for="'advisor-email-' + idx" class="form-label small">Correo institucional</label>
                                <input :id="'advisor-email-' + idx" :name="'advisors[' + idx + '][email]'" type="email" v-model="adv.email" class="form-control">
                            </div>
                        </div>
                    </fieldset>
                    <button type="button" @click="addAdvisor()" class="btn btn-outline-secondary btn-sm rounded-pill">
                        <i class="bi bi-person-plus me-1"></i> Agregar Coasesor
                    </button>
                </div>

                <!-- STEP 3: DESCRIPCIÓN TÉCNICA -->
                <div v-else-if="currentStep === 3">
                    <div class="mb-3">
                        <label for="problem" class="form-label fw-semibold">Planteamiento del problema *</label>
                        <textarea id="problem" name="problem_statement" required v-model="form.problem_statement" rows="2" class="form-control" placeholder="¿Qué problemática específica de Tocache o la región busca resolver?"></textarea>
                    </div>

                    <div class="mb-3">
                        <label for="justification" class="form-label fw-semibold">Justificación {{ isDegree ? '*' : '' }}</label>
                        <textarea id="justification" name="justification" :required="isDegree" v-model="form.justification" rows="2" class="form-control" placeholder="Relevancia tecnológica, social y productiva..."></textarea>
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label for="objective" class="form-label fw-semibold">Objetivo general</label>
                            <textarea id="objective" name="general_objective" v-model="form.general_objective" rows="2" class="form-control"></textarea>
                        </div>
                        <div class="col-md-6">
                            <label for="methodology" class="form-label fw-semibold">Metodología aplicada *</label>
                            <textarea id="methodology" name="methodology" required v-model="form.methodology" rows="2" class="form-control" placeholder="Ej: Scrum, experimental, diseño de bloques..."></textarea>
                        </div>
                    </div>

                    <div class="mb-3">
                        <label for="solution" class="form-label fw-semibold">Descripción de la solución *</label>
                        <textarea id="solution" name="solution_description" required v-model="form.solution_description" rows="3" class="form-control"></textarea>
                    </div>

                    <div class="mb-3">
                        <label for="area" class="form-label fw-semibold">Ámbito de mejora {{ isInnovation ? '*' : '(opcional)' }}</label>
                        <select id="area" name="innovation_area" v-model="form.innovation_area" :required="isInnovation" class="form-select">
                            <option value="">{{ isInnovation ? 'Selecciona un ámbito' : 'Sin especificar' }}</option>
                            <option v-for="(label, key) in innovationAreas" :key="key" :value="key">{{ label }}</option>
                        </select>
                    </div>

                    <div class="mb-3">
                        <label for="technologies" class="form-label fw-semibold">
                            {{ isInnovation ? 'Tecnología nueva o disponible utilizada *' : 'Tecnologías o herramientas utilizadas' }}
                        </label>
                        <input id="technologies" name="technologies_used" :required="isInnovation" type="text" v-model="form.technologies_used" class="form-control" placeholder="Ej: Vue.js 3, PHP 8.3, MySQL, ESP32, MQTT, Leaflet.js">
                    </div>

                    <div class="mb-3">
                        <label for="results" class="form-label fw-semibold">Resultados obtenidos y evidencias *</label>
                        <textarea id="results" name="results" required v-model="form.results" rows="3" class="form-control" placeholder="Métricas, ahorro de tiempo, reducción de mermas, pruebas de usuario..."></textarea>
                    </div>

                    <div class="row g-3 mb-3">
                        <div class="col-md-6">
                            <label for="conclusions" class="form-label fw-semibold">Conclusiones</label>
                            <textarea id="conclusions" name="conclusions" v-model="form.conclusions" rows="2" class="form-control"></textarea>
                        </div>
                        <div class="col-md-6">
                            <label for="recommendations" class="form-label fw-semibold">Recomendaciones</label>
                            <textarea id="recommendations" name="recommendations" v-model="form.recommendations" rows="2" class="form-control"></textarea>
                        </div>
                    </div>

                    <div class="row g-2">
                        <div class="col-md-4">
                            <label for="demo" class="form-label small fw-semibold">URL de Demostración</label>
                            <input id="demo" name="demo_url" type="url" v-model="form.demo_url" class="form-control" placeholder="https://...">
                        </div>
                        <div class="col-md-4">
                            <label for="video" class="form-label small fw-semibold">URL de Video / Pitch</label>
                            <input id="video" name="video_url" type="url" v-model="form.video_url" class="form-control" placeholder="https://youtube.com/...">
                        </div>
                        <div class="col-md-4">
                            <label for="repository" class="form-label small fw-semibold">Repositorio de Código</label>
                            <input id="repository" name="repository_url" type="url" v-model="form.repository_url" class="form-control" placeholder="https://github.com/...">
                        </div>
                    </div>
                </div>

                <!-- STEP 4: DOCUMENTOS Y EVIDENCIAS -->
                <div v-else-if="currentStep === 4">
                    <div class="mb-4">
                        <label for="report" class="form-label fw-semibold">Informe final del proyecto (PDF) <span class="text-danger">*</span></label>
                        <div class="p-3 border border-2 border-dashed rounded-4 text-center bg-light text-break">
                            <i class="bi bi-cloud-arrow-up display-4 text-iah-primary mb-2"></i>
                            <p v-if="savedReport" class="fw-bold">Informe guardado: {{ savedReport }}</p>
                            <p id="report-help" class="small text-muted mb-3">
                                {{ savedReport ? 'Elige otro PDF solo si deseas actualizar el informe.' : 'Selecciona el PDF del informe final.' }} Máximo 50 MB.
                            </p>
                            <input id="report" name="file" type="file" @change="handleFileUpload" accept=".pdf,application/pdf"
                                :required="!reportName" aria-describedby="report-help" class="form-control">
                            <div v-if="uploadedFile" role="status" class="mt-2 text-success small fw-bold">
                                <i class="bi bi-check-circle-fill me-1"></i> Archivo seleccionado: {{ uploadedFile.name }} ({{ (uploadedFile.size / 1024).toFixed(1) }} KB)
                            </div>
                        </div>
                    </div>

                    <div class="mb-3">
                        <label for="keywords" class="form-label fw-semibold">Palabras clave (separadas por comas) <span class="text-danger">*</span></label>
                        <input id="keywords" name="keywords" required type="text" v-model="form.keywords" class="form-control" placeholder="Ej: Trazabilidad, Cacao, PWA, Tocache, Agricultura Digital">
                        <div class="form-text small">Ingresa términos representativos para facilitar la indexación en buscadores y OAI-PMH.</div>
                    </div>
                </div>

                <!-- STEP 5: DERECHOS Y AUTORIZACIÓN -->
                <div v-else-if="currentStep === 5">
                    <div class="row g-3 mb-4">
                        <div class="col-md-6">
                            <label for="license" class="form-label fw-semibold">Tipo de Licencia de Publicación</label>
                            <select id="license" name="license_type" v-model="form.license_type" class="form-select">
                                <option value="CC BY 4.0">Creative Commons Atribución 4.0 Internacional (CC BY 4.0)</option>
                                <option value="CC BY-NC 4.0">Creative Commons Atribución-NoComercial 4.0 (CC BY-NC 4.0)</option>
                                <option value="CC BY-NC-ND 4.0">Atribución-NoComercial-SinDerivadas (CC BY-NC-ND 4.0)</option>
                                <option value="Derechos Reservados">Todos los derechos reservados (Institucional)</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label for="access" class="form-label fw-semibold">Nivel de Acceso</label>
                            <select id="access" name="access_level" v-model="form.access_level" class="form-select">
                                <option value="public">Acceso Abierto (Público a nivel mundial)</option>
                                <option value="restricted">Acceso Restringido (Solo comunidad IES Alto Huallaga)</option>
                                <option value="embargoed">Acceso Embargado (Con fecha de liberación futura)</option>
                            </select>
                        </div>
                    </div>

                    <fieldset class="card p-3 bg-light border mb-4">
                        <legend class="fs-6 fw-bold text-dark mb-3">Declaraciones obligatorias para el envío *</legend>

                        <div class="form-check mb-2">
                            <input class="form-check-input" type="checkbox" name="authorship_declared" required v-model="form.authorship_declared" id="chkAuthor">
                            <label class="form-check-label small" for="chkAuthor">
                                <strong>Declaración de Autoría:</strong> Declaro bajo juramento que este proyecto es de mi autoría intelectual exclusiva y/o de los coautores registrados, no contiene plagio y las fuentes han sido debidamente citadas según normas APA 7.ª edición.
                            </label>
                        </div>

                        <div class="form-check mb-2">
                            <input class="form-check-input" type="checkbox" name="publication_authorized" required v-model="form.publication_authorized" id="chkPub">
                            <label class="form-check-label small" for="chkPub">
                                <strong>Autorización de Difusión Institucional:</strong> Autorizo al IES Alto Huallaga a preservar, digitalizar, catalogar y difundir este trabajo en el Repositorio Institucional sin fines de lucro.
                            </label>
                        </div>

                        <div class="form-check">
                            <input class="form-check-input" type="checkbox" name="third_party_rights_ok" required v-model="form.third_party_rights_ok" id="chkRights">
                            <label class="form-check-label small" for="chkRights">
                                <strong>Derechos de terceros y protección de datos:</strong> Confirmo que se respetan los derechos de terceros, que cuento con los permisos necesarios y que el contenido cumple la Ley N.° 29733 y no expone secretos comerciales.
                            </label>
                        </div>
                    </fieldset>
                </div>

                <!-- STEP 6: REVISIÓN Y ENVÍO -->
                <div v-else-if="currentStep === 6">
                    <div class="alert alert-info small mb-4">
                        <i class="bi bi-info-circle-fill me-1"></i> Verifica la información antes de enviar. Si aún tienes datos pendientes, selecciona <strong>{{ draftLabel }}</strong> para completarlos más tarde.
                    </div>

                    <div class="card p-3 bg-light border mb-3 text-break">
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <strong class="text-iah-primary">Título:</strong>
                            <span class="text-end fw-semibold text-dark">{{ form.title }}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <strong class="text-iah-primary">Finalidad:</strong>
                            <span>{{ purposes[form.purpose] }}</span>
                        </div>
                        <div v-if="isInnovation" class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <strong class="text-iah-primary">Ámbito de mejora:</strong>
                            <span>{{ innovationAreas[form.innovation_area] || 'Pendiente' }}</span>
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
                            <span :class="reportName ? 'text-success fw-bold' : 'text-danger'">
                                {{ reportName || 'Ningún archivo adjuntado' }}
                            </span>
                        </div>
                        <div class="d-flex justify-content-between">
                            <strong class="text-iah-primary">Licencia:</strong>
                            <span>{{ form.license_type }} ({{ form.access_level === 'restricted' ? 'Acceso Restringido' : (form.access_level === 'embargoed' ? 'Acceso Embargado' : 'Acceso Abierto') }})</span>
                        </div>
                    </div>
                </div>
                </fieldset>

                <!-- NAVIGATION BUTTONS -->
                <div v-if="!loadFailed" class="d-flex flex-column flex-sm-row flex-wrap gap-2">
                    <button v-if="currentStep > 1" type="button" :disabled="isSaving" @click="goToStep(currentStep - 1)" class="btn btn-outline-secondary rounded-pill px-4 py-2">
                        <i class="bi bi-arrow-left me-1"></i> Anterior
                    </button>
                    <button type="button" @click="saveProject(true)" :disabled="isSaving" class="btn btn-outline-primary rounded-pill px-4 py-2 ms-sm-auto">
                        <i class="bi bi-save me-1"></i> {{ draftLabel }}
                    </button>
                    <button v-if="currentStep < steps.length" type="submit" :disabled="isSaving" class="btn btn-iah-primary rounded-pill px-4 py-2">
                        Siguiente <i class="bi bi-arrow-right ms-1"></i>
                    </button>
                    <button v-else type="submit" :disabled="isSaving" class="btn btn-success rounded-pill px-4 py-2 fw-bold">
                        <i class="bi bi-send-check me-1"></i> {{ observed ? 'Reenviar a revisión' : 'Enviar expediente definitivo' }}
                    </button>
                </div>
                </form>
            </div>
        </div>
    `
};
