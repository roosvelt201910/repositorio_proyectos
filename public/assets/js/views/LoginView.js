import apiClient from '../api.js';

export default {
    name: 'LoginView',
    setup() {
        const { ref, inject } = Vue;
        const router = VueRouter.useRouter();
        const route = VueRouter.useRoute();
        const publicSettings = inject('publicSettings', ref({}));

        const username = ref('');
        const password = ref('');
        const isSubmitting = ref(false);
        const errorMessage = ref('');

        const performLogin = async () => {
            isSubmitting.value = true;
            errorMessage.value = '';

            try {
                const res = await apiClient.post('/auth/login', {
                    username: username.value,
                    password: password.value
                });

                const data = res.data?.data;
                if (data?.token && data?.user) {
                    localStorage.setItem('iah_token', data.token);
                    localStorage.setItem('iah_user', JSON.stringify(data.user));

                    Swal.fire({
                        toast: true,
                        position: 'top-end',
                        icon: 'success',
                        title: `¡Bienvenido, ${data.user.first_name}!`,
                        showConfirmButton: false,
                        timer: 2000
                    });

                    // Redirect to intended route if present, otherwise default by role
                    const redirectUrl = route.query?.redirect;
                    const roles = data.user.roles || [];
                    if (redirectUrl && redirectUrl.startsWith('/')) {
                        router.push(redirectUrl);
                    } else if (roles.includes('super_admin') || roles.includes('admin') || roles.includes('coordinator')) {
                        router.push('/admin/dashboard');
                    } else if (roles.includes('evaluator')) {
                        router.push('/evaluador/dashboard');
                    } else if (roles.includes('student')) {
                        router.push('/estudiante/dashboard');
                    } else {
                        router.push('/');
                    }

                    // Reload header state
                    window.dispatchEvent(new Event('auth-changed'));
                }
            } catch (err) {
                errorMessage.value = err.response?.data?.message || 'Error al iniciar sesión.';
            } finally {
                isSubmitting.value = false;
            }
        };

        const loadQuickUser = (userType) => {
            switch (userType) {
                case 'super_admin':
                    username.value = 'admin@iesaltohuallaga.edu.pe';
                    password.value = 'Admin2026!';
                    break;
                case 'admin':
                    username.value = 'repo.admin@iesaltohuallaga.edu.pe';
                    password.value = 'RepoAdmin2026!';
                    break;
                case 'coordinator':
                    username.value = 'coordinador.apsti@iesaltohuallaga.edu.pe';
                    password.value = 'Coord2026!';
                    break;
                case 'advisor':
                    username.value = 'asesor.sistemas@iesaltohuallaga.edu.pe';
                    password.value = 'Asesor2026!';
                    break;
                case 'evaluator':
                    username.value = 'jurado.docente@iesaltohuallaga.edu.pe';
                    password.value = 'Jurado2026!';
                    break;
                case 'student':
                    username.value = 'estudiante1@iesaltohuallaga.edu.pe';
                    password.value = 'Estudiante2026!';
                    break;
            }
        };

        return {
            username,
            password,
            isSubmitting,
            errorMessage,
            performLogin,
            loadQuickUser,
            publicSettings
        };
    },
    template: `
        <div class="login-view py-5">
            <div class="container" style="max-width: 480px;">
                <div class="card p-4 p-md-5 border-0 shadow-lg rounded-4 bg-white">
                    <div class="text-center mb-4">
                        <div v-if="publicSettings.logo_url" class="mb-3 text-center">
                            <img
                                :src="publicSettings.logo_url"
                                alt="Logo Institucional"
                                style="max-height: 70px; max-width: 250px; object-fit: contain;"
                            >
                        </div>
                        <div v-else class="p-3 bg-light rounded-circle d-inline-flex mb-3 border">
                            <i class="bi bi-shield-lock-fill text-iah-primary fs-2"></i>
                        </div>
                        <h3 class="fw-bold text-iah-primary">Acceso Institucional</h3>
                        <p class="text-muted small">Repositorio de Proyectos — {{ publicSettings.institution_short_name || 'IES Alto Huallaga' }}</p>
                    </div>

                    <div v-if="errorMessage" class="alert alert-danger small py-2 mb-3">
                        <i class="bi bi-exclamation-circle me-1"></i> {{ errorMessage }}
                    </div>

                    <form @submit.prevent="performLogin()">
                        <div class="mb-3">
                            <label class="form-label small fw-semibold">Usuario o Correo Institucional</label>
                            <input
                                type="text"
                                v-model="username"
                                class="form-control"
                                placeholder="usuario@iesaltohuallaga.edu.pe"
                                required
                            >
                        </div>

                        <div class="mb-4">
                            <label class="form-label small fw-semibold">Contraseña</label>
                            <input
                                type="password"
                                v-model="password"
                                class="form-control"
                                placeholder="••••••••"
                                required
                            >
                        </div>

                        <button type="submit" :disabled="isSubmitting" class="btn btn-iah-primary w-100 py-2 rounded-pill fw-bold shadow-sm mb-3">
                            <span v-if="isSubmitting" class="spinner-border spinner-border-sm me-1"></span>
                            Ingresar a la Plataforma
                        </button>
                    </form>

                    <!-- QUICK ROLES SWITCHER (FOR FAST REVIEW & PAIR PROGRAMMING) -->
                    <div class="pt-3 border-top mt-2 text-center">
                        <span class="small text-muted fw-bold d-block mb-2 text-uppercase" style="font-size: 0.7rem;">
                            Perfiles de Demostración Rápida:
                        </span>
                        <div class="d-flex flex-wrap justify-content-center gap-1">
                            <button type="button" @click="loadQuickUser('super_admin')" class="btn btn-sm btn-outline-primary py-0 px-2" style="font-size: 0.72rem;">
                                SuperAdmin
                            </button>
                            <button type="button" @click="loadQuickUser('admin')" class="btn btn-sm btn-outline-primary py-0 px-2" style="font-size: 0.72rem;">
                                Admin Repo
                            </button>
                            <button type="button" @click="loadQuickUser('coordinator')" class="btn btn-sm btn-outline-primary py-0 px-2" style="font-size: 0.72rem;">
                                Coordinador
                            </button>
                            <button type="button" @click="loadQuickUser('evaluator')" class="btn btn-sm btn-outline-primary py-0 px-2" style="font-size: 0.72rem;">
                                Jurado
                            </button>
                            <button type="button" @click="loadQuickUser('advisor')" class="btn btn-sm btn-outline-primary py-0 px-2" style="font-size: 0.72rem;">
                                Asesor
                            </button>
                            <button type="button" @click="loadQuickUser('student')" class="btn btn-sm btn-outline-primary py-0 px-2" style="font-size: 0.72rem;">
                                Estudiante
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
