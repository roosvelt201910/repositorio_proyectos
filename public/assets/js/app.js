import apiClient, { API_BASE } from './api.js';
import HomeView from './views/HomeView.js?v=2.1';
import SearchView from './views/SearchView.js?v=2.1';
import ProjectDetailView from './views/ProjectDetailView.js?v=2.3';
import CommunityView from './views/CommunityView.js?v=2.1';
import ProjectWizardView from './views/ProjectWizardView.js?v=2.2';
import AdminDashboardView from './views/AdminDashboardView.js?v=2.3';
import StudentDashboardView from './views/StudentDashboardView.js?v=2.2';
import EvaluatorDashboardView from './views/EvaluatorDashboardView.js?v=2.1';
import SettingsView from './views/SettingsView.js?v=2.3';
import LoginView from './views/LoginView.js?v=2.2';
import PolicyView from './views/PolicyView.js?v=2.1';
import ManualView from './views/ManualView.js?v=2.1';
import ProcedureView from './views/ProcedureView.js?v=2.1';
import StatisticsView from './views/StatisticsView.js?v=2.1';

const routes = [
    { path: '/', component: HomeView },
    { path: '/buscar', component: SearchView },
    { path: '/proyecto/:id', component: ProjectDetailView },
    { path: '/comunidad/:slug', component: CommunityView },
    { path: '/registro-proyecto', component: ProjectWizardView },
    { path: '/admin/dashboard', component: AdminDashboardView },
    { path: '/estudiante/dashboard', component: StudentDashboardView },
    { path: '/evaluador/dashboard', component: EvaluatorDashboardView },
    { path: '/configuracion', component: SettingsView },
    { path: '/login', component: LoginView },
    { path: '/politica', component: PolicyView },
    { path: '/manual', component: ManualView },
    { path: '/procedimiento', component: ProcedureView },
    { path: '/estadisticas', component: StatisticsView },
    { path: '/perfil', redirect: () => { setTimeout(() => window.dispatchEvent(new Event('open-profile-modal')), 100); return '/'; } },
    { path: '/section-hero', redirect: '/configuracion?tab=hero' },
    { path: '/:pathMatch(.*)*', redirect: '/' }
];

const router = VueRouter.createRouter({
    history: VueRouter.createWebHashHistory(),
    routes,
    scrollBehavior() {
        return { top: 0 };
    }
});

// Navigation guard for role-protected views
router.beforeEach((to, from, next) => {
    const token = localStorage.getItem('iah_token');
    const userStr = localStorage.getItem('iah_user');
    let user = null;
    if (userStr) {
        try { user = JSON.parse(userStr); } catch {}
    }

    const protectedRoutes = {
        '/registro-proyecto': ['student', 'admin', 'super_admin'],
        '/admin/dashboard': ['super_admin', 'admin', 'coordinator'],
        '/configuracion': ['super_admin'],
        '/evaluador/dashboard': ['evaluator', 'super_admin'],
        '/estudiante/dashboard': ['student', 'super_admin'],
        '/perfil': ['super_admin', 'admin', 'coordinator', 'advisor', 'evaluator', 'student']
    };

    const requiredRoles = protectedRoutes[to.path];
    if (requiredRoles) {
        if (!token || !user) {
            Swal.fire({
                title: 'Inicio de Sesión Requerido',
                text: 'Para registrar un proyecto de investigación o titulación, debe iniciar sesión con su cuenta institucional de estudiante o administrador.',
                icon: 'info',
                confirmButtonColor: '#123B6D'
            });
            next({ path: '/login', query: { redirect: to.fullPath } });
            return;
        }
        const userRoles = user.roles || [];
        const hasAccess = userRoles.some(r => requiredRoles.includes(r) || r === 'super_admin');
        if (!hasAccess) {
            Swal.fire({
                title: 'Acceso Restringido',
                text: 'Su usuario actual no cuenta con permisos para registrar nuevos proyectos (función exclusiva de estudiantes y administradores).',
                icon: 'warning',
                confirmButtonColor: '#123B6D'
            });
            next('/');
            return;
        }
    }

    next();
});

const app = Vue.createApp({
    setup() {
        const { ref, onMounted, provide } = Vue;
        const currentUser = ref(null);
        const notifications = ref([]);
        const unreadCount = ref(0);
        const showNotifDropdown = ref(false);

        const checkAuth = () => {
            const stored = localStorage.getItem('iah_user');
            if (stored) {
                try {
                    currentUser.value = JSON.parse(stored);
                    fetchNotifications();
                } catch {
                    currentUser.value = null;
                }
            } else {
                currentUser.value = null;
            }
        };

        const fetchNotifications = async () => {
            if (!currentUser.value) return;
            try {
                const res = await apiClient.get('/notifications');
                notifications.value = res.data?.data || [];
                unreadCount.value = res.data?.meta?.unread_count || 0;
            } catch (err) {
                // Ignore silent auth errors
            }
        };

        const markAsRead = async (id) => {
            try {
                await apiClient.post(`/notifications/${id}/read`);
                fetchNotifications();
            } catch {}
        };

        const markAllAsRead = async () => {
            try {
                await apiClient.post('/notifications/read-all');
                fetchNotifications();
            } catch {}
        };

        const logout = async () => {
            try {
                await apiClient.post('/auth/logout');
            } catch {}
            localStorage.removeItem('iah_token');
            localStorage.removeItem('iah_user');
            currentUser.value = null;
            router.push('/');
        };

        const publicSettings = ref({});
        provide('publicSettings', publicSettings);

        const fetchPublicSettings = async () => {
            try {
                const res = await apiClient.get('/settings/public');
                publicSettings.value = res.data?.data || {};
            } catch {}
        };

        const hasRole = (role) => {
            const roles = currentUser.value?.roles || [];
            if (roles.includes('super_admin')) return true;
            return roles.includes(role);
        };

        const hasExactRole = (role) => {
            const roles = currentUser.value?.roles || [];
            return roles.includes(role);
        };

        const isWorkspaceActive = Vue.computed(() => {
            const hash = window.location.hash || '';
            return hash.includes('/admin') || hash.includes('/evaluador') || hash.includes('/estudiante') || hash.includes('/configuracion');
        });

        // Profile Customization State & Methods
        const showProfileModal = ref(false);
        const profileTab = ref('personal');
        const isSavingProfile = ref(false);
        const isSavingPassword = ref(false);

        const profileForm = Vue.reactive({
            first_name: '',
            last_name: '',
            email: '',
            phone: '',
            address: '',
            city: 'Tocache',
            specialty: '',
            orcid: '',
            biography: '',
            dni: '',
            student_code: '',
            username: ''
        });

        const passwordForm = Vue.reactive({
            current_password: '',
            new_password: '',
            confirm_password: ''
        });

        const primaryRoleLabel = Vue.computed(() => {
            const roles = currentUser.value?.roles || [];
            if (roles.includes('super_admin')) return 'Super Administrador';
            if (roles.includes('admin')) return 'Administrador del Repositorio';
            if (roles.includes('coordinator')) return 'Coordinador Académico';
            if (roles.includes('advisor')) return 'Docente Asesor';
            if (roles.includes('evaluator')) return 'Jurado Evaluador';
            if (roles.includes('student')) return 'Estudiante / Autor';
            return 'Usuario Institucional';
        });

        const openProfileModal = async () => {
            if (!currentUser.value) return;
            try {
                const res = await apiClient.get('/auth/me');
                if (res.data?.data) {
                    const u = res.data.data;
                    currentUser.value = u;
                    localStorage.setItem('iah_user', JSON.stringify(u));
                }
            } catch {}

            const u = currentUser.value || {};
            profileForm.first_name = u.first_name || '';
            profileForm.last_name = u.last_name || '';
            profileForm.email = u.email || '';
            profileForm.phone = u.phone || '';
            profileForm.address = u.address || '';
            profileForm.city = u.city || 'Tocache';
            profileForm.specialty = u.specialty || '';
            profileForm.orcid = u.orcid || '';
            profileForm.biography = u.biography || '';
            profileForm.dni = u.dni || '';
            profileForm.student_code = u.student_code || '';
            profileForm.username = u.username || '';

            profileTab.value = 'personal';
            showProfileModal.value = true;
        };

        const closeProfileModal = () => {
            showProfileModal.value = false;
        };

        const saveProfile = async () => {
            if (!profileForm.first_name || !profileForm.last_name || !profileForm.email) {
                Swal.fire('Campos requeridos', 'Nombres, apellidos y correo electrónico son obligatorios.', 'warning');
                return;
            }

            isSavingProfile.value = true;
            try {
                const res = await apiClient.put('/auth/profile', {
                    first_name: profileForm.first_name,
                    last_name: profileForm.last_name,
                    email: profileForm.email,
                    phone: profileForm.phone,
                    address: profileForm.address,
                    city: profileForm.city,
                    specialty: profileForm.specialty,
                    orcid: profileForm.orcid,
                    biography: profileForm.biography
                });

                if (res.data?.data) {
                    currentUser.value = res.data.data;
                    localStorage.setItem('iah_user', JSON.stringify(res.data.data));
                    window.dispatchEvent(new Event('auth-changed'));
                }

                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: 'success',
                    title: '¡Perfil actualizado exitosamente!',
                    showConfirmButton: false,
                    timer: 2500
                });
                showProfileModal.value = false;
            } catch (err) {
                const msg = err.response?.data?.message || 'Error al actualizar el perfil de usuario.';
                Swal.fire('Error', msg, 'error');
            } finally {
                isSavingProfile.value = false;
            }
        };

        const updatePassword = async () => {
            if (!passwordForm.current_password || !passwordForm.new_password) {
                Swal.fire('Campos obligatorios', 'Complete la contraseña actual y la nueva contraseña.', 'warning');
                return;
            }
            if (passwordForm.new_password.length < 8) {
                Swal.fire('Contraseña insegura', 'La nueva contraseña debe tener como mínimo 8 caracteres.', 'warning');
                return;
            }
            if (passwordForm.new_password !== passwordForm.confirm_password) {
                Swal.fire('No coincide', 'La confirmación de contraseña no coincide con la nueva contraseña.', 'warning');
                return;
            }

            isSavingPassword.value = true;
            try {
                await apiClient.post('/auth/change-password', {
                    current_password: passwordForm.current_password,
                    new_password: passwordForm.new_password
                });

                passwordForm.current_password = '';
                passwordForm.new_password = '';
                passwordForm.confirm_password = '';

                Swal.fire({
                    icon: 'success',
                    title: 'Contraseña Actualizada',
                    text: 'Su contraseña ha sido modificada con éxito.',
                    confirmButtonColor: '#123B6D'
                });
            } catch (err) {
                const msg = err.response?.data?.message || 'Error al actualizar la contraseña.';
                Swal.fire('Error', msg, 'error');
            } finally {
                isSavingPassword.value = false;
            }
        };

        onMounted(() => {
            checkAuth();
            fetchPublicSettings();
            window.addEventListener('auth-changed', checkAuth);
            window.addEventListener('settings-changed', fetchPublicSettings);
            window.addEventListener('open-profile-modal', openProfileModal);
        });

        return {
            currentUser,
            publicSettings,
            notifications,
            unreadCount,
            showNotifDropdown,
            logout,
            hasRole,
            hasExactRole,
            isWorkspaceActive,
            markAsRead,
            markAllAsRead,
            showProfileModal,
            profileTab,
            profileForm,
            passwordForm,
            primaryRoleLabel,
            isSavingProfile,
            isSavingPassword,
            openProfileModal,
            closeProfileModal,
            saveProfile,
            updatePassword,
            currentYear: new Date().getFullYear(),
            API_BASE
        };
    },
    template: `
        <div class="app-root d-flex flex-column min-vh-100">
            <!-- TOP INSTITUTIONAL BAR -->
            <div class="py-1 px-3 text-white small" style="background-color: var(--iah-dark); font-size: 0.8rem;">
                <div class="container d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div class="d-flex align-items-center flex-wrap">
                        <i class="bi bi-geo-alt-fill text-danger me-1"></i> {{ publicSettings.institution_location || 'Tocache, San Martín, Perú' }} &nbsp;|&nbsp;
                        <i class="bi bi-mortarboard-fill text-warning me-1"></i> Educación Superior Tecnológica Pública
                    </div>
                    <div class="d-none d-md-flex align-items-center gap-3">
                        <router-link
                            v-if="publicSettings.policy_enabled !== '0'"
                            to="/politica"
                            class="text-white text-decoration-none fw-bold d-inline-flex align-items-center gap-1 top-normative-link"
                            style="font-size: 0.78rem; letter-spacing: 0.5px;"
                        >
                            <i class="bi bi-shield-check text-warning"></i> POLÍTICA
                        </router-link>

                        <router-link
                            v-if="publicSettings.manual_enabled !== '0'"
                            to="/manual"
                            class="text-white text-decoration-none fw-bold d-inline-flex align-items-center gap-1 top-normative-link"
                            style="font-size: 0.78rem; letter-spacing: 0.5px;"
                        >
                            <i class="bi bi-book text-info"></i> MANUAL
                        </router-link>

                        <router-link
                            v-if="publicSettings.procedure_enabled !== '0'"
                            to="/procedimiento"
                            class="text-white text-decoration-none fw-bold d-inline-flex align-items-center gap-1 top-normative-link"
                            style="font-size: 0.78rem; letter-spacing: 0.5px;"
                        >
                            <i class="bi bi-diagram-3 text-success"></i> PROCEDIMIENTO REPOSITORIO
                        </router-link>

                        <router-link
                            v-if="publicSettings.statistics_enabled !== '0'"
                            to="/estadisticas"
                            class="text-white text-decoration-none fw-bold d-inline-flex align-items-center gap-1 top-normative-link"
                            style="font-size: 0.78rem; letter-spacing: 0.5px;"
                        >
                            <i class="bi bi-graph-up text-danger"></i> ESTADÍSTICAS
                        </router-link>

                        <span class="text-white text-opacity-25">|</span>
                        <a :href="API_BASE + '/oai?verb=Identify'" target="_blank" class="text-white text-opacity-75 text-decoration-none small">
                            <i class="bi bi-hdd-network me-1"></i> OAI-PMH 2.0
                        </a>
                    </div>
                </div>
            </div>

            <!-- MAIN HEADER & NAVIGATION -->
            <header class="navbar navbar-expand-lg bg-white border-bottom shadow-sm sticky-top py-2">
                <div class="container">
                    <router-link to="/" class="navbar-brand d-flex align-items-center me-3 py-0">
                        <!-- SI HAY LOGO INSTITUCIONAL CARGA DIRECTO Y LIMPIO -->
                        <template v-if="publicSettings.logo_url">
                            <img
                                :src="publicSettings.logo_url"
                                :alt="publicSettings.institution_name || 'IES Alto Huallaga'"
                                class="brand-logo-img d-inline-block"
                                @error="publicSettings.logo_url = ''"
                            >
                        </template>

                        <!-- SI NO HAY LOGO CARGA EL ICONO + NOMBRE INSTITUCIONAL -->
                        <template v-else>
                            <div class="rounded-3 bg-iah-primary text-white me-2 d-flex align-items-center justify-content-center shadow-sm" style="width: 44px; height: 44px;">
                                <i class="bi bi-bank2 fs-5"></i>
                            </div>
                            <div>
                                <span class="d-block fw-bold text-iah-primary brand-font lh-1" style="font-size: 1.15rem;">
                                    {{ publicSettings.institution_short_name || 'IES ALTO HUALLAGA' }}
                                </span>
                                <span class="text-muted text-uppercase" style="font-size: 0.68rem; letter-spacing: 0.8px;">
                                    Repositorio Institucional
                                </span>
                            </div>
                        </template>
                    </router-link>

                    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav">
                        <span class="navbar-toggler-icon"></span>
                    </button>

                    <div class="collapse navbar-collapse" id="mainNav">
                        <div class="navbar-nav me-auto d-flex flex-column flex-lg-row align-items-lg-center gap-1 py-1">
                            <!-- 1. INICIO -->
                            <router-link to="/" class="nav-link-modern" exact>
                                <i class="bi bi-house-door text-iah-primary"></i>
                                <span>Inicio</span>
                            </router-link>

                            <!-- 2. EXPLORAR PROYECTOS -->
                            <router-link to="/buscar" class="nav-link-modern">
                                <i class="bi bi-compass text-iah-primary"></i>
                                <span>Explorar Proyectos</span>
                            </router-link>

                            <!-- 3. REGISTRAR PROYECTO (DISTINCT CTA PILL) -->
                            <router-link to="/registro-proyecto" class="nav-cta-pill mx-lg-1 my-1 my-lg-0">
                                <i class="bi bi-plus-circle-fill"></i>
                                <span>Registrar Proyecto</span>
                            </router-link>

                            <!-- 4. NORMATIVA Y GUÍAS (MODERN DROPDOWN) -->
                            <div class="dropdown">
                                <button
                                    class="nav-link-modern dropdown-toggle border-0 bg-transparent"
                                    type="button"
                                    data-bs-toggle="dropdown"
                                    aria-expanded="false"
                                >
                                    <i class="bi bi-journal-bookmark text-iah-primary"></i>
                                    <span>Normativa</span>
                                </button>
                                <div class="dropdown-menu dropdown-menu-modern shadow border-0 p-2">
                                    <div class="px-2 py-1 text-uppercase text-muted fw-bold" style="font-size: 0.68rem; letter-spacing: 0.8px;">
                                        Documentos & Marco Legal
                                    </div>

                                    <router-link v-if="publicSettings.policy_enabled !== '0'" to="/politica" class="dropdown-item-modern">
                                        <div class="menu-icon-box bg-warning bg-opacity-10 text-warning">
                                            <i class="bi bi-shield-check"></i>
                                        </div>
                                        <div>
                                            <div class="fw-semibold text-dark">{{ publicSettings.policy_title || 'Política del Repositorio' }}</div>
                                            <div class="text-muted" style="font-size: 0.72rem;">Acceso abierto y marco legal</div>
                                        </div>
                                    </router-link>

                                    <router-link v-if="publicSettings.manual_enabled !== '0'" to="/manual" class="dropdown-item-modern">
                                        <div class="menu-icon-box bg-info bg-opacity-10 text-info">
                                            <i class="bi bi-book"></i>
                                        </div>
                                        <div>
                                            <div class="fw-semibold text-dark">{{ publicSettings.manual_title || 'Manual de Usuario' }}</div>
                                            <div class="text-muted" style="font-size: 0.72rem;">Guía de depósito y evaluación</div>
                                        </div>
                                    </router-link>

                                    <router-link v-if="publicSettings.procedure_enabled !== '0'" to="/procedimiento" class="dropdown-item-modern">
                                        <div class="menu-icon-box bg-success bg-opacity-10 text-success">
                                            <i class="bi bi-diagram-3"></i>
                                        </div>
                                        <div>
                                            <div class="fw-semibold text-dark">{{ publicSettings.procedure_title || 'Procedimiento Repositorio' }}</div>
                                            <div class="text-muted" style="font-size: 0.72rem;">Flujo reglamentario de 5 etapas</div>
                                        </div>
                                    </router-link>

                                    <router-link v-if="publicSettings.statistics_enabled !== '0'" to="/estadisticas" class="dropdown-item-modern">
                                        <div class="menu-icon-box bg-danger bg-opacity-10 text-danger">
                                            <i class="bi bi-graph-up"></i>
                                        </div>
                                        <div>
                                            <div class="fw-semibold text-dark">{{ publicSettings.statistics_title || 'Estadísticas Públicas' }}</div>
                                            <div class="text-muted" style="font-size: 0.72rem;">Métricas e impacto institucional</div>
                                        </div>
                                    </router-link>

                                    <div class="dropdown-divider my-1"></div>

                                    <a :href="API_BASE + '/oai?verb=Identify'" target="_blank" class="dropdown-item-modern">
                                        <div class="menu-icon-box bg-secondary bg-opacity-10 text-secondary">
                                            <i class="bi bi-hdd-network"></i>
                                        </div>
                                        <div>
                                            <div class="fw-semibold text-dark">Protocolo OAI-PMH 2.0</div>
                                            <div class="text-muted" style="font-size: 0.72rem;">Interoperabilidad ALICIA-CONCYTEC</div>
                                        </div>
                                    </a>
                                </div>
                            </div>

                            <!-- 5. WORKSPACE HUB (SINGLE UNIFIED PILL FOR LOGGED-IN USERS) -->
                            <div v-if="currentUser" class="d-flex align-items-center gap-1 ps-lg-2 border-start-lg ms-lg-1 my-1 my-lg-0">
                                <!-- SuperAdmin / Multi-role user: compact dropdown -->
                                <div v-if="hasRole('super_admin')" class="dropdown">
                                    <button
                                        class="nav-workspace-pill admin-pill dropdown-toggle border-0"
                                        :class="{ 'active': isWorkspaceActive }"
                                        type="button"
                                        data-bs-toggle="dropdown"
                                        aria-expanded="false"
                                        title="Módulos de trabajo y administración"
                                    >
                                        <i class="bi bi-grid-fill"></i>
                                        <span>Espacio de Trabajo</span>
                                    </button>
                                    <div class="dropdown-menu dropdown-menu-modern shadow border-0 p-2" style="min-width: 275px;">
                                        <div class="px-3 py-1 text-uppercase text-muted fw-bold" style="font-size: 0.68rem; letter-spacing: 0.8px;">
                                            Módulos de Gestión
                                        </div>

                                        <router-link to="/admin/dashboard" class="dropdown-item-modern">
                                            <div class="menu-icon-box bg-primary bg-opacity-10 text-primary">
                                                <i class="bi bi-speedometer2"></i>
                                            </div>
                                            <div>
                                                <div class="fw-semibold text-dark">Panel Administrativo</div>
                                                <div class="text-muted" style="font-size: 0.72rem;">Control de usuarios, proyectos y roles</div>
                                            </div>
                                        </router-link>

                                        <router-link to="/evaluador/dashboard" class="dropdown-item-modern">
                                            <div class="menu-icon-box bg-danger bg-opacity-10 text-danger">
                                                <i class="bi bi-award"></i>
                                            </div>
                                            <div>
                                                <div class="fw-semibold text-dark">Jurado Evaluador</div>
                                                <div class="text-muted" style="font-size: 0.72rem;">Calificación con rúbricas académicas</div>
                                            </div>
                                        </router-link>

                                        <router-link to="/estudiante/dashboard" class="dropdown-item-modern">
                                            <div class="menu-icon-box bg-success bg-opacity-10 text-success">
                                                <i class="bi bi-folder2-open"></i>
                                            </div>
                                            <div>
                                                <div class="fw-semibold text-dark">Mis Proyectos</div>
                                                <div class="text-muted" style="font-size: 0.72rem;">Expedientes y trámites de grado</div>
                                            </div>
                                        </router-link>

                                        <div class="dropdown-divider my-1"></div>

                                        <router-link to="/configuracion" class="dropdown-item-modern">
                                            <div class="menu-icon-box bg-secondary bg-opacity-10 text-secondary">
                                                <i class="bi bi-gear-fill"></i>
                                            </div>
                                            <div>
                                                <div class="fw-semibold text-dark">Configuración Institucional</div>
                                                <div class="text-muted" style="font-size: 0.72rem;">Logo, títulos y marco legal</div>
                                            </div>
                                        </router-link>
                                    </div>
                                </div>

                                <!-- Single role users -->
                                <template v-else>
                                    <router-link
                                        v-if="hasExactRole('admin') || hasExactRole('coordinator')"
                                        to="/admin/dashboard"
                                        class="nav-workspace-pill admin-pill"
                                    >
                                        <i class="bi bi-speedometer2"></i>
                                        <span>Administración</span>
                                    </router-link>

                                    <router-link
                                        v-if="hasExactRole('evaluator')"
                                        to="/evaluador/dashboard"
                                        class="nav-workspace-pill evaluator-pill"
                                    >
                                        <i class="bi bi-award"></i>
                                        <span>Jurado</span>
                                    </router-link>

                                    <router-link
                                        v-if="hasExactRole('student')"
                                        to="/estudiante/dashboard"
                                        class="nav-workspace-pill student-pill"
                                    >
                                        <i class="bi bi-folder2-open"></i>
                                        <span>Mis Proyectos</span>
                                    </router-link>
                                </template>
                            </div>
                        </div>

                        <!-- Right User Bar -->
                        <div class="d-flex align-items-center gap-2 mt-2 mt-lg-0">
                            <!-- NOTIFICATIONS BELL -->
                            <div v-if="currentUser" class="dropdown">
                                <button
                                    class="btn btn-light rounded-circle position-relative border d-flex align-items-center justify-content-center shadow-xs"
                                    type="button"
                                    data-bs-toggle="dropdown"
                                    title="Notificaciones"
                                    style="width: 38px; height: 38px;"
                                >
                                    <i class="bi bi-bell-fill text-secondary"></i>
                                    <span v-if="unreadCount > 0" class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style="font-size: 0.65rem;">
                                        {{ unreadCount }}
                                    </span>
                                </button>
                                <div class="dropdown-menu dropdown-menu-end dropdown-menu-modern p-0" style="width: 320px; max-height: 400px; overflow-y: auto;">
                                    <div class="p-3 bg-light border-bottom d-flex justify-content-between align-items-center">
                                        <strong class="small text-iah-primary">Centro de Notificaciones</strong>
                                        <button v-if="unreadCount > 0" @click="markAllAsRead()" class="btn btn-link btn-sm p-0 small text-decoration-none">
                                            Marcar leídas
                                        </button>
                                    </div>
                                    <div v-if="notifications.length === 0" class="p-3 text-center text-muted small">
                                        No hay notificaciones recientes.
                                    </div>
                                    <div v-for="notif in notifications" :key="notif.id" :class="['p-3 border-bottom small', notif.is_read ? 'bg-white' : 'bg-light']">
                                        <div class="d-flex justify-content-between">
                                            <strong class="d-block text-dark">{{ notif.title }}</strong>
                                            <button v-if="!notif.is_read" @click="markAsRead(notif.id)" class="btn btn-link btn-sm p-0 text-muted" title="Marcar como leída">
                                                <i class="bi bi-check2"></i>
                                            </button>
                                        </div>
                                        <p class="text-muted mb-0 small">{{ notif.message }}</p>
                                    </div>
                                </div>
                            </div>

                            <!-- USER LOGGED IN PILL -->
                            <div v-if="currentUser" class="dropdown">
                                <button class="user-profile-pill dropdown-toggle border-0" type="button" data-bs-toggle="dropdown">
                                    <div class="user-avatar-circle">
                                        {{ currentUser.first_name ? currentUser.first_name.charAt(0) : 'U' }}
                                    </div>
                                    <span class="small fw-semibold text-dark text-truncate" style="max-width: 130px;">
                                        {{ currentUser.first_name }}
                                    </span>
                                </button>
                                <ul class="dropdown-menu dropdown-menu-end dropdown-menu-modern shadow border-0 small">
                                    <li class="px-3 py-2 border-bottom">
                                        <div class="fw-bold text-dark">{{ currentUser.first_name }} {{ currentUser.last_name }}</div>
                                        <div class="text-muted" style="font-size: 0.75rem;">{{ currentUser.email }}</div>
                                    </li>
                                    <li v-if="hasRole('super_admin') || hasRole('admin')">
                                        <router-link to="/admin/dashboard" class="dropdown-item-modern">
                                            <div class="menu-icon-box bg-primary bg-opacity-10 text-primary">
                                                <i class="bi bi-speedometer2"></i>
                                            </div>
                                            <span>Panel Administrativo</span>
                                        </router-link>
                                    </li>
                                    <li v-if="hasRole('super_admin')">
                                        <router-link to="/configuracion" class="dropdown-item-modern">
                                            <div class="menu-icon-box bg-secondary bg-opacity-10 text-secondary">
                                                <i class="bi bi-gear-fill"></i>
                                            </div>
                                            <span>Configuración Institucional</span>
                                        </router-link>
                                    </li>
                                    <li v-if="hasRole('evaluator')">
                                        <router-link to="/evaluador/dashboard" class="dropdown-item-modern">
                                            <div class="menu-icon-box bg-danger bg-opacity-10 text-danger">
                                                <i class="bi bi-award"></i>
                                            </div>
                                            <span>Panel de Jurado</span>
                                        </router-link>
                                    </li>
                                    <li>
                                        <router-link to="/estudiante/dashboard" class="dropdown-item-modern">
                                            <div class="menu-icon-box bg-success bg-opacity-10 text-success">
                                                <i class="bi bi-folder2-open"></i>
                                            </div>
                                            <span>Mis Proyectos</span>
                                        </router-link>
                                    </li>
                                    <li><hr class="dropdown-divider my-1"></li>
                                    <li>
                                        <button @click="openProfileModal()" class="dropdown-item-modern w-100 border-0 bg-transparent text-start">
                                            <div class="menu-icon-box bg-info bg-opacity-10 text-info">
                                                <i class="bi bi-person-gear"></i>
                                            </div>
                                            <div>
                                                <div class="fw-semibold text-dark">Personalizar Mi Perfil</div>
                                                <div class="text-muted" style="font-size: 0.7rem;">Correo, teléfono, dirección, bio</div>
                                            </div>
                                        </button>
                                    </li>
                                    <li><hr class="dropdown-divider my-1"></li>
                                    <li>
                                        <button @click="logout()" class="dropdown-item-modern text-danger w-100 border-0 bg-transparent text-start">
                                            <div class="menu-icon-box bg-danger bg-opacity-10 text-danger">
                                                <i class="bi bi-box-arrow-right"></i>
                                            </div>
                                            <span class="fw-semibold">Cerrar Sesión</span>
                                        </button>
                                    </li>
                                </ul>
                            </div>

                            <!-- USER GUEST -->
                            <div v-else>
                                <router-link to="/login" class="btn btn-iah-primary rounded-pill px-4 btn-sm fw-bold shadow-sm">
                                    <i class="bi bi-person-circle me-1"></i> Iniciar Sesión
                                </router-link>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <!-- MAIN ROUTER VIEW -->
            <main class="flex-grow-1">
                <router-view></router-view>
            </main>

            <!-- MASTER FOOTER -->
            <footer class="mt-auto text-white pt-5 pb-3" style="background-color: var(--iah-dark);">
                <div class="container">
                    <div class="row g-4 mb-4">
                        <div class="col-lg-5">
                            <div class="d-flex align-items-center mb-3">
                                <div v-if="publicSettings.logo_url" class="bg-white rounded-3 p-2 me-3 shadow-sm d-inline-flex align-items-center justify-content-center">
                                    <img :src="publicSettings.logo_url" alt="Logo Institucional" style="height: 46px; max-width: 220px; width: auto; object-fit: contain;">
                                </div>
                                <div v-else class="rounded-3 bg-iah-primary p-2 me-2 d-flex align-items-center justify-content-center">
                                    <i class="bi bi-bank2 fs-4 text-white"></i>
                                </div>
                                <div>
                                    <h5 class="fw-bold text-white mb-0">{{ publicSettings.institution_short_name || 'IES ALTO HUALLAGA' }}</h5>
                                    <span class="small text-white text-opacity-75">{{ publicSettings.institution_location || 'Tocache, San Martín, Perú' }}</span>
                                </div>
                            </div>
                            <p class="small text-white text-opacity-75" style="line-height: 1.6;">
                                Institución pública licenciada dedicada a la formación tecnológica de excelencia. El Repositorio Institucional preserva y difunde la propiedad intelectual y soluciones innovadoras para el desarrollo sostenible de la región San Martín.
                            </p>
                            <div v-if="publicSettings.contact_address" class="small text-white text-opacity-75">
                                <i class="bi bi-geo-alt me-1 text-danger"></i> {{ publicSettings.contact_address }}
                            </div>
                            <div v-if="publicSettings.contact_phone || publicSettings.contact_email" class="small text-white text-opacity-75 mt-2 d-flex flex-wrap gap-3">
                                <span v-if="publicSettings.contact_phone"><i class="bi bi-telephone-fill me-1 text-info"></i> {{ publicSettings.contact_phone }}</span>
                                <span v-if="publicSettings.contact_email"><i class="bi bi-envelope-fill me-1 text-warning"></i> {{ publicSettings.contact_email }}</span>
                            </div>
                        </div>

                        <div class="col-6 col-lg-3">
                            <h6 class="fw-bold text-white text-uppercase small mb-3 border-bottom border-white border-opacity-10 pb-2">
                                Programas Académicos
                            </h6>
                            <ul class="list-unstyled small text-white text-opacity-75">
                                <li class="mb-2"><router-link to="/comunidad/comunidad-apsti" class="text-white text-opacity-75 text-decoration-none">Arquitectura de Plataformas y TI</router-link></li>
                                <li class="mb-2"><router-link to="/comunidad/comunidad-farmacia-tecnica" class="text-white text-opacity-75 text-decoration-none">Farmacia Técnica</router-link></li>
                                <li class="mb-2"><router-link to="/comunidad/comunidad-produccion-agropecuaria" class="text-white text-opacity-75 text-decoration-none">Producción Agropecuaria</router-link></li>
                                <li class="mb-2"><router-link to="/comunidad/comunidad-asistencia-administrativa" class="text-white text-opacity-75 text-decoration-none">Asistencia Administrativa</router-link></li>
                            </ul>
                        </div>

                        <div class="col-6 col-lg-4">
                            <h6 class="fw-bold text-white text-uppercase small mb-3 border-bottom border-white border-opacity-10 pb-2">
                                Interoperabilidad & Normatividad
                            </h6>
                            <ul class="list-unstyled small text-white text-opacity-75">
                                <li class="mb-2"><a :href="API_BASE + '/oai?verb=Identify'" target="_blank" class="text-white text-opacity-75 text-decoration-none"><i class="bi bi-diagram-3 me-1"></i> Protocolo OAI-PMH 2.0 (Dublin Core)</a></li>
                                <li class="mb-2"><span class="badge bg-secondary me-1">Handle</span> Identificadores Persistentes IAH</li>
                                <li class="mb-2"><i class="bi bi-shield-check me-1"></i> Ley N.° 29733 de Protección de Datos Personales</li>
                                <li class="mb-2"><i class="bi bi-cc-circle me-1"></i> Licenciamiento Creative Commons CC BY 4.0</li>
                            </ul>
                        </div>
                    </div>

                    <div class="pt-3 border-top border-white border-opacity-10 text-center small text-white text-opacity-50">
                        <span v-if="publicSettings.footer_copyright">{{ publicSettings.footer_copyright.replace('{year}', currentYear) }}</span>
                        <span v-else>© {{ currentYear }} {{ publicSettings.institution_name || 'Instituto de Educación Superior Público "Alto Huallaga"' }} — Todos los derechos reservados. Plataforma de Repositorio Institucional.</span>
                        <p class="mt-2 mb-0 text-white text-opacity-75">Desarrollado por <strong>Ing. Roosvelt Enriquez Gamez</strong></p>
                    </div>
                </div>
            </footer>

            <!-- MODAL PERSONALIZAR PERFIL DE USUARIO -->
            <div v-if="showProfileModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(9, 39, 68, 0.75); backdrop-filter: blur(4px); z-index: 1060;">
                <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                    <div class="modal-content border-0 rounded-4 shadow-lg overflow-hidden">
                        
                        <!-- Modal Header with Institutional Gradient -->
                        <div class="modal-header py-3 px-4 text-white border-0" style="background: linear-gradient(135deg, #123B6D 0%, #092744 100%);">
                            <div class="d-flex align-items-center gap-3">
                                <div class="rounded-circle bg-white text-iah-primary fw-bold d-flex align-items-center justify-content-center shadow-sm" style="width: 52px; height: 52px; font-size: 1.4rem;">
                                    {{ profileForm.first_name ? profileForm.first_name.charAt(0) : 'U' }}
                                </div>
                                <div>
                                    <div class="d-flex align-items-center gap-2 mb-1">
                                        <h5 class="modal-title fw-bold mb-0 text-white">{{ profileForm.first_name }} {{ profileForm.last_name }}</h5>
                                        <span class="badge rounded-pill bg-warning text-dark px-2 py-1 small fw-bold" style="font-size: 0.7rem;">
                                            {{ primaryRoleLabel }}
                                        </span>
                                    </div>
                                    <div class="text-white text-opacity-75 small">
                                        <span><i class="bi bi-person-badge me-1"></i> @{{ profileForm.username }}</span>
                                        <span v-if="profileForm.student_code" class="ms-3"><i class="bi bi-hash me-1"></i> Código: {{ profileForm.student_code }}</span>
                                    </div>
                                </div>
                            </div>
                            <button type="button" class="btn-close btn-close-white" @click="closeProfileModal()"></button>
                        </div>

                        <!-- Navigation Tabs inside Modal -->
                        <div class="bg-light border-bottom px-4 pt-3">
                            <ul class="nav nav-tabs border-bottom-0 gap-2">
                                <li class="nav-item">
                                    <button class="nav-link border-0 rounded-top-3 px-3 py-2 fw-semibold small" 
                                            :class="{ 'active bg-white text-iah-primary border-bottom border-2 border-primary': profileTab === 'personal' }" 
                                            @click="profileTab = 'personal'">
                                        <i class="bi bi-person-lines-fill me-1 text-primary"></i> Contacto & Ubicación
                                    </button>
                                </li>
                                <li class="nav-item">
                                    <button class="nav-link border-0 rounded-top-3 px-3 py-2 fw-semibold small" 
                                            :class="{ 'active bg-white text-iah-primary border-bottom border-2 border-primary': profileTab === 'academico' }" 
                                            @click="profileTab = 'academico'">
                                        <i class="bi bi-mortarboard-fill me-1 text-success"></i> Perfil Académico & ORCID
                                    </button>
                                </li>
                                <li class="nav-item">
                                    <button class="nav-link border-0 rounded-top-3 px-3 py-2 fw-semibold small" 
                                            :class="{ 'active bg-white text-iah-primary border-bottom border-2 border-primary': profileTab === 'seguridad' }" 
                                            @click="profileTab = 'seguridad'">
                                        <i class="bi bi-shield-lock-fill me-1 text-warning"></i> Contraseña & Seguridad
                                    </button>
                                </li>
                            </ul>
                        </div>

                        <!-- Modal Body with Scroll -->
                        <div class="modal-body p-4 bg-white">
                            
                            <!-- TAB 1: DATOS PERSONALES, CONTACTO Y UBICACIÓN -->
                            <div v-show="profileTab === 'personal'">
                                <div class="row g-3">
                                    <div class="col-md-6">
                                        <label class="form-label small fw-bold text-dark mb-1">Nombres <span class="text-danger">*</span></label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-light text-muted"><i class="bi bi-person"></i></span>
                                            <input type="text" class="form-control" v-model="profileForm.first_name" placeholder="Nombres del usuario">
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label small fw-bold text-dark mb-1">Apellidos <span class="text-danger">*</span></label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-light text-muted"><i class="bi bi-person"></i></span>
                                            <input type="text" class="form-control" v-model="profileForm.last_name" placeholder="Apellidos completos">
                                        </div>
                                    </div>

                                    <div class="col-md-7">
                                        <label class="form-label small fw-bold text-dark mb-1">
                                            Correo Electrónico Institucional / Personal <span class="text-danger">*</span>
                                        </label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-light text-muted"><i class="bi bi-envelope-at-fill"></i></span>
                                            <input type="email" class="form-control" v-model="profileForm.email" placeholder="ejemplo@iesaltohuallaga.edu.pe">
                                        </div>
                                        <small class="text-muted" style="font-size: 0.72rem;">Se emplea para inicio de sesión, notificaciones de dictámenes y avisos del repositorio.</small>
                                    </div>

                                    <div class="col-md-5">
                                        <label class="form-label small fw-bold text-dark mb-1">Teléfono / Celular</label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-light text-muted"><i class="bi bi-telephone-fill"></i></span>
                                            <input type="tel" class="form-control" v-model="profileForm.phone" placeholder="+51 942 000 000">
                                        </div>
                                    </div>

                                    <div class="col-md-8">
                                        <label class="form-label small fw-bold text-dark mb-1">Dirección de Residencia</label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-light text-muted"><i class="bi bi-geo-alt-fill"></i></span>
                                            <input type="text" class="form-control" v-model="profileForm.address" placeholder="Jr. San Martín 450, Barrio Comercio">
                                        </div>
                                    </div>

                                    <div class="col-md-4">
                                        <label class="form-label small fw-bold text-dark mb-1">Ciudad / Distrito</label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-light text-muted"><i class="bi bi-building"></i></span>
                                            <input type="text" class="form-control" v-model="profileForm.city" placeholder="Tocache, Uchiza...">
                                        </div>
                                    </div>

                                    <!-- Read-only institutional metadata -->
                                    <div class="col-12 mt-3 pt-3 border-top">
                                        <div class="row g-2 p-2 bg-light rounded-3 small">
                                            <div class="col-md-4">
                                                <span class="text-muted d-block" style="font-size: 0.72rem;">DNI / Doc. Identidad:</span>
                                                <strong class="text-dark">{{ profileForm.dni || 'No registrado' }}</strong>
                                            </div>
                                            <div class="col-md-4">
                                                <span class="text-muted d-block" style="font-size: 0.72rem;">Nombre de Usuario:</span>
                                                <strong class="text-dark">@{{ profileForm.username }}</strong>
                                            </div>
                                            <div class="col-md-4">
                                                <span class="text-muted d-block" style="font-size: 0.72rem;">Código Institucional:</span>
                                                <strong class="text-dark">{{ profileForm.student_code || 'Personal Institucional' }}</strong>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- TAB 2: PERFIL ACADÉMICO, ORCID Y BIOGRAFÍA -->
                            <div v-show="profileTab === 'academico'">
                                <div class="row g-3">
                                    <div class="col-md-7">
                                        <label class="form-label small fw-bold text-dark mb-1">
                                            Especialidad / Línea de Investigación
                                        </label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-light text-muted"><i class="bi bi-award-fill"></i></span>
                                            <input type="text" class="form-control" v-model="profileForm.specialty" placeholder="Ej: Arquitectura TI, Biofarmacia, Agroindustria">
                                        </div>
                                    </div>

                                    <div class="col-md-5">
                                        <label class="form-label small fw-bold text-dark mb-1">
                                            Identificador ORCID iD
                                        </label>
                                        <div class="input-group input-group-sm">
                                            <span class="input-group-text bg-success bg-opacity-10 text-success fw-bold" style="font-size: 0.75rem;">iD</span>
                                            <input type="text" class="form-control" v-model="profileForm.orcid" placeholder="0000-0002-1825-0097">
                                        </div>
                                        <div v-if="profileForm.orcid" class="mt-1">
                                            <a :href="'https://orcid.org/' + profileForm.orcid.replace('https://orcid.org/', '')" target="_blank" class="small text-success text-decoration-none" style="font-size: 0.72rem;">
                                                <i class="bi bi-box-arrow-up-right me-1"></i> Ver perfil ORCID internacional
                                            </a>
                                        </div>
                                    </div>

                                    <div class="col-12">
                                        <label class="form-label small fw-bold text-dark mb-1">
                                            Biografía / Reseña Académica
                                        </label>
                                        <textarea class="form-control form-control-sm" rows="4" v-model="profileForm.biography" placeholder="Breve reseña sobre tus intereses académicos, líneas de investigación, proyectos destacados y experiencia profesional..."></textarea>
                                        <small class="text-muted" style="font-size: 0.72rem;">Esta reseña se exhibe en tus expedientes y en los registros de autor del repositorio.</small>
                                    </div>
                                </div>
                            </div>

                            <!-- TAB 3: CONTRASEÑA & SEGURIDAD -->
                            <div v-show="profileTab === 'seguridad'">
                                <div class="p-3 bg-light rounded-3 mb-3 small">
                                    <i class="bi bi-shield-check text-success me-1"></i>
                                    Tu cuenta está protegida con cifrado criptográfico institucional <strong>Argon2id</strong>. Para actualizar tu clave, completa los siguientes campos:
                                </div>
                                <div class="row g-3">
                                    <div class="col-md-12">
                                        <label class="form-label small fw-bold text-dark mb-1">Contraseña Actual <span class="text-danger">*</span></label>
                                        <input type="password" class="form-control form-control-sm" v-model="passwordForm.current_password" placeholder="Tu contraseña actual">
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label small fw-bold text-dark mb-1">Nueva Contraseña <span class="text-danger">*</span></label>
                                        <input type="password" class="form-control form-control-sm" v-model="passwordForm.new_password" placeholder="Mínimo 8 caracteres">
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label small fw-bold text-dark mb-1">Confirmar Nueva Contraseña <span class="text-danger">*</span></label>
                                        <input type="password" class="form-control form-control-sm" v-model="passwordForm.confirm_password" placeholder="Repite la nueva contraseña">
                                    </div>
                                    <div class="col-12 text-end pt-2">
                                        <button type="button" class="btn btn-warning btn-sm rounded-pill px-4 fw-bold shadow-sm" :disabled="isSavingPassword" @click="updatePassword()">
                                            <span v-if="isSavingPassword" class="spinner-border spinner-border-sm me-1"></span>
                                            <i v-else class="bi bi-key-fill me-1"></i> Actualizar Contraseña
                                        </button>
                                    </div>
                                </div>
                            </div>

                        </div>

                        <!-- Modal Footer -->
                        <div class="modal-footer py-2 px-4 bg-light d-flex justify-content-between">
                            <button type="button" class="btn btn-secondary btn-sm rounded-pill px-4" @click="closeProfileModal()">
                                Cancelar
                            </button>
                            <button v-if="profileTab !== 'seguridad'" type="button" class="btn btn-iah-primary btn-sm rounded-pill px-4 fw-bold shadow-sm" :disabled="isSavingProfile" @click="saveProfile()">
                                <span v-if="isSavingProfile" class="spinner-border spinner-border-sm me-1"></span>
                                <i v-else class="bi bi-check2-circle me-1"></i> Guardar Cambios de Perfil
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
});

app.use(router);
app.mount('#app');
