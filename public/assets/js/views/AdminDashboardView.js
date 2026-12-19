import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'AdminDashboardView',
    setup() {
        const { ref, reactive, computed, onMounted, nextTick } = Vue;
        const router = VueRouter.useRouter();

        const currentUser = ref(JSON.parse(localStorage.getItem('iah_user') || '{}'));
        const hasRole = (role) => (currentUser.value?.roles || []).includes(role);
        const isSuperAdmin = computed(() => hasRole('super_admin'));
        const isAdmin = computed(() => hasRole('admin') || hasRole('super_admin'));
        const isCoordinator = computed(() => hasRole('coordinator'));
        const canManageUsers = computed(() => hasRole('super_admin') || hasRole('admin'));
        const canAssignJurados = computed(() => hasRole('super_admin') || hasRole('admin') || hasRole('coordinator'));

        const activeTab = ref('overview'); // 'overview' | 'users' | 'roles' | 'programs' | 'communities'
        const loading = ref(true);

        // -------------------------------------------------------------
        // TAB 1: OVERVIEW & PROJECTS
        // -------------------------------------------------------------
        const kpis = ref({});
        const projects = ref([]);
        const totalProjects = ref(0);
        const currentPage = ref(1);
        const perPage = ref(10);
        const statusFilter = ref('');
        const searchTerm = ref('');

        const showReviewModal = ref(false);
        const showPublishModal = ref(false);
        const selectedProject = ref(null);
        const isSavingDecision = ref(false);
        const reviewForm = reactive({
            action: 'pass',
            comment: '',
            observation_title: '',
            observation_text: ''
        });
        const degreeReview = reactive({
            training_mode: '',
            similarity: '',
            report_ref: '',
            eligibility_verified: false
        });
        const publishForm = reactive({
            notes: '',
            act_ref: '',
            recording_ref: ''
        });

        // -------------------------------------------------------------
        // JURADOS / EVALUATORS ASSIGNMENT
        // -------------------------------------------------------------
        const showAssignModal = ref(false);
        const currentAssignProject = ref(null);
        const assignedJuradosList = ref([]);
        const availableEvaluators = ref([]);
        const isLoadingJurados = ref(false);
        const juradosLoadFailed = ref(false);
        const isSavingAssignment = ref(false);
        const assignForm = reactive({
            evaluator_id: '',
            jury_role: 'Presidente del Jurado',
            due_date: '',
            notes: ''
        });

        const monthChartCanvas = ref(null);
        const progChartCanvas = ref(null);
        let monthChartInstance = null;
        let progChartInstance = null;

        // -------------------------------------------------------------
        // TAB 2: USERS MANAGEMENT
        // -------------------------------------------------------------
        const users = ref([]);
        const totalUsers = ref(0);
        const userCurrentPage = ref(1);
        const userPerPage = ref(10);
        const userSearch = ref('');
        const userRoleFilter = ref('');
        const userStatusFilter = ref('');
        const allRoles = ref([]);
        const showUserModal = ref(false);
        const isEditingUser = ref(false);
        const userForm = reactive({
            id: null,
            first_name: '',
            last_name: '',
            email: '',
            username: '',
            password: '',
            dni: '',
            student_code: '',
            phone: '',
            role_ids: [],
            academic_program_id: '',
            status: 'active'
        });
        const showPasswordModal = ref(false);
        const passwordUser = ref(null);
        const newPasswordInput = ref('');

        // -------------------------------------------------------------
        // TAB 3: ROLES & PERMISSIONS
        // -------------------------------------------------------------
        const rolesList = ref([]);

        // -------------------------------------------------------------
        // TAB 4: ACADEMIC PROGRAMS
        // -------------------------------------------------------------
        const programsList = ref([]);
        const showProgramModal = ref(false);
        const isEditingProgram = ref(false);
        const programLogoFile = ref(null);
        const programLogoPreview = ref('');
        const isUploadingProgramLogo = ref(false);
        const programLogoInput = ref(null);
        const programForm = reactive({
            id: null,
            code: '',
            name: '',
            description: '',
            logo_url: '',
            is_active: 1
        });

        // -------------------------------------------------------------
        // TAB 5: COMMUNITIES & COLLECTIONS
        // -------------------------------------------------------------
        const communitiesList = ref([]);
        const showCommunityModal = ref(false);
        const communityForm = reactive({
            name: '',
            academic_program_id: '',
            description: ''
        });
        const showCollectionModal = ref(false);
        const collectionForm = reactive({
            community_id: '',
            name: '',
            description: ''
        });

        // =============================================================
        // DATA FETCHING METHODS
        // =============================================================

        const showProjectError = (err, fallback, privateRefs = []) => {
            const data = err.response?.data;
            const details = Object.values(data?.errors || {}).flat().join(' ');
            let text = details || data?.message || fallback;
            for (const value of privateRefs) {
                if (value) text = text.replaceAll(value, '[referencia privada]');
            }
            Swal.fire({ title: 'Error', text, icon: 'error' });
        };

        const setTab = (tab) => {
            activeTab.value = tab;
            if (tab === 'overview') {
                nextTick(() => renderCharts());
            } else if (tab === 'users') {
                fetchUsers(1);
                fetchRoles();
                fetchPrograms();
            } else if (tab === 'roles') {
                fetchRoles();
            } else if (tab === 'programs') {
                fetchPrograms();
            } else if (tab === 'communities') {
                fetchCommunities();
                fetchPrograms();
            }
        };

        const fetchDashboardData = async () => {
            loading.value = true;
            try {
                const res = await apiClient.get('/dashboard/admin');
                kpis.value = res.data?.data || {};

                await fetchProjects(1);
                nextTick(() => renderCharts());
            } catch (err) {
                console.error("Error al cargar dashboard administrativo:", err);
                if (err.response?.status === 401 || err.response?.status === 403) {
                    Swal.fire('Acceso Restringido', 'Debes iniciar sesión con rol de Administrador.', 'warning');
                    router.push('/login');
                }
            } finally {
                loading.value = false;
            }
        };

        const exportProjects = async () => {
            try {
                const { data } = await apiClient.get('/reports/export-projects', {
                    params: { status: statusFilter.value || undefined, q: searchTerm.value || undefined },
                    responseType: 'blob'
                });
                const link = document.createElement('a');
                link.href = URL.createObjectURL(data);
                link.download = 'proyectos-ies-alto-huallaga.csv';
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href), 1000);
            } catch {
                Swal.fire('Reporte no disponible', 'No se pudo exportar el reporte académico. Verifique sus permisos.', 'warning');
            }
        };

        const fetchProjects = async (page = 1) => {
            currentPage.value = page;
            const params = {
                page: page,
                per_page: perPage.value,
                view: 'admin'
            };
            if (statusFilter.value) params.status = statusFilter.value;
            if (searchTerm.value) params.q = searchTerm.value;

            try {
                const res = await apiClient.get('/projects', { params });
                projects.value = res.data?.data || [];
                totalProjects.value = res.data?.meta?.total || 0;
            } catch (err) {
                showProjectError(err, 'No fue posible listar los expedientes.');
            }
        };

        const renderCharts = () => {
            if (monthChartCanvas.value && window.Chart) {
                if (monthChartInstance) monthChartInstance.destroy();

                const labels = (kpis.value.by_month || []).map(m => m.month);
                const counts = (kpis.value.by_month || []).map(m => m.count);

                monthChartInstance = new Chart(monthChartCanvas.value, {
                    type: 'line',
                    data: {
                        labels: labels.length ? labels : ['Actual'],
                        datasets: [{
                            label: 'Proyectos Registrados',
                            data: counts.length ? counts : [0],
                            borderColor: '#123B6D',
                            backgroundColor: 'rgba(18, 59, 109, 0.1)',
                            fill: true,
                            tension: 0.35,
                            borderWidth: 3,
                            pointBackgroundColor: '#841F3D',
                            pointRadius: 5
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } }
                    }
                });
            }

            if (progChartCanvas.value && window.Chart) {
                if (progChartInstance) progChartInstance.destroy();

                const labels = (kpis.value.by_program || []).map(p => p.program_code || p.program_name);
                const data = (kpis.value.by_program || []).map(p => p.count);

                progChartInstance = new Chart(progChartCanvas.value, {
                    type: 'doughnut',
                    data: {
                        labels: labels.length ? labels : ['Sin datos'],
                        datasets: [{
                            data: data.length ? data : [1],
                            backgroundColor: ['#123B6D', '#841F3D', '#198754', '#0dcaf0', '#ffc107', '#6c757d']
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { position: 'bottom' }
                        }
                    }
                });
            }
        };

        // --- USERS ---
        const fetchUsers = async (page = 1) => {
            userCurrentPage.value = page;
            const params = {
                page: page,
                per_page: userPerPage.value
            };
            if (userSearch.value) params.q = userSearch.value;
            if (userRoleFilter.value) params.role = userRoleFilter.value;
            if (userStatusFilter.value) params.status = userStatusFilter.value;

            try {
                const res = await apiClient.get('/users', { params });
                users.value = res.data?.data || [];
                totalUsers.value = res.data?.meta?.total || 0;
            } catch (err) {
                console.error("Error al cargar usuarios:", err);
            }
        };

        const fetchRoles = async () => {
            try {
                const res = await apiClient.get('/roles');
                allRoles.value = res.data?.data || [];
                rolesList.value = res.data?.data || [];
            } catch (err) {
                console.error("Error al cargar roles:", err);
            }
        };

        const openCreateUserModal = () => {
            isEditingUser.value = false;
            userForm.id = null;
            userForm.first_name = '';
            userForm.last_name = '';
            userForm.email = '';
            userForm.username = '';
            userForm.password = 'Iesah' + new Date().getFullYear() + '!';
            userForm.dni = '';
            userForm.student_code = '';
            userForm.phone = '';
            userForm.role_ids = [];
            userForm.academic_program_id = '';
            userForm.status = 'active';
            showUserModal.value = true;
        };

        const openEditUserModal = (u) => {
            isEditingUser.value = true;
            userForm.id = u.id;
            userForm.first_name = u.first_name;
            userForm.last_name = u.last_name;
            userForm.email = u.email;
            userForm.username = u.username;
            userForm.password = '';
            userForm.dni = u.dni || '';
            userForm.student_code = u.student_code || '';
            userForm.phone = u.phone || '';
            userForm.role_ids = (u.roles || []).map(r => r.role_id);
            userForm.academic_program_id = u.roles?.[0]?.program_id || '';
            userForm.status = u.status;
            showUserModal.value = true;
        };

        const saveUser = async () => {
            try {
                if (isEditingUser.value) {
                    await apiClient.put(`/users/${userForm.id}`, userForm);
                    Swal.fire('Usuario Actualizado', 'Los datos fueron actualizados correctamente.', 'success');
                } else {
                    await apiClient.post('/users', userForm);
                    Swal.fire('Usuario Creado', 'El usuario fue registrado exitosamente con Argon2id.', 'success');
                }
                showUserModal.value = false;
                fetchUsers(userCurrentPage.value);
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al guardar usuario.', 'error');
            }
        };

        const toggleUserStatus = async (u) => {
            const action = u.status === 'active' ? 'desactivar' : 'activar';
            const confirm = await Swal.fire({
                title: `¿Deseas ${action} a este usuario?`,
                text: `${u.first_name} ${u.last_name} (${u.email})`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#123B6D',
                cancelButtonColor: '#6c757d',
                confirmButtonText: `Sí, ${action}`,
                cancelButtonText: 'Cancelar'
            });

            if (confirm.isConfirmed) {
                try {
                    await apiClient.post(`/users/${u.id}/toggle-status`);
                    Swal.fire('Estado Actualizado', `El usuario ahora está ${u.status === 'active' ? 'inactivo' : 'activo'}.`, 'success');
                    fetchUsers(userCurrentPage.value);
                } catch (err) {
                    Swal.fire('Error', err.response?.data?.message || 'No fue posible cambiar el estado.', 'error');
                }
            }
        };

        const openResetPasswordModal = (u) => {
            passwordUser.value = u;
            newPasswordInput.value = 'Iesah' + new Date().getFullYear() + '!';
            showPasswordModal.value = true;
        };

        const submitResetPassword = async () => {
            if (!passwordUser.value) return;
            try {
                const res = await apiClient.post(`/users/${passwordUser.value.id}/reset-password`, {
                    password: newPasswordInput.value
                });
                showPasswordModal.value = false;
                await Swal.fire({
                    title: '¡Contraseña Restablecida!',
                    html: `La nueva contraseña para <strong>${passwordUser.value.email}</strong> es:<br><br><span class="badge bg-dark fs-5 p-2 font-monospace">${res.data?.data?.generated_password || newPasswordInput.value}</span><br><br><small class="text-muted">Las sesiones activas del usuario fueron revocadas.</small>`,
                    icon: 'success',
                    confirmButtonColor: '#123B6D'
                });
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al restablecer contraseña.', 'error');
            }
        };

        // --- PROGRAMS ---
        const fetchPrograms = async () => {
            try {
                const res = await apiClient.get('/academic-programs/all');
                programsList.value = res.data?.data || [];
            } catch (err) {
                console.error("Error al cargar programas:", err);
            }
        };

        const openCreateProgramModal = () => {
            isEditingProgram.value = false;
            programForm.id = null;
            programForm.code = '';
            programForm.name = '';
            programForm.description = '';
            programForm.logo_url = '';
            programForm.is_active = 1;
            programLogoFile.value = null;
            programLogoPreview.value = '';
            showProgramModal.value = true;
        };

        const openEditProgramModal = (prog) => {
            isEditingProgram.value = true;
            programForm.id = prog.id;
            programForm.code = prog.code;
            programForm.name = prog.name;
            programForm.description = prog.description || '';
            programForm.logo_url = prog.logo_url || '';
            programForm.is_active = prog.is_active;
            programLogoFile.value = null;
            programLogoPreview.value = prog.logo_url || '';
            showProgramModal.value = true;
        };

        const onProgramLogoSelect = (e) => {
            const file = e.target.files?.[0];
            if (!file) return;

            if (file.size > 5 * 1024 * 1024) {
                Swal.fire('Archivo muy grande', 'El logotipo no debe superar los 5 MB.', 'warning');
                return;
            }

            programLogoFile.value = file;
            const reader = new FileReader();
            reader.onload = (event) => {
                programLogoPreview.value = event.target.result;
            };
            reader.readAsDataURL(file);
        };

        const removeProgramLogo = () => {
            programLogoFile.value = null;
            programLogoPreview.value = '';
            programForm.logo_url = '';
            if (programLogoInput.value) {
                programLogoInput.value.value = '';
            }
        };

        const saveProgram = async () => {
            try {
                isUploadingProgramLogo.value = true;

                // If a new logo file was selected, upload it first
                if (programLogoFile.value) {
                    const formData = new FormData();
                    formData.append('logo', programLogoFile.value);
                    formData.append('code', programForm.code);
                    if (programForm.id) {
                        formData.append('program_id', programForm.id);
                    }
                    const uploadRes = await apiClient.post('/academic-programs/upload-logo', formData, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                    });
                    if (uploadRes.data?.data?.logo_url) {
                        programForm.logo_url = uploadRes.data.data.logo_url;
                    }
                }

                if (isEditingProgram.value) {
                    await apiClient.put(`/academic-programs/${programForm.id}`, programForm);
                    Swal.fire('Programa Actualizado', 'El programa de estudios y su logotipo fueron actualizados correctamente.', 'success');
                } else {
                    await apiClient.post('/academic-programs', programForm);
                    Swal.fire('Programa Creado', 'El nuevo programa fue incorporado al repositorio exitosamente.', 'success');
                }
                showProgramModal.value = false;
                fetchPrograms();
                fetchCommunities();
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al guardar programa.', 'error');
            } finally {
                isUploadingProgramLogo.value = false;
            }
        };

        // --- COMMUNITIES & COLLECTIONS ---
        const fetchCommunities = async () => {
            try {
                const res = await apiClient.get('/communities');
                communitiesList.value = res.data?.data || [];
            } catch (err) {
                console.error("Error al cargar comunidades:", err);
            }
        };

        const openCreateCommunityModal = () => {
            communityForm.name = '';
            communityForm.academic_program_id = '';
            communityForm.description = '';
            showCommunityModal.value = true;
        };

        const saveCommunity = async () => {
            try {
                await apiClient.post('/communities', communityForm);
                showCommunityModal.value = false;
                Swal.fire('Comunidad Creada', 'La comunidad académica fue registrada.', 'success');
                fetchCommunities();
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al guardar comunidad.', 'error');
            }
        };

        const openCreateCollectionModal = (commId = null) => {
            collectionForm.community_id = commId || (communitiesList.value[0]?.id || '');
            collectionForm.name = '';
            collectionForm.description = '';
            showCollectionModal.value = true;
        };

        const saveCollection = async () => {
            try {
                await apiClient.post('/collections', collectionForm);
                showCollectionModal.value = false;
                Swal.fire('Colección Creada', 'La colección fue asociada exitosamente a la comunidad.', 'success');
                fetchCommunities();
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al guardar colección.', 'error');
            }
        };

        // --- PROJECTS REVIEW / PUBLISH ---
        const isReviewable = (proj) => ['submitted', 'under_review', 'corrected'].includes(proj?.status);
        const committeeRequirement = (proj) => proj.is_degree
            ? 'De 3 a 5 integrantes de especialidades vinculadas al trabajo. En formación dual o alternancia, al menos un representante del sector productivo afín.'
            : 'Al menos un evaluador.';
        const validCommitteeSize = (proj, count) => proj.is_degree ? count >= 3 && count <= 5 : count >= 1;
        const committeeWarning = computed(() => {
            const proj = selectedProject.value;
            if (!proj || reviewForm.action !== 'pass') return '';
            if (!validCommitteeSize(proj, proj.evaluators_count)) {
                return 'Revise la designación de jurados. ' + committeeRequirement(proj);
            }
            const members = proj.evaluators || [];
            if (new Set(members.map(member => String(member.evaluator_id))).size !== members.length) {
                return 'Cada integrante del jurado debe ser un evaluador distinto.';
            }
            if (proj.is_degree && ['dual', 'alternancia'].includes(degreeReview.training_mode)
                && !members.some(member => member.jury_role === 'Representante del sector productivo')) {
                return 'Designe al menos un representante del sector productivo afín antes de pasar a evaluación.';
            }
            return '';
        });

        const requestRegularization = async (proj) => {
            if (!proj.needs_regularization || isSavingDecision.value) return;
            const { isConfirmed } = await Swal.fire({
                title: '¿Devolver el expediente al responsable?',
                text: 'El expediente ' + proj.code + ' es anterior al registro académico. Pasará a observado y requerirá completar los datos, una nueva revisión y nuevos dictámenes.',
                icon: 'warning', showCancelButton: true, focusCancel: true,
                confirmButtonText: 'Solicitar regularización', cancelButtonText: 'Cancelar'
            });
            if (!isConfirmed) return;
            isSavingDecision.value = true;
            try {
                await apiClient.post(`/projects/${proj.id}/review`, { action: 'regularize' });
                await fetchDashboardData();
            } catch (err) {
                showProjectError(err, 'No se pudo solicitar la regularización.');
            } finally {
                isSavingDecision.value = false;
            }
        };

        const openReviewModal = (proj) => {
            if (!isReviewable(proj)) return;
            selectedProject.value = proj;
            reviewForm.action = 'pass';
            reviewForm.comment = '';
            reviewForm.observation_title = '';
            reviewForm.observation_text = '';
            degreeReview.training_mode = '';
            degreeReview.similarity = '';
            degreeReview.report_ref = '';
            degreeReview.eligibility_verified = false;
            showReviewModal.value = true;
        };

        const submitReview = async () => {
            const proj = selectedProject.value;
            if (!isReviewable(proj) || isSavingDecision.value) return;
            if (committeeWarning.value) {
                Swal.fire('Revise el comité', committeeWarning.value, 'warning');
                return;
            }
            const payload = { action: reviewForm.action, comment: reviewForm.comment };
            if (reviewForm.action === 'observe') {
                payload.observation_title = reviewForm.observation_title;
                payload.observation_text = reviewForm.observation_text;
            } else if (proj.is_degree && reviewForm.action === 'pass') {
                const { training_mode, similarity, report_ref, eligibility_verified } = degreeReview;
                if (!['regular', 'dual', 'alternancia'].includes(training_mode) || !Number.isFinite(similarity)
                    || similarity < 0 || similarity > 25 || !report_ref.trim() || !eligibility_verified) {
                    Swal.fire('Verificación incompleta', 'Revise la modalidad, la similitud (0 a 25 %), el informe y los requisitos de titulación.', 'warning');
                    return;
                }
                Object.assign(payload, degreeReview, { report_ref: report_ref.trim() });
            }
            isSavingDecision.value = true;
            try {
                await apiClient.post(`/projects/${proj.id}/review`, payload);
                showReviewModal.value = false;
                Swal.fire('Revisión Registrada', 'El estado del expediente fue actualizado.', 'success');
                fetchDashboardData();
            } catch (err) {
                showProjectError(err, 'No fue posible registrar la revisión.', [payload.report_ref]);
            } finally {
                isSavingDecision.value = false;
            }
        };

        const openPublishModal = (proj) => {
            selectedProject.value = proj;
            publishForm.notes = 'Publicación oficial autorizada según resolución académica.';
            publishForm.act_ref = '';
            publishForm.recording_ref = '';
            showPublishModal.value = true;
        };

        const submitPublish = async () => {
            const proj = selectedProject.value;
            if (proj?.status !== 'approved' || isSavingDecision.value) return;
            const payload = { notes: publishForm.notes };
            if (proj.is_degree) {
                payload.act_ref = publishForm.act_ref.trim();
                payload.recording_ref = publishForm.recording_ref.trim();
                if (!payload.act_ref || !payload.recording_ref || /(?:https?:)?\/\/|www\./i.test(payload.recording_ref)) {
                    Swal.fire('Revise las referencias', 'Indique el acta y el código interno de la grabación, sin enlaces públicos.', 'warning');
                    return;
                }
            }
            isSavingDecision.value = true;
            try {
                const res = await apiClient.post(`/projects/${proj.id}/publish`, payload);
                showPublishModal.value = false;
                const handle = res.data?.data?.handle_identifier;
                Swal.fire({
                    title: '¡Proyecto Publicado!',
                    text: `El proyecto ahora está disponible públicamente. Identificador Handle: ${handle || 'Generado'}`,
                    icon: 'success'
                });
                fetchDashboardData();
            } catch (err) {
                showProjectError(err, 'Error al publicar el proyecto.', [payload.act_ref, payload.recording_ref]);
            } finally {
                isSavingDecision.value = false;
            }
        };

        const getStatusBadge = (status) => {
            const map = {
                published: 'bg-success',
                approved: 'bg-iah-primary',
                under_evaluation: 'bg-info text-dark',
                under_review: 'bg-primary',
                corrected: 'bg-info text-dark',
                observed: 'bg-warning text-dark',
                submitted: 'bg-secondary',
                draft: 'bg-light text-dark border',
                rejected: 'bg-danger'
            };
            return map[status] || 'bg-secondary';
        };

        const getStatusLabel = (status) => {
            const map = {
                published: 'Publicado',
                approved: 'Aprobado',
                under_evaluation: 'En Evaluación',
                under_review: 'En Revisión',
                corrected: 'Corregido',
                observed: 'Observado',
                submitted: 'Enviado',
                draft: 'Borrador',
                rejected: 'Rechazado'
            };
            return map[status] || status;
        };

        const canEditCommittee = computed(() => canAssignJurados.value && isReviewable(currentAssignProject.value)
            && !isLoadingJurados.value && !juradosLoadFailed.value);
        const canAddMember = computed(() => canEditCommittee.value
            && (!currentAssignProject.value.is_degree || assignedJuradosList.value.length < 5));
        const unassignedEvaluators = computed(() => {
            const assignedIds = new Set(assignedJuradosList.value.map(member => String(member.evaluator_id)));
            return availableEvaluators.value.filter(ev => !assignedIds.has(String(ev.id)));
        });
        const canRemoveMember = (member) => canEditCommittee.value && !isSavingAssignment.value
            && !member.evaluation_id && !member.result && member.status !== 'completed';

        const openAssignJuradosModal = (proj) => {
            currentAssignProject.value = proj;
            assignedJuradosList.value = [];
            assignForm.evaluator_id = '';
            assignForm.jury_role = 'Presidente del Jurado';
            const defaultDate = new Date();
            defaultDate.setDate(defaultDate.getDate() + 15);
            assignForm.due_date = defaultDate.toISOString().split('T')[0];
            assignForm.notes = '';
            showAssignModal.value = true;
            fetchProjectJurados(proj.id);
            if (isReviewable(proj) && availableEvaluators.value.length === 0) {
                fetchAvailableEvaluators();
            }
        };

        const fetchProjectJurados = async (projectId) => {
            isLoadingJurados.value = true;
            juradosLoadFailed.value = false;
            try {
                const res = await apiClient.get(`/projects/${projectId}/evaluators`);
                if (projectId !== currentAssignProject.value?.id) return;
                assignedJuradosList.value = res.data?.data || [];
            } catch (err) {
                if (projectId !== currentAssignProject.value?.id) return;
                juradosLoadFailed.value = true;
                showProjectError(err, 'No fue posible cargar el comité.');
                assignedJuradosList.value = [];
            } finally {
                if (projectId === currentAssignProject.value?.id) isLoadingJurados.value = false;
            }
        };

        const fetchAvailableEvaluators = async () => {
            try {
                const res = await apiClient.get('/evaluators');
                availableEvaluators.value = res.data?.data || [];
            } catch (err) {
                showProjectError(err, 'No fue posible cargar los evaluadores disponibles.');
            }
        };

        const saveJuradoAssignment = async () => {
            if (!canAddMember.value || isSavingAssignment.value) return;
            if (!unassignedEvaluators.value.some(ev => String(ev.id) === String(assignForm.evaluator_id))) {
                Swal.fire('Evaluador no disponible', 'Seleccione un evaluador que no forme parte del comité.', 'warning');
                return;
            }

            isSavingAssignment.value = true;
            try {
                const res = await apiClient.post(`/projects/${currentAssignProject.value.id}/assign-evaluators`, {
                    evaluator_id: assignForm.evaluator_id,
                    jury_role: assignForm.jury_role,
                    due_date: assignForm.due_date || null,
                    notes: assignForm.notes || null
                });

                Swal.fire({
                    icon: 'success',
                    title: 'Jurado Asignado',
                    text: res.data?.message || 'El jurado fue asignado exitosamente y notificado al docente.',
                    timer: 2000,
                    showConfirmButton: false
                });

                assignForm.evaluator_id = '';
                assignForm.notes = '';
                await fetchProjectJurados(currentAssignProject.value.id);
                await fetchProjects(currentPage.value);
            } catch (err) {
                showProjectError(err, 'Error al asignar jurado.');
            } finally {
                isSavingAssignment.value = false;
            }
        };

        const deleteJuradoAssignment = async (member) => {
            if (!canRemoveMember(member)) return;
            const confirm = await Swal.fire({
                title: '¿Remover Jurado?',
                text: 'Se eliminará la designación de este jurado evaluador para el proyecto.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc3545',
                confirmButtonText: 'Sí, remover',
                cancelButtonText: 'Cancelar'
            });

            if (!confirm.isConfirmed || !canRemoveMember(member)) return;

            isSavingAssignment.value = true;
            try {
                await apiClient.delete(`/projects/${currentAssignProject.value.id}/evaluators/${member.assignment_id}`);
                Swal.fire('Removido', 'La designación de jurado fue eliminada.', 'success');
                await fetchProjectJurados(currentAssignProject.value.id);
                await fetchProjects(currentPage.value);
            } catch (err) {
                showProjectError(err, 'Error al remover jurado.');
            } finally {
                isSavingAssignment.value = false;
            }
        };

        onMounted(() => {
            fetchDashboardData();
        });

        return {
            activeTab,
            setTab,
            loading,
            kpis,
            projects,
            totalProjects,
            currentPage,
            perPage,
            statusFilter,
            searchTerm,
            showReviewModal,
            showPublishModal,
            selectedProject,
            isReviewable,
            requestRegularization,
            isSavingDecision,
            committeeWarning,
            committeeRequirement,
            validCommitteeSize,
            reviewForm,
            degreeReview,
            publishForm,
            monthChartCanvas,
            progChartCanvas,
            fetchProjects,
            exportProjects,
            openReviewModal,
            submitReview,
            openPublishModal,
            submitPublish,
            getStatusBadge,
            getStatusLabel,
            // Roles & Permissions Helpers
            currentUser,
            isSuperAdmin,
            isAdmin,
            isCoordinator,
            canManageUsers,
            canAssignJurados,
            // Jurados Assignment
            showAssignModal,
            currentAssignProject,
            assignedJuradosList,
            unassignedEvaluators,
            canAddMember,
            canRemoveMember,
            isLoadingJurados,
            juradosLoadFailed,
            isSavingAssignment,
            assignForm,
            openAssignJuradosModal,
            fetchProjectJurados,
            fetchAvailableEvaluators,
            saveJuradoAssignment,
            deleteJuradoAssignment,
            // Users
            users,
            totalUsers,
            userCurrentPage,
            userPerPage,
            userSearch,
            userRoleFilter,
            userStatusFilter,
            allRoles,
            showUserModal,
            isEditingUser,
            userForm,
            showPasswordModal,
            passwordUser,
            newPasswordInput,
            fetchUsers,
            openCreateUserModal,
            openEditUserModal,
            saveUser,
            toggleUserStatus,
            openResetPasswordModal,
            submitResetPassword,
            // Roles
            rolesList,
            // Programs
            programsList,
            showProgramModal,
            isEditingProgram,
            programForm,
            programLogoFile,
            programLogoPreview,
            isUploadingProgramLogo,
            programLogoInput,
            openCreateProgramModal,
            openEditProgramModal,
            onProgramLogoSelect,
            removeProgramLogo,
            saveProgram,
            // Communities
            communitiesList,
            showCommunityModal,
            communityForm,
            openCreateCommunityModal,
            saveCommunity,
            showCollectionModal,
            collectionForm,
            openCreateCollectionModal,
            saveCollection,
            openProfileModal: () => window.dispatchEvent(new Event('open-profile-modal')),
            API_BASE
        };
    },
    template: `
        <div class="admin-dashboard-view py-4">
            <div class="container-fluid px-lg-4">
                <!-- Header -->
                <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 pb-2 border-bottom gap-3">
                    <div>
                        <span class="badge bg-iah-primary px-3 py-1 mb-1">Módulo Administrativo</span>
                        <h2 class="fw-bold mb-0">Panel de Control y Gestión Institucional</h2>
                    </div>
                    <div class="d-flex flex-wrap gap-2">
                        <button @click="openProfileModal()" class="btn btn-outline-primary rounded-pill px-3">
                            <i class="bi bi-person-gear me-1"></i> Mi Perfil
                        </button>
                        <button type="button" @click="exportProjects" class="btn btn-outline-success rounded-pill px-3">
                            <i class="bi bi-file-earmark-excel me-1"></i> Exportar reporte CSV
                        </button>
                        <router-link to="/registro-proyecto" class="btn btn-iah-primary rounded-pill px-3">
                            <i class="bi bi-plus-circle me-1"></i> Nuevo Proyecto
                        </router-link>
                    </div>
                </div>

                <!-- NAVIGATION TABS -->
                <div class="d-flex overflow-auto mb-4 pb-2">
                    <ul class="nav nav-pills gap-2 p-2 bg-white rounded-pill shadow-sm border w-auto d-inline-flex flex-nowrap">
                        <li class="nav-item">
                            <button class="nav-link rounded-pill fw-semibold text-nowrap" :class="{ 'active bg-iah-primary text-white': activeTab === 'overview' }" @click="setTab('overview')">
                                <i class="bi bi-speedometer2 me-1"></i> Monitoreo y Proyectos
                            </button>
                        </li>
                        <li v-if="canManageUsers" class="nav-item">
                            <button class="nav-link rounded-pill fw-semibold text-nowrap" :class="{ 'active bg-iah-primary text-white': activeTab === 'users' }" @click="setTab('users')">
                                <i class="bi bi-people-fill me-1"></i> Gestión de Usuarios
                            </button>
                        </li>
                        <li v-if="isSuperAdmin" class="nav-item">
                            <button class="nav-link rounded-pill fw-semibold text-nowrap" :class="{ 'active bg-iah-primary text-white': activeTab === 'roles' }" @click="setTab('roles')">
                                <i class="bi bi-shield-check me-1"></i> Roles y Permisos
                            </button>
                        </li>
                        <li class="nav-item">
                            <button class="nav-link rounded-pill fw-semibold text-nowrap" :class="{ 'active bg-iah-primary text-white': activeTab === 'programs' }" @click="setTab('programs')">
                                <i class="bi bi-mortarboard-fill me-1"></i> Programas de Estudio
                            </button>
                        </li>
                        <li v-if="isAdmin" class="nav-item">
                            <button class="nav-link rounded-pill fw-semibold text-nowrap" :class="{ 'active bg-iah-primary text-white': activeTab === 'communities' }" @click="setTab('communities')">
                                <i class="bi bi-diagram-3-fill me-1"></i> Comunidades y Colecciones
                            </button>
                        </li>
                        <li v-if="isSuperAdmin" class="nav-item">
                            <router-link to="/configuracion?tab=hero" class="nav-link rounded-pill fw-semibold text-primary text-nowrap bg-primary-subtle border border-primary border-opacity-25">
                                <i class="bi bi-aspect-ratio me-1"></i> Personalizar Banner Hero
                                <span class="badge bg-warning text-dark ms-1">NUEVO</span>
                            </router-link>
                        </li>
                        <li v-if="isSuperAdmin" class="nav-item">
                            <router-link to="/configuracion" class="nav-link rounded-pill fw-semibold text-secondary text-nowrap">
                                <i class="bi bi-gear-fill me-1"></i> Configuración General
                            </router-link>
                        </li>
                    </ul>
                </div>

                <!-- ============================================================= -->
                <!-- TAB 1: OVERVIEW & PROJECTS                                    -->
                <!-- ============================================================= -->
                <div v-show="activeTab === 'overview'">
                    <!-- KPI CARDS -->
                    <div class="row g-3 mb-4">
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="card p-3 border-0 shadow-sm rounded-4 h-100 bg-white">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <span class="small fw-semibold text-muted">Total Proyectos</span>
                                    <i class="bi bi-folder text-iah-primary fs-4"></i>
                                </div>
                                <h3 class="fw-bold mb-0 text-dark">{{ kpis.total_projects || 0 }}</h3>
                                <span class="small text-muted">Registrados en BD</span>
                            </div>
                        </div>

                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="card p-3 border-0 shadow-sm rounded-4 h-100 bg-white">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <span class="small fw-semibold text-muted">Publicados</span>
                                    <i class="bi bi-check-circle-fill text-success fs-4"></i>
                                </div>
                                <h3 class="fw-bold mb-0 text-success">{{ kpis.published_projects || 0 }}</h3>
                                <span class="small text-muted">Con Handle</span>
                            </div>
                        </div>

                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="card p-3 border-0 shadow-sm rounded-4 h-100 bg-white">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <span class="small fw-semibold text-muted">Por Revisar</span>
                                    <i class="bi bi-clock-history text-primary fs-4"></i>
                                </div>
                                <h3 class="fw-bold mb-0 text-primary">{{ kpis.pending_review || 0 }}</h3>
                                <span class="small text-muted">Revisión documental</span>
                            </div>
                        </div>

                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="card p-3 border-0 shadow-sm rounded-4 h-100 bg-white">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <span class="small fw-semibold text-muted">Observados</span>
                                    <i class="bi bi-exclamation-triangle-fill text-warning fs-4"></i>
                                </div>
                                <h3 class="fw-bold mb-0 text-warning">{{ kpis.observed_projects || 0 }}</h3>
                                <span class="small text-muted">Subsanación pendiente</span>
                            </div>
                        </div>

                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="card p-3 border-0 shadow-sm rounded-4 h-100 bg-white">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <span class="small fw-semibold text-muted">Aprobados</span>
                                    <i class="bi bi-patch-check text-iah-primary fs-4"></i>
                                </div>
                                <h3 class="fw-bold mb-0 text-iah-primary">{{ kpis.approved_projects || 0 }}</h3>
                                <span class="small text-muted">Listos para publicar</span>
                            </div>
                        </div>

                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="card p-3 border-0 shadow-sm rounded-4 h-100 bg-white">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <span class="small fw-semibold text-muted">Descargas</span>
                                    <i class="bi bi-download text-dark fs-4"></i>
                                </div>
                                <h3 class="fw-bold mb-0 text-dark">{{ kpis.total_downloads || 0 }}</h3>
                                <span class="small text-muted">{{ kpis.total_views || 0 }} vistas</span>
                            </div>
                        </div>
                    </div>

                    <!-- CHARTS ROW -->
                    <div class="row g-4 mb-4">
                        <div class="col-lg-8">
                            <div class="card p-4 border-0 shadow-sm rounded-4 h-100 bg-white">
                                <h5 class="fw-bold text-iah-primary mb-3 fs-6">
                                    <i class="bi bi-graph-up me-1"></i> Evolución Mensual de Registro de Proyectos
                                </h5>
                                <div style="height: 260px;">
                                    <canvas ref="monthChartCanvas"></canvas>
                                </div>
                            </div>
                        </div>

                        <div class="col-lg-4">
                            <div class="card p-4 border-0 shadow-sm rounded-4 h-100 bg-white">
                                <h5 class="fw-bold text-iah-primary mb-3 fs-6">
                                    <i class="bi bi-pie-chart me-1"></i> Proyectos por Programa
                                </h5>
                                <div style="height: 260px;">
                                    <canvas ref="progChartCanvas"></canvas>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- MASTER PROJECTS TABLE -->
                    <div class="card p-4 border-0 shadow-sm rounded-4 bg-white">
                        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
                            <h5 class="fw-bold text-iah-primary mb-0">Gestión de Expedientes Académicos</h5>

                            <div class="d-flex flex-wrap gap-2">
                                <select v-model="statusFilter" @change="fetchProjects(1)" class="form-select form-select-sm w-auto">
                                    <option value="">Todos los estados</option>
                                    <option value="submitted">Enviados (Nuevos)</option>
                                    <option value="under_review">En Revisión Documental</option>
                                    <option value="observed">Observados</option>
                                    <option value="corrected">Corregidos</option>
                                    <option value="under_evaluation">En Evaluación</option>
                                    <option value="approved">Aprobados</option>
                                    <option value="published">Publicados</option>
                                    <option value="draft">Borradores</option>
                                </select>

                                <input
                                    type="text"
                                    v-model="searchTerm"
                                    @keyup.enter="fetchProjects(1)"
                                    placeholder="Buscar código o título..."
                                    class="form-control form-control-sm w-auto"
                                >
                                <button @click="fetchProjects(1)" class="btn btn-sm btn-iah-primary">
                                    <i class="bi bi-search"></i>
                                </button>
                            </div>
                        </div>

                        <!-- Table -->
                        <div class="table-responsive">
                            <table class="table table-hover align-middle mb-0">
                                <thead class="table-light small">
                                    <tr>
                                        <th>Código</th>
                                        <th>Título del Proyecto</th>
                                        <th>Programa</th>
                                        <th>Autores</th>
                                        <th>Estado</th>
                                        <th>Año</th>
                                        <th class="text-end">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="proj in projects" :key="proj.id">
                                        <td>
                                            <span class="fw-bold font-monospace small">{{ proj.code }}</span>
                                        </td>
                                        <td>
                                            <router-link :to="'/proyecto/' + proj.id" class="text-decoration-none fw-semibold text-dark hover-primary" style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-width: 380px;">
                                                {{ proj.title }}
                                            </router-link>
                                            <div class="small text-muted">{{ proj.purpose_label }}</div>
                                        </td>
                                        <td>
                                            <span class="badge bg-light text-dark border">{{ proj.program_code }}</span>
                                        </td>
                                        <td class="small">
                                            <div v-for="a in (proj.authors || []).slice(0, 2)" :key="a.full_name">
                                                {{ a.full_name }}
                                            </div>
                                        </td>
                                        <td>
                                            <span :class="['badge rounded-pill', getStatusBadge(proj.status)]">
                                                {{ getStatusLabel(proj.status) }}
                                            </span>
                                            <div v-if="proj.evaluators_count > 0" class="mt-1" style="font-size: 0.72rem;">
                                                <span class="badge bg-primary-subtle text-primary border border-primary border-opacity-25 px-2 py-0">
                                                    <i class="bi bi-award-fill me-1"></i>Dictámenes: {{ proj.evaluations_count }} / {{ proj.evaluators_count }}
                                                </span>
                                            </div>
                                        </td>
                                        <td>{{ proj.execution_year }}</td>
                                        <td class="text-end text-nowrap">
                                            <router-link :to="'/proyecto/' + proj.id" class="btn btn-sm btn-outline-secondary rounded-pill me-1" title="Ver ficha">
                                                <i class="bi bi-eye"></i>
                                            </router-link>
                                            <button v-if="canAssignJurados && (isReviewable(proj) || proj.evaluators_count > 0)" @click="openAssignJuradosModal(proj)" class="btn btn-sm btn-outline-primary rounded-pill me-1" title="Ver comité de jurados evaluadores">
                                                <i class="bi bi-award-fill me-1"></i> Jurados
                                                <span v-if="proj.evaluators_count > 0" class="badge bg-primary text-white ms-1 rounded-pill">{{ proj.evaluators_count }}</span>
                                            </button>
                                            <button v-if="isReviewable(proj)" @click="openReviewModal(proj)" class="btn btn-sm btn-primary rounded-pill me-1" title="Revisar expediente">
                                                <i class="bi bi-clipboard-check me-1"></i> Revisar
                                            </button>
                                            <button v-if="proj.needs_regularization" @click="requestRegularization(proj)" :disabled="isSavingDecision" class="btn btn-sm btn-outline-primary rounded-pill">
                                                Solicitar regularización
                                            </button>
                                            <button v-else-if="proj.status === 'approved'" @click="openPublishModal(proj)" class="btn btn-sm btn-success rounded-pill" title="Publicar en repositorio">
                                                <i class="bi bi-upload me-1"></i> Publicar
                                            </button>
                                        </td>
                                    </tr>
                                    <tr v-if="projects.length === 0">
                                        <td colspan="7" class="text-center py-4 text-muted">
                                            No se encontraron expedientes con los filtros seleccionados.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <!-- Pagination -->
                        <div v-if="totalProjects > perPage" class="d-flex justify-content-between align-items-center mt-3 pt-3 border-top small">
                            <span class="text-muted">Total: {{ totalProjects }} proyectos</span>
                            <div class="d-flex gap-1">
                                <button :disabled="currentPage <= 1" @click="fetchProjects(currentPage - 1)" class="btn btn-sm btn-light border">Anterior</button>
                                <span class="btn btn-sm btn-light border disabled">Pág. {{ currentPage }}</span>
                                <button :disabled="currentPage * perPage >= totalProjects" @click="fetchProjects(currentPage + 1)" class="btn btn-sm btn-light border">Siguiente</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ============================================================= -->
                <!-- TAB 2: USERS MANAGEMENT                                       -->
                <!-- ============================================================= -->
                <div v-show="activeTab === 'users'">
                    <div class="card p-4 border-0 shadow-sm rounded-4 bg-white">
                        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-3">
                            <div>
                                <h5 class="fw-bold text-iah-primary mb-1">Directorio de Usuarios del Repositorio</h5>
                                <p class="text-muted small mb-0">Gestión de cuentas institucionales, control RBAC y credenciales Argon2id.</p>
                            </div>
                            <button @click="openCreateUserModal()" class="btn btn-iah-primary rounded-pill px-4 fw-bold">
                                <i class="bi bi-person-plus-fill me-1"></i> Registrar Usuario
                            </button>
                        </div>

                        <!-- Filtros de usuarios -->
                        <div class="row g-2 mb-3">
                            <div class="col-md-4">
                                <input
                                    type="text"
                                    v-model="userSearch"
                                    @keyup.enter="fetchUsers(1)"
                                    placeholder="Buscar por nombre, correo, DNI o código..."
                                    class="form-control form-control-sm"
                                >
                            </div>
                            <div class="col-md-3">
                                <select v-model="userRoleFilter" @change="fetchUsers(1)" class="form-select form-select-sm">
                                    <option value="">Todos los roles</option>
                                    <option v-for="r in allRoles" :key="r.id" :value="r.slug">{{ r.name }}</option>
                                </select>
                            </div>
                            <div class="col-md-3">
                                <select v-model="userStatusFilter" @change="fetchUsers(1)" class="form-select form-select-sm">
                                    <option value="">Todos los estados</option>
                                    <option value="active">Activo</option>
                                    <option value="inactive">Inactivo</option>
                                </select>
                            </div>
                            <div class="col-md-2 d-grid">
                                <button @click="fetchUsers(1)" class="btn btn-sm btn-outline-primary">
                                    <i class="bi bi-search me-1"></i> Filtrar
                                </button>
                            </div>
                        </div>

                        <!-- Users Table -->
                        <div class="table-responsive">
                            <table class="table table-hover align-middle mb-0">
                                <thead class="table-light small">
                                    <tr>
                                        <th>Usuario</th>
                                        <th>Correo / Contacto</th>
                                        <th>DNI / Código</th>
                                        <th>Roles Asignados</th>
                                        <th>Estado</th>
                                        <th>Registro</th>
                                        <th class="text-end">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="u in users" :key="u.id">
                                        <td>
                                            <div class="d-flex align-items-center">
                                                <div class="rounded-circle bg-iah-primary text-white me-2 d-flex align-items-center justify-content-center fw-bold" style="width: 36px; height: 36px; font-size: 0.85rem;">
                                                    {{ u.first_name ? u.first_name.charAt(0) : 'U' }}
                                                </div>
                                                <div>
                                                    <strong class="d-block text-dark">{{ u.first_name }} {{ u.last_name }}</strong>
                                                    <span class="text-muted small font-monospace">@{{ u.username }}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td class="small">
                                            <div><i class="bi bi-envelope text-muted me-1"></i> {{ u.email }}</div>
                                            <div v-if="u.phone" class="text-muted"><i class="bi bi-telephone me-1"></i> {{ u.phone }}</div>
                                        </td>
                                        <td class="small">
                                            <div v-if="u.dni"><strong>DNI:</strong> {{ u.dni }}</div>
                                            <div v-if="u.student_code" class="text-muted"><strong>Cód:</strong> {{ u.student_code }}</div>
                                            <div v-if="!u.dni && !u.student_code" class="text-muted">—</div>
                                        </td>
                                        <td>
                                            <div class="d-flex flex-wrap gap-1">
                                                <span v-for="r in u.roles" :key="r.role_id" class="badge bg-light text-dark border">
                                                    {{ r.role_name }}
                                                    <span v-if="r.program_code" class="text-primary ms-1">({{ r.program_code }})</span>
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <span :class="['badge rounded-pill', u.status === 'active' ? 'bg-success' : 'bg-danger']">
                                                {{ u.status === 'active' ? 'Activo' : 'Inactivo' }}
                                            </span>
                                        </td>
                                        <td class="small text-muted">
                                            {{ u.created_at ? u.created_at.substring(0, 10) : '—' }}
                                        </td>
                                        <td class="text-end text-nowrap">
                                            <button @click="openEditUserModal(u)" class="btn btn-sm btn-outline-primary rounded-pill me-1" title="Editar usuario">
                                                <i class="bi bi-pencil"></i>
                                            </button>
                                            <button @click="openResetPasswordModal(u)" class="btn btn-sm btn-outline-warning rounded-pill me-1" title="Restablecer contraseña">
                                                <i class="bi bi-key"></i>
                                            </button>
                                            <button v-if="u.id !== 1" @click="toggleUserStatus(u)" :class="['btn btn-sm rounded-pill', u.status === 'active' ? 'btn-outline-danger' : 'btn-outline-success']" :title="u.status === 'active' ? 'Desactivar cuenta' : 'Activar cuenta'">
                                                <i :class="['bi', u.status === 'active' ? 'bi-person-x' : 'bi-person-check']"></i>
                                            </button>
                                        </td>
                                    </tr>
                                    <tr v-if="users.length === 0">
                                        <td colspan="7" class="text-center py-4 text-muted">
                                            No se encontraron usuarios con los criterios de búsqueda.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <!-- Users Pagination -->
                        <div v-if="totalUsers > userPerPage" class="d-flex justify-content-between align-items-center mt-3 pt-3 border-top small">
                            <span class="text-muted">Total: {{ totalUsers }} usuarios</span>
                            <div class="d-flex gap-1">
                                <button :disabled="userCurrentPage <= 1" @click="fetchUsers(userCurrentPage - 1)" class="btn btn-sm btn-light border">Anterior</button>
                                <span class="btn btn-sm btn-light border disabled">Pág. {{ userCurrentPage }}</span>
                                <button :disabled="userCurrentPage * userPerPage >= totalUsers" @click="fetchUsers(userCurrentPage + 1)" class="btn btn-sm btn-light border">Siguiente</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ============================================================= -->
                <!-- TAB 3: ROLES & PERMISSIONS                                    -->
                <!-- ============================================================= -->
                <div v-show="activeTab === 'roles'">
                    <div class="card p-4 border-0 shadow-sm rounded-4 bg-white mb-4">
                        <div class="mb-3">
                            <h5 class="fw-bold text-iah-primary mb-1">Estructura de Roles y Matriz de Permisos (RBAC)</h5>
                            <p class="text-muted small mb-0">Perfiles institucionales alineados a las directivas de repositorios tecnológicos del Perú.</p>
                        </div>

                        <div class="row g-4">
                            <div v-for="r in rolesList" :key="r.id" class="col-md-6 col-xl-4">
                                <div class="card h-100 border rounded-4 p-3 shadow-none bg-light bg-opacity-50">
                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                        <span class="badge bg-iah-primary px-3 py-2 fs-6">{{ r.name }}</span>
                                        <span class="badge bg-secondary rounded-pill">{{ r.users_count }} usuarios</span>
                                    </div>
                                    <p class="small text-muted mb-3">{{ r.description }}</p>

                                    <div class="border-top pt-2">
                                        <span class="small fw-bold text-dark d-block mb-1">
                                            Permisos Asociados ({{ (r.permissions || []).length }}):
                                        </span>
                                        <div class="d-flex flex-wrap gap-1" style="max-height: 140px; overflow-y: auto;">
                                            <span v-for="p in r.permissions" :key="p.id" class="badge bg-white text-dark border small" :title="p.description">
                                                {{ p.name }}
                                            </span>
                                            <span v-if="(r.permissions || []).length === 0" class="small text-muted fst-italic">
                                                Sin permisos especiales (Solo lectura pública).
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ============================================================= -->
                <!-- TAB 4: ACADEMIC PROGRAMS                                      -->
                <!-- ============================================================= -->
                <div v-show="activeTab === 'programs'">
                    <div class="card p-4 border-0 shadow-sm rounded-4 bg-white">
                        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-3">
                            <div>
                                <h5 class="fw-bold text-iah-primary mb-1">Programas de Estudio del IES Alto Huallaga</h5>
                                <p class="text-muted small mb-0">Carreras profesionales técnicas autorizadas para el registro y preservación de proyectos.</p>
                            </div>
                            <button @click="openCreateProgramModal()" class="btn btn-iah-primary rounded-pill px-4 fw-bold">
                                <i class="bi bi-plus-circle me-1"></i> Nuevo Programa
                            </button>
                        </div>

                        <div class="table-responsive">
                            <table class="table table-hover align-middle mb-0">
                                <thead class="table-light small">
                                    <tr>
                                        <th style="width: 70px;">Logo</th>
                                        <th>Código</th>
                                        <th>Nombre Oficial del Programa</th>
                                        <th>Proyectos</th>
                                        <th>Comunidades</th>
                                        <th>Estado</th>
                                        <th class="text-end">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="prog in programsList" :key="prog.id">
                                        <td>
                                            <div class="rounded-3 bg-white border p-1 shadow-xs d-flex align-items-center justify-content-center" style="width: 46px; height: 46px; overflow: hidden;">
                                                <img v-if="prog.logo_url" :src="prog.logo_url" :alt="prog.code" class="img-fluid" style="max-height: 38px; max-width: 38px; object-fit: contain;">
                                                <i v-else class="bi bi-mortarboard text-secondary fs-4 opacity-50"></i>
                                            </div>
                                        </td>
                                        <td>
                                            <span class="badge bg-dark font-monospace fs-6 px-3">{{ prog.code }}</span>
                                        </td>
                                        <td>
                                            <strong class="d-block text-dark">{{ prog.name }}</strong>
                                            <span class="text-muted small">{{ prog.description || 'Sin descripción adicional.' }}</span>
                                        </td>
                                        <td>
                                            <span class="badge bg-primary rounded-pill px-3">{{ prog.projects_count || 0 }} proyectos</span>
                                        </td>
                                        <td>
                                            <span class="badge bg-info text-dark rounded-pill px-3">{{ prog.communities_count || 0 }} comunidades</span>
                                        </td>
                                        <td>
                                            <span :class="['badge rounded-pill', prog.is_active ? 'bg-success' : 'bg-secondary']">
                                                {{ prog.is_active ? 'Activo' : 'Inactivo' }}
                                            </span>
                                        </td>
                                        <td class="text-end">
                                            <button @click="openEditProgramModal(prog)" class="btn btn-sm btn-outline-primary rounded-pill">
                                                <i class="bi bi-pencil me-1"></i> Editar
                                            </button>
                                        </td>
                                    </tr>
                                    <tr v-if="programsList.length === 0">
                                        <td colspan="7" class="text-center py-4 text-muted">
                                            No se han registrado programas de estudio.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- ============================================================= -->
                <!-- TAB 5: COMMUNITIES & COLLECTIONS                              -->
                <!-- ============================================================= -->
                <div v-show="activeTab === 'communities'">
                    <div class="card p-4 border-0 shadow-sm rounded-4 bg-white">
                        <div class="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
                            <div>
                                <h5 class="fw-bold text-iah-primary mb-1">Estructura Jerárquica: Comunidades y Colecciones</h5>
                                <p class="text-muted small mb-0">Organización del repositorio según modelo DSpace/Alicia CONCYTEC.</p>
                            </div>
                            <div class="d-flex gap-2">
                                <button @click="openCreateCommunityModal()" class="btn btn-iah-primary rounded-pill px-3 fw-bold">
                                    <i class="bi bi-folder-plus me-1"></i> Nueva Comunidad
                                </button>
                                <button @click="openCreateCollectionModal()" class="btn btn-outline-primary rounded-pill px-3 fw-bold">
                                    <i class="bi bi-collection me-1"></i> Nueva Colección
                                </button>
                            </div>
                        </div>

                        <div class="row g-4">
                            <div v-for="comm in communitiesList" :key="comm.id" class="col-lg-6">
                                <div class="card border rounded-4 p-4 h-100 shadow-sm">
                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                        <div class="d-flex align-items-start gap-3">
                                            <div class="rounded-3 bg-white border p-1 shadow-xs d-flex align-items-center justify-content-center flex-shrink-0" style="width: 50px; height: 50px; overflow: hidden;">
                                                <img v-if="comm.logo_image || comm.logo_url || comm.program_logo_url" :src="comm.logo_image || comm.logo_url || comm.program_logo_url" class="img-fluid" style="max-height: 40px; max-width: 40px; object-fit: contain;">
                                                <i v-else class="bi bi-diagram-3-fill text-secondary fs-3 opacity-50"></i>
                                            </div>
                                            <div>
                                                <div class="d-flex align-items-center gap-2 mb-1">
                                                    <span class="badge bg-iah-primary">Comunidad</span>
                                                    <span v-if="comm.program_code" class="badge bg-light text-secondary border small font-monospace">{{ comm.program_code }}</span>
                                                </div>
                                                <h5 class="fw-bold text-dark mb-1">{{ comm.name }}</h5>
                                                <p class="text-muted small mb-0">{{ comm.description || 'Sin descripción.' }}</p>
                                            </div>
                                        </div>
                                        <button @click="openCreateCollectionModal(comm.id)" class="btn btn-sm btn-light border rounded-pill" title="Añadir colección">
                                            <i class="bi bi-plus-lg"></i>
                                        </button>
                                    </div>

                                    <div class="mt-3 pt-3 border-top">
                                        <span class="small fw-bold text-secondary d-block mb-2">
                                            Colecciones Vinculadas ({{ (comm.collections || []).length }}):
                                        </span>
                                        <div class="d-flex flex-column gap-2">
                                            <div v-for="col in comm.collections" :key="col.id" class="d-flex justify-content-between align-items-center bg-light p-2 rounded-3 small">
                                                <div>
                                                    <i class="bi bi-folder2 text-warning me-2"></i>
                                                    <strong class="text-dark">{{ col.name }}</strong>
                                                    <span v-if="col.description" class="text-muted ms-2 small d-none d-md-inline">{{ col.description }}</span>
                                                </div>
                                                <span class="badge bg-white text-dark border">{{ col.projects_count || 0 }} proyectos</span>
                                            </div>
                                            <div v-if="(comm.collections || []).length === 0" class="text-muted small fst-italic">
                                                No hay colecciones creadas en esta comunidad.
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ============================================================= -->
                <!-- MODALES DE GESTIÓN                                            -->
                <!-- ============================================================= -->

                <!-- MODAL: REGISTRAR / EDITAR USUARIO -->
                <div v-if="showUserModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                    <div class="modal-dialog modal-dialog-centered modal-lg">
                        <div class="modal-content rounded-4 border-0 shadow">
                            <div class="modal-header bg-iah-primary text-white">
                                <h5 class="modal-title fw-bold fs-6">
                                    <i class="bi bi-person-fill-gear me-1"></i>
                                    {{ isEditingUser ? 'Modificar Usuario Institucional' : 'Registrar Nuevo Usuario' }}
                                </h5>
                                <button type="button" class="btn-close btn-close-white" @click="showUserModal = false"></button>
                            </div>
                            <form @submit.prevent="saveUser()">
                                <div class="modal-body p-4">
                                    <div class="row g-3 mb-3">
                                        <div class="col-md-6">
                                            <label class="form-label small fw-semibold">Nombres *</label>
                                            <input type="text" v-model="userForm.first_name" class="form-control" required placeholder="Ej: Juan Carlos">
                                        </div>
                                        <div class="col-md-6">
                                            <label class="form-label small fw-semibold">Apellidos *</label>
                                            <input type="text" v-model="userForm.last_name" class="form-control" required placeholder="Ej: Pérez García">
                                        </div>
                                    </div>

                                    <div class="row g-3 mb-3">
                                        <div class="col-md-6">
                                            <label class="form-label small fw-semibold">Correo Electrónico Institucional *</label>
                                            <input type="email" v-model="userForm.email" class="form-control" required placeholder="usuario@iesaltohuallaga.edu.pe">
                                        </div>
                                        <div class="col-md-6">
                                            <label class="form-label small fw-semibold">Nombre de Usuario (Login) *</label>
                                            <input type="text" v-model="userForm.username" :disabled="isEditingUser" class="form-control font-monospace" required placeholder="ej: jperez">
                                        </div>
                                    </div>

                                    <div v-if="!isEditingUser" class="row g-3 mb-3">
                                        <div class="col-md-12">
                                            <label class="form-label small fw-semibold">Contraseña Inicial (Argon2id) *</label>
                                            <input type="text" v-model="userForm.password" class="form-control font-monospace" required placeholder="Mínimo 8 caracteres">
                                            <span class="text-muted small">Se aplicará algoritmo criptográfico Argon2id con política de seguridad estricta.</span>
                                        </div>
                                    </div>

                                    <div class="row g-3 mb-3">
                                        <div class="col-md-4">
                                            <label class="form-label small fw-semibold">DNI</label>
                                            <input type="text" v-model="userForm.dni" maxlength="8" class="form-control" placeholder="8 dígitos">
                                        </div>
                                        <div class="col-md-4">
                                            <label class="form-label small fw-semibold">Código Estudiante / Docente</label>
                                            <input type="text" v-model="userForm.student_code" class="form-control" placeholder="Ej: APSTI-2026-001">
                                        </div>
                                        <div class="col-md-4">
                                            <label class="form-label small fw-semibold">Teléfono / WhatsApp</label>
                                            <input type="text" v-model="userForm.phone" class="form-control" placeholder="+51 9...">
                                        </div>
                                    </div>

                                    <div class="row g-3 mb-3">
                                        <div class="col-md-6">
                                            <label class="form-label small fw-semibold">Programa de Estudios de Adscripción</label>
                                            <select v-model="userForm.academic_program_id" class="form-select">
                                                <option value="">Ninguno / Transversal</option>
                                                <option v-for="prog in programsList" :key="prog.id" :value="prog.id">
                                                    {{ prog.code }} — {{ prog.name }}
                                                </option>
                                            </select>
                                        </div>
                                        <div class="col-md-6">
                                            <label class="form-label small fw-semibold">Estado de la Cuenta</label>
                                            <select v-model="userForm.status" class="form-select">
                                                <option value="active">Activo</option>
                                                <option value="inactive">Inactivo</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold d-block">Roles Asignados *</label>
                                        <div class="d-flex flex-wrap gap-3 p-3 bg-light rounded-3">
                                            <div v-for="r in allRoles" :key="r.id" class="form-check">
                                                <input
                                                    class="form-check-input"
                                                    type="checkbox"
                                                    :id="'role_' + r.id"
                                                    :value="r.id"
                                                    v-model="userForm.role_ids"
                                                >
                                                <label class="form-check-label small" :for="'role_' + r.id">
                                                    <strong>{{ r.name }}</strong>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="modal-footer bg-light">
                                    <button type="button" class="btn btn-secondary rounded-pill" @click="showUserModal = false">Cancelar</button>
                                    <button type="submit" class="btn btn-iah-primary rounded-pill px-4 fw-bold">Guardar Usuario</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                <!-- MODAL: RESTABLECER CONTRASEÑA -->
                <div v-if="showPasswordModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                    <div class="modal-dialog modal-dialog-centered">
                        <div class="modal-content rounded-4 border-0 shadow">
                            <div class="modal-header bg-warning text-dark">
                                <h5 class="modal-title fw-bold fs-6">
                                    <i class="bi bi-key-fill me-1"></i> Restablecer Contraseña
                                </h5>
                                <button type="button" class="btn-close" @click="showPasswordModal = false"></button>
                            </div>
                            <div class="modal-body p-4">
                                <p class="small text-muted mb-3">
                                    Restablecerás la contraseña del usuario:
                                    <br><strong>{{ passwordUser?.first_name }} {{ passwordUser?.last_name }}</strong> ({{ passwordUser?.email }}).
                                </p>
                                <div class="mb-3">
                                    <label class="form-label small fw-semibold">Nueva Contraseña</label>
                                    <input type="text" v-model="newPasswordInput" class="form-control font-monospace" required>
                                    <span class="text-muted small">Se cifrará con Argon2id y cerrará cualquier sesión activa.</span>
                                </div>
                            </div>
                            <div class="modal-footer bg-light">
                                <button type="button" class="btn btn-secondary rounded-pill" @click="showPasswordModal = false">Cancelar</button>
                                <button type="button" class="btn btn-warning rounded-pill fw-bold" @click="submitResetPassword()">
                                    Confirmar Restablecimiento
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- MODAL: PROGRAMA DE ESTUDIOS -->
                <div v-if="showProgramModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                    <div class="modal-dialog modal-dialog-centered">
                        <div class="modal-content rounded-4 border-0 shadow">
                            <div class="modal-header bg-iah-primary text-white">
                                <h5 class="modal-title fw-bold fs-6">
                                    <i class="bi bi-mortarboard me-1"></i>
                                    {{ isEditingProgram ? 'Editar Programa de Estudios' : 'Nuevo Programa de Estudios' }}
                                </h5>
                                <button type="button" class="btn-close btn-close-white" @click="showProgramModal = false"></button>
                            </div>
                            <form @submit.prevent="saveProgram()">
                                <div class="modal-body p-4">
                                    <!-- LOGO UPLOAD & PREVIEW -->
                                    <div class="mb-3 p-3 bg-light rounded-3 border">
                                        <label class="form-label small fw-bold text-dark d-block mb-2">
                                            <i class="bi bi-image me-1 text-iah-primary"></i> Logotipo / Escudo del Programa
                                        </label>
                                        <div class="d-flex align-items-center gap-3">
                                            <div class="rounded-3 bg-white border shadow-xs d-flex align-items-center justify-content-center p-2 flex-shrink-0"
                                                 style="width: 72px; height: 72px; overflow: hidden;">
                                                <img v-if="programLogoPreview || programForm.logo_url"
                                                     :src="programLogoPreview || programForm.logo_url"
                                                     alt="Preview"
                                                     class="img-fluid"
                                                     style="max-height: 100%; max-width: 100%; object-fit: contain;">
                                                <i v-else class="bi bi-mortarboard text-secondary fs-2 opacity-50"></i>
                                            </div>

                                            <div class="flex-grow-1">
                                                <input type="file"
                                                       ref="programLogoInput"
                                                       accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                                                       class="d-none"
                                                       @change="onProgramLogoSelect">
                                                
                                                <div class="d-flex flex-wrap gap-2 mb-1">
                                                    <button type="button"
                                                            class="btn btn-sm btn-outline-primary rounded-pill px-3"
                                                            @click="$refs.programLogoInput.click()">
                                                        <i class="bi bi-upload me-1"></i> Subir Imagen
                                                    </button>
                                                    <button v-if="programLogoPreview || programForm.logo_url"
                                                            type="button"
                                                            class="btn btn-sm btn-outline-danger rounded-pill px-2"
                                                            @click="removeProgramLogo"
                                                            title="Quitar logotipo">
                                                        <i class="bi bi-trash"></i>
                                                    </button>
                                                </div>
                                                <span class="text-muted small d-block" style="font-size: 0.75rem;">
                                                    PNG, SVG, JPG o WEBP (máx. 5 MB).
                                                </span>
                                            </div>
                                        </div>
                                        
                                        <div class="mt-2 pt-2 border-top">
                                            <label class="form-label text-muted" style="font-size: 0.75rem;">O ruta/URL directa:</label>
                                            <input type="text"
                                                   v-model="programForm.logo_url"
                                                   class="form-control form-control-sm font-monospace text-muted"
                                                   placeholder="/repositorio/public/assets/img/program-...svg">
                                        </div>
                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Código del Programa *</label>
                                        <input type="text" v-model="programForm.code" class="form-control text-uppercase font-monospace" required placeholder="Ej: APSTI, FAR, AGRO">
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Nombre Oficial *</label>
                                        <input type="text" v-model="programForm.name" class="form-control" required placeholder="Ej: Arquitectura de Plataformas y Servicios de TI">
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Descripción</label>
                                        <textarea v-model="programForm.description" rows="3" class="form-control" placeholder="Perfil formativo y campo de aplicación..."></textarea>
                                    </div>
                                    <div v-if="isEditingProgram" class="mb-3">
                                        <label class="form-label small fw-semibold">Estado</label>
                                        <select v-model="programForm.is_active" class="form-select">
                                            <option :value="1">Activo</option>
                                            <option :value="0">Inactivo</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="modal-footer bg-light">
                                    <button type="button" class="btn btn-secondary rounded-pill" @click="showProgramModal = false">Cancelar</button>
                                    <button type="submit" class="btn btn-iah-primary rounded-pill px-4 fw-bold" :disabled="isUploadingProgramLogo">
                                        <span v-if="isUploadingProgramLogo" class="spinner-border spinner-border-sm me-1"></span>
                                        {{ isUploadingProgramLogo ? 'Guardando...' : 'Guardar Programa' }}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                <!-- MODAL: NUEVA COMUNIDAD -->
                <div v-if="showCommunityModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                    <div class="modal-dialog modal-dialog-centered">
                        <div class="modal-content rounded-4 border-0 shadow">
                            <div class="modal-header bg-iah-primary text-white">
                                <h5 class="modal-title fw-bold fs-6">
                                    <i class="bi bi-folder-plus me-1"></i> Registrar Nueva Comunidad
                                </h5>
                                <button type="button" class="btn-close btn-close-white" @click="showCommunityModal = false"></button>
                            </div>
                            <form @submit.prevent="saveCommunity()">
                                <div class="modal-body p-4">
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Nombre de la Comunidad *</label>
                                        <input type="text" v-model="communityForm.name" class="form-control" required placeholder="Ej: Comunidad de Innovación Digital">
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Programa Académico Asociado</label>
                                        <select v-model="communityForm.academic_program_id" class="form-select">
                                            <option value="">Transversal / Institucional</option>
                                            <option v-for="prog in programsList" :key="prog.id" :value="prog.id">{{ prog.name }}</option>
                                        </select>
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Descripción</label>
                                        <textarea v-model="communityForm.description" rows="2" class="form-control"></textarea>
                                    </div>
                                </div>
                                <div class="modal-footer bg-light">
                                    <button type="button" class="btn btn-secondary rounded-pill" @click="showCommunityModal = false">Cancelar</button>
                                    <button type="submit" class="btn btn-iah-primary rounded-pill px-4 fw-bold">Crear Comunidad</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                <!-- MODAL: NUEVA COLECCIÓN -->
                <div v-if="showCollectionModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                    <div class="modal-dialog modal-dialog-centered">
                        <div class="modal-content rounded-4 border-0 shadow">
                            <div class="modal-header bg-iah-primary text-white">
                                <h5 class="modal-title fw-bold fs-6">
                                    <i class="bi bi-collection me-1"></i> Registrar Nueva Colección
                                </h5>
                                <button type="button" class="btn-close btn-close-white" @click="showCollectionModal = false"></button>
                            </div>
                            <form @submit.prevent="saveCollection()">
                                <div class="modal-body p-4">
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Comunidad Pertenciente *</label>
                                        <select v-model="collectionForm.community_id" class="form-select" required>
                                            <option v-for="c in communitiesList" :key="c.id" :value="c.id">{{ c.name }}</option>
                                        </select>
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Nombre de la Colección *</label>
                                        <input type="text" v-model="collectionForm.name" class="form-control" required placeholder="Ej: Ciberseguridad e Infraestructura">
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold">Descripción</label>
                                        <textarea v-model="collectionForm.description" rows="2" class="form-control"></textarea>
                                    </div>
                                </div>
                                <div class="modal-footer bg-light">
                                    <button type="button" class="btn btn-secondary rounded-pill" @click="showCollectionModal = false">Cancelar</button>
                                    <button type="submit" class="btn btn-iah-primary rounded-pill px-4 fw-bold">Crear Colección</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                <!-- MODAL: REVISIÓN DE EXPEDIENTE -->
                <div v-if="showReviewModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                    <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                        <form class="modal-content rounded-4 border-0 shadow" method="post" aria-labelledby="review-title"
                              :action="API_BASE + '/projects/' + selectedProject.id + '/review'" @submit.prevent="submitReview">
                            <div class="modal-header bg-iah-primary text-white">
                                <h5 id="review-title" class="modal-title fw-bold fs-6">
                                    <i class="bi bi-clipboard-check me-1"></i> Dictamen de Revisión Documental
                                </h5>
                                <button type="button" class="btn-close btn-close-white" aria-label="Cerrar" :disabled="isSavingDecision" @click="showReviewModal = false"></button>
                            </div>
                            <div class="modal-body p-4">
                                <p class="small text-muted mb-3">
                                    Expediente: <strong>{{ selectedProject?.code }}</strong> — {{ selectedProject?.title }}
                                    <br>{{ selectedProject.purpose_label }} · Jurados designados: {{ selectedProject.evaluators_count }}
                                </p>

                                <fieldset class="mb-3">
                                    <legend class="form-label small fw-semibold">Resultado de la revisión</legend>
                                    <div class="d-flex flex-wrap gap-3">
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" name="action" value="pass" id="actPass" v-model="reviewForm.action">
                                            <label class="form-check-label small" for="actPass">
                                                <strong class="text-success">Conforme: pasar a evaluación</strong>
                                            </label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" name="action" value="observe" id="actObserve" v-model="reviewForm.action">
                                            <label class="form-check-label small" for="actObserve">
                                                <strong class="text-warning text-dark">Con Observaciones</strong>
                                            </label>
                                        </div>
                                    </div>
                                </fieldset>

                                <p v-if="committeeWarning" class="alert alert-warning small" role="status">{{ committeeWarning }}</p>
                                <fieldset v-if="selectedProject.is_degree && reviewForm.action === 'pass'" class="border rounded p-3 mb-3">
                                    <legend class="fs-6 fw-semibold">Titulación profesional técnica por trabajo de aplicación profesional</legend>
                                    <p class="small text-muted">RVM 049-2022-MINEDU, anexo 1, numerales 15 y 15.2.1. Todos los campos de esta sección son obligatorios.</p>
                                    <fieldset class="mb-3" aria-describedby="mode-help">
                                        <legend class="form-label small fw-semibold">Modalidad de formación *</legend>
                                        <div v-for="mode in ['regular', 'dual', 'alternancia']" :key="mode" class="form-check form-check-inline">
                                            <input type="radio" class="form-check-input" :id="'mode-' + mode" name="training_mode"
                                                   :value="mode" v-model="degreeReview.training_mode" required>
                                            <label class="form-check-label text-capitalize" :for="'mode-' + mode">{{ mode }}</label>
                                        </div>
                                        <div id="mode-help" class="form-text">{{ committeeRequirement(selectedProject) }}</div>
                                    </fieldset>
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold" for="similarity">Similitud (%) *</label>
                                        <input id="similarity" name="similarity" type="number" inputmode="decimal" min="0" max="25" step="any"
                                               class="form-control" v-model.number="degreeReview.similarity" aria-describedby="similarity-help" autocomplete="off" required>
                                        <div id="similarity-help" class="form-text">Registre el porcentaje del servicio externo de similitud, de 0 a 25 % inclusive.</div>
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label small fw-semibold" for="report-ref">Referencia interna del informe de originalidad *</label>
                                        <input id="report-ref" name="report_ref" type="text" class="form-control" v-model.trim="degreeReview.report_ref"
                                               aria-describedby="report-help" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="1024" pattern=".*\\S.*" required>
                                        <div id="report-help" class="form-text">Use el código de archivo interno. No se publicará ni debe copiarse a los comentarios.</div>
                                    </div>
                                    <div class="form-check">
                                        <input type="checkbox" id="eligibility" name="eligibility_verified" class="form-check-input" v-model="degreeReview.eligibility_verified" required>
                                        <label for="eligibility" class="form-check-label small">Verifiqué que todos los autores cuentan con el grado de bachiller técnico, que el asesor y los integrantes del jurado son de especialidades vinculadas al trabajo y que se cumplen los requisitos institucionales. *</label>
                                    </div>
                                </fieldset>

                                <div v-if="reviewForm.action === 'observe'">
                                    <div class="mb-3">
                                        <label for="observation-title" class="form-label small fw-semibold">Título de la Observación</label>
                                        <input id="observation-title" name="observation_title" type="text" v-model="reviewForm.observation_title" class="form-control" placeholder="Ej: Formato APA 7 incompleto en referencias">
                                    </div>
                                    <div class="mb-3">
                                        <label for="observation-text" class="form-label small fw-semibold">Detalle de la Observación para el Estudiante</label>
                                        <textarea id="observation-text" name="observation_text" v-model="reviewForm.observation_text" rows="3" class="form-control" placeholder="Indique claramente qué correcciones debe realizar..."></textarea>
                                    </div>
                                </div>

                                <div class="mb-3">
                                    <label for="review-comment" class="form-label small fw-semibold">Comentarios Internos</label>
                                    <textarea id="review-comment" name="comment" v-model="reviewForm.comment" rows="2" class="form-control" placeholder="Observaciones para el expediente..."></textarea>
                                </div>
                            </div>
                            <div class="modal-footer bg-light">
                                <button type="button" class="btn btn-secondary rounded-pill" :disabled="isSavingDecision" @click="showReviewModal = false">Cancelar</button>
                                <button type="submit" class="btn btn-iah-primary rounded-pill" :disabled="isSavingDecision">Guardar Dictamen</button>
                            </div>
                        </form>
                    </div>
                </div>

                <!-- MODAL: PUBLICACIÓN INSTITUCIONAL -->
                <div v-if="showPublishModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                        <form class="modal-content rounded-4 border-0 shadow" method="post" aria-labelledby="publish-title"
                              :action="API_BASE + '/projects/' + selectedProject.id + '/publish'" @submit.prevent="submitPublish">
                            <div class="modal-header bg-success text-white">
                                <h5 id="publish-title" class="modal-title fw-bold fs-6">
                                    <i class="bi bi-upload me-1"></i> Autorizar Difusión Pública en el Repositorio
                                </h5>
                                <button type="button" class="btn-close btn-close-white" aria-label="Cerrar" :disabled="isSavingDecision" @click="showPublishModal = false"></button>
                            </div>
                            <div class="modal-body p-4">
                                <p class="small text-muted mb-3">
                                    Estás a punto de publicar el proyecto <strong>{{ selectedProject?.code }}</strong>:
                                    <br><span class="fw-semibold text-dark">{{ selectedProject?.title }}</span>
                                    <br>{{ selectedProject.purpose_label }}
                                </p>
                                <div class="alert alert-success small">
                                    <i class="bi bi-check-circle-fill me-1"></i> Al publicar se generará automáticamente el identificador permanente Handle institucional (IAH/{{ selectedProject?.execution_year }}/0000XX) y estará disponible para el público e indexadores.
                                </div>

                                <fieldset v-if="selectedProject.is_degree" class="mb-3">
                                    <legend class="fs-6 fw-semibold">Referencias privadas de sustentación (obligatorias)</legend>
                                    <div class="mb-3">
                                        <label for="act-ref" class="form-label small fw-semibold">Acta aprobatoria del jurado *</label>
                                        <input id="act-ref" name="act_ref" type="text" class="form-control" v-model.trim="publishForm.act_ref"
                                               aria-describedby="act-help" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="1024" pattern=".*\\S.*" required>
                                        <div class="form-text" id="act-help">Indique el número o referencia interna del acta. No incluya las referencias en las notas públicas.</div>
                                    </div>
                                    <label for="recording-ref" class="form-label small fw-semibold">Referencia interna de la grabación *</label>
                                    <input id="recording-ref" name="recording_ref" type="text" class="form-control" v-model.trim="publishForm.recording_ref"
                                           aria-describedby="recording-help" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="1024" pattern=".*\\S.*" required>
                                    <div class="form-text" id="recording-help">Use el código de la grabación custodiada en el servidor del IES, no una URL pública.</div>
                                </fieldset>
                                <div class="mb-3">
                                    <label for="publish-notes" class="form-label small fw-semibold">Notas de Publicación</label>
                                    <textarea id="publish-notes" name="notes" v-model="publishForm.notes" rows="2" class="form-control"></textarea>
                                </div>
                            </div>
                            <div class="modal-footer bg-light">
                                <button type="button" class="btn btn-secondary rounded-pill" :disabled="isSavingDecision" @click="showPublishModal = false">Cancelar</button>
                                <button type="submit" class="btn btn-success rounded-pill fw-bold" :disabled="isSavingDecision">
                                    Confirmar Publicación
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                <!-- MODAL: ASIGNACIÓN DE JURADOS EVALUADORES -->
                <div v-if="showAssignModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.5);">
                    <div class="modal-dialog modal-dialog-centered modal-xl" style="max-width: 1050px; width: 95%;">
                        <div class="modal-content rounded-4 border-0 shadow">
                            <div class="modal-header bg-iah-primary text-white">
                                <div>
                                    <h5 class="modal-title fw-bold fs-6 mb-0">
                                        <i class="bi bi-award-fill me-2"></i> Comité de Jurados Evaluadores
                                    </h5>
                                    <small class="text-white-50">Expediente: {{ currentAssignProject?.code }} — {{ currentAssignProject?.program_code }}</small>
                                </div>
                                <button type="button" class="btn-close btn-close-white" aria-label="Cerrar" :disabled="isSavingAssignment" @click="showAssignModal = false"></button>
                            </div>
                            <div class="modal-body p-4">
                                <!-- Project Summary Banner -->
                                <div class="bg-light p-3 rounded-3 mb-4 border">
                                    <div class="fw-bold text-dark mb-1">{{ currentAssignProject?.title }}</div>
                                    <div class="small mb-2">{{ currentAssignProject.purpose_label }}</div>
                                    <div class="small text-muted d-flex flex-wrap gap-3">
                                        <span><i class="bi bi-person me-1"></i> Autor(es): <strong>{{ (currentAssignProject?.authors || []).map(a => a.full_name).join(', ') || 'N/A' }}</strong></span>
                                        <span><i class="bi bi-calendar-event me-1"></i> Año: <strong>{{ currentAssignProject?.execution_year }}</strong></span>
                                        <span><i class="bi bi-tag me-1"></i> Estado: <span :class="['badge rounded-pill', getStatusBadge(currentAssignProject?.status)]">{{ getStatusLabel(currentAssignProject?.status) }}</span></span>
                                    </div>
                                </div>

                                <!-- Current Committee Members List -->
                                <div class="mb-4">
                                    <div class="d-flex flex-wrap justify-content-between align-items-center mb-2">
                                        <h6 class="fw-bold text-dark mb-0">
                                            <i class="bi bi-people-fill text-primary me-1"></i> Miembros designados ({{ assignedJuradosList.length }})
                                        </h6>
                                        <span v-if="!isLoadingJurados && !juradosLoadFailed && !validCommitteeSize(currentAssignProject, assignedJuradosList.length)" class="badge bg-warning-subtle text-warning-emphasis">
                                            Revise el número de integrantes
                                        </span>
                                    </div>
                                    <p class="small">{{ committeeRequirement(currentAssignProject) }}</p>

                                    <div v-if="isLoadingJurados" class="text-center py-4 text-muted">
                                        <div class="spinner-border spinner-border-sm text-primary me-2"></div> Cargando jurados...
                                    </div>

                                    <p v-else-if="juradosLoadFailed" class="text-danger" role="alert">No se pudo verificar el comité. Vuelva a abrir este panel.</p>
                                    <div v-else-if="assignedJuradosList.length === 0" class="text-center py-4 bg-light rounded-3 text-muted border border-dashed">
                                        <i class="bi bi-person-x fs-3 d-block mb-1 text-secondary"></i>
                                        Aún no se han designado jurados para este proyecto.
                                    </div>

                                    <div v-else class="table-responsive border rounded-3">
                                        <table class="table table-hover align-middle mb-0">
                                            <thead class="table-light small text-uppercase text-muted">
                                                <tr>
                                                    <th>Docente / Evaluador</th>
                                                    <th class="text-nowrap">Cargo en Jurado</th>
                                                    <th class="text-nowrap">Estado</th>
                                                    <th class="text-nowrap">Dictamen / Nota</th>
                                                    <th class="text-nowrap">Límite</th>
                                                    <th v-if="isReviewable(currentAssignProject)" class="text-end text-nowrap">Acción</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr v-for="jurado in assignedJuradosList" :key="jurado.assignment_id">
                                                    <td>
                                                        <div class="fw-semibold text-dark">{{ jurado.full_name || (jurado.first_name ? (jurado.first_name + ' ' + jurado.last_name) : jurado.email) }}</div>
                                                        <div class="small text-muted" v-if="jurado.full_name || jurado.first_name">{{ jurado.email }}</div>
                                                    </td>
                                                    <td>
                                                        <span :class="[
                                                            'badge rounded-pill',
                                                            jurado.jury_role === 'Presidente del Jurado' ? 'bg-primary' :
                                                            jurado.jury_role === 'Secretario del Jurado' ? 'bg-info text-dark' :
                                                            jurado.jury_role === 'Vocal del Jurado' ? 'bg-secondary' : 'bg-light text-dark border'
                                                        ]">
                                                            {{ jurado.jury_role || 'Evaluador' }}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span v-if="jurado.status === 'completed'" class="badge bg-success">
                                                            <i class="bi bi-check2-all me-1"></i> Evaluado
                                                        </span>
                                                        <span v-else class="badge bg-warning text-dark">
                                                            <i class="bi bi-hourglass-split me-1"></i> Pendiente
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <div v-if="jurado.status === 'completed' && jurado.result">
                                                            <span :class="[
                                                                'badge rounded-pill',
                                                                jurado.result === 'approved' ? 'bg-success' :
                                                                jurado.result === 'observed' ? 'bg-warning text-dark' : 'bg-danger'
                                                            ]">
                                                                {{ getStatusLabel(jurado.result) }}
                                                            </span>
                                                            <div v-if="jurado.total_score != null" class="small text-muted fw-bold mt-1">
                                                                {{ jurado.total_score }} / 20 pts
                                                            </div>
                                                        </div>
                                                        <span v-else class="text-muted small">—</span>
                                                    </td>
                                                    <td class="small text-muted">
                                                        {{ jurado.due_date || 'Sin límite' }}
                                                    </td>
                                                    <td v-if="isReviewable(currentAssignProject)" class="text-end">
                                                        <button type="button" :disabled="!canRemoveMember(jurado)" @click="deleteJuradoAssignment(jurado)"
                                                                class="btn btn-sm btn-outline-danger rounded-circle p-1" aria-label="Remover jurado"
                                                                :title="jurado.evaluation_id ? 'No se puede retirar a un jurado con dictamen registrado' : 'Remover jurado'" style="width: 28px; height: 28px;">
                                                            <i class="bi bi-trash"></i>
                                                        </button>
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <!-- Designation Form -->
                                <form v-if="canAddMember" class="card border border-primary border-opacity-25 bg-primary-subtle rounded-3 p-3"
                                      method="post" :action="API_BASE + '/projects/' + currentAssignProject.id + '/assign-evaluators'"
                                      aria-labelledby="assign-title" @submit.prevent="saveJuradoAssignment">
                                    <h6 id="assign-title" class="fw-bold text-primary mb-3">
                                        <i class="bi bi-person-plus-fill me-1"></i> Designar miembro del jurado
                                    </h6>
                                    <div class="row g-3">
                                        <div class="col-md-6">
                                            <label for="evaluator-id" class="form-label small fw-semibold text-dark">Docente / Evaluador *</label>
                                            <select id="evaluator-id" name="evaluator_id" v-model="assignForm.evaluator_id" class="form-select form-select-sm" required>
                                                <option value="" disabled>Seleccione un evaluador...</option>
                                                <option v-for="ev in unassignedEvaluators" :key="ev.id" :value="ev.id">
                                                    {{ ev.last_name }} {{ ev.first_name }} ({{ ev.role_name }})
                                                </option>
                                            </select>
                                        </div>
                                        <div class="col-md-6">
                                            <label for="jury-role" class="form-label small fw-semibold text-dark">Cargo en el Jurado *</label>
                                            <select id="jury-role" name="jury_role" v-model="assignForm.jury_role" class="form-select form-select-sm" required>
                                                <option value="Presidente del Jurado">Presidente del Jurado</option>
                                                <option value="Secretario del Jurado">Secretario del Jurado</option>
                                                <option value="Vocal del Jurado">Vocal del Jurado</option>
                                                <option value="Representante del sector productivo">Representante del sector productivo</option>
                                                <option value="Evaluador Titular">Evaluador Titular</option>
                                                <option value="Evaluador Suplente">Evaluador Suplente</option>
                                            </select>
                                        </div>
                                        <div class="col-md-6">
                                            <label for="jury-date" class="form-label small fw-semibold text-dark">Fecha Límite de Dictamen</label>
                                            <input id="jury-date" name="due_date" type="date" v-model="assignForm.due_date" class="form-control form-control-sm">
                                        </div>
                                        <div class="col-md-6">
                                            <label for="jury-notes" class="form-label small fw-semibold text-dark">Notas / Instrucciones adicionales</label>
                                            <input id="jury-notes" name="notes" type="text" v-model="assignForm.notes" class="form-control form-control-sm" placeholder="Ej: Revisar capítulo de propuesta técnica...">
                                        </div>
                                    </div>

                                    <div class="d-flex justify-content-end mt-3">
                                        <button type="submit" :disabled="isSavingAssignment" class="btn btn-sm btn-primary rounded-pill px-3 fw-semibold">
                                            <span v-if="isSavingAssignment" class="spinner-border spinner-border-sm me-1"></span>
                                            <i v-else class="bi bi-check2-circle me-1"></i> Designar evaluador
                                        </button>
                                    </div>
                                </form>

                                <!-- Academic Notice -->
                                <div class="alert alert-light border small text-muted mt-3 mb-0 d-flex align-items-center gap-2">
                                    <i class="bi bi-info-circle text-primary fs-5"></i>
                                    <div>
                                        La designación no cambia el estado del expediente. La evaluación comienza cuando la revisión documental es conforme.
                                        No se puede retirar a un jurado con un dictamen registrado.
                                    </div>
                                </div>
                            </div>
                            <div class="modal-footer bg-light">
                                <button type="button" class="btn btn-secondary rounded-pill px-4" :disabled="isSavingAssignment" @click="showAssignModal = false">Cerrar</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
