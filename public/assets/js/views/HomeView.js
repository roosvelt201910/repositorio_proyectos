import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'HomeView',
    setup() {
        const { ref, computed, inject, onMounted } = Vue;
        const router = VueRouter.useRouter();

        const publicSettings = inject('publicSettings', ref({}));
        const searchQuery = ref('');
        const showVideoModal = ref(false);
        const counters = ref({
            total_projects: 0,
            total_authors: 0,
            total_programs: 0,
            total_documents: 0,
            total_views: 0,
            total_downloads: 0
        });
        const communities = ref([]);
        const recentProjects = ref([]);
        const topKeywords = ref([]);
        const loading = ref(true);

        const formatEmbedUrl = (rawUrl, type = 'youtube') => {
            if (!rawUrl) return '';
            let url = rawUrl.trim();

            // If user pasted an <iframe> snippet, extract the src
            const iframeMatch = url.match(/src=["']([^"']+)["']/i);
            if (iframeMatch && iframeMatch[1]) {
                url = iframeMatch[1];
            }

            if (url.includes('youtube.com') || url.includes('youtu.be')) {
                let videoId = '';
                const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
                const match = url.match(regExp);
                if (match && match[2].length === 11) {
                    videoId = match[2];
                    return `https://www.youtube.com/embed/${videoId}?rel=0&autoplay=0`;
                }
            } else if (url.includes('vimeo.com')) {
                const match = url.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/);
                if (match && match[3]) {
                    return `https://player.vimeo.com/video/${match[3]}?title=0&byline=0&portrait=0`;
                }
            } else if (url.includes('canva.com')) {
                if (!url.includes('?embed') && !url.includes('&embed')) {
                    url += (url.includes('?') ? '&embed' : '?embed');
                }
                return url;
            } else if (url.includes('prezi.com')) {
                if (!url.includes('/embed/')) {
                    url = url.replace('prezi.com/p/', 'prezi.com/p/embed/');
                    url = url.replace('prezi.com/view/', 'prezi.com/p/embed/');
                }
                return url;
            }

            return url;
        };

        const heroStyle = computed(() => {
            const s = publicSettings.value || {};
            if (s.hero_bg_type === 'image' && s.hero_bg_image_url) {
                return {
                    backgroundImage: `url('${s.hero_bg_image_url}')`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    position: 'relative'
                };
            }
            return {};
        });

        const overlayStyle = computed(() => {
            const s = publicSettings.value || {};
            const op = parseFloat(s.hero_overlay_opacity || '0.65');
            return {
                background: `rgba(9, 39, 68, ${op})`
            };
        });

        const embedVideoUrl = computed(() => {
            const s = publicSettings.value || {};
            if (s.hero_video_enabled !== '1' || !s.hero_video_url) return '';
            return formatEmbedUrl(s.hero_video_url, s.hero_video_type);
        });

        const isSplitHero = computed(() => {
            const s = publicSettings.value || {};
            return s.hero_layout === 'split' && s.hero_video_enabled === '1' && !!embedVideoUrl.value;
        });

        const fetchHomeData = async () => {
            loading.value = true;
            try {
                // Fetch public statistics
                const statsRes = await apiClient.get('/dashboard/public');
                if (statsRes.data?.data?.counters) {
                    counters.value = statsRes.data.data.counters;
                    topKeywords.value = statsRes.data.data.top_keywords || [];
                }

                // Fetch communities tree
                const commRes = await apiClient.get('/communities');
                if (commRes.data?.data) {
                    communities.value = commRes.data.data;
                }

                // Fetch recent published projects
                const projRes = await apiClient.get('/projects?per_page=6&sort=recent');
                if (projRes.data?.data) {
                    recentProjects.value = projRes.data.data;
                }
            } catch (err) {
                console.error("Error al cargar datos del portal de inicio:", err);
            } finally {
                loading.value = false;
            }
        };

        const executeSearch = (kw = null) => {
            const query = kw || searchQuery.value;
            router.push({ path: '/buscar', query: { q: query } });
        };

        const failedLogos = ref(new Set());
        const onLogoError = (commId) => {
            failedLogos.value.add(commId);
        };
        const hasLogoError = (commId) => {
            return failedLogos.value.has(commId);
        };

        const getProgramIcon = (code) => {
            switch (code) {
                case 'APSTI': return 'bi-laptop';
                case 'FAR': return 'bi-capsule';
                case 'AGRO': return 'bi-tree';
                case 'ADM': return 'bi-briefcase';
                default: return 'bi-journal-bookmark';
            }
        };

        onMounted(() => {
            fetchHomeData();
        });

        return {
            publicSettings,
            searchQuery,
            counters,
            communities,
            recentProjects,
            topKeywords,
            loading,
            heroStyle,
            overlayStyle,
            embedVideoUrl,
            isSplitHero,
            showVideoModal,
            executeSearch,
            getProgramIcon,
            onLogoError,
            hasLogoError,
            API_BASE
        };
    },
    template: `
        <div class="home-view">
            <!-- HERO SEARCH SECTION (CUSTOMIZABLE VIA SUPERADMIN) -->
            <section class="hero-search-wrapper" :style="heroStyle">
                <!-- Contrast Overlay Layer for background images -->
                <div v-if="publicSettings.hero_bg_type === 'image' && publicSettings.hero_bg_image_url" class="hero-overlay-layer" :style="overlayStyle"></div>

                <div class="container position-relative" style="z-index: 2;">
                    <!-- SPLIT HERO LAYOUT (SEARCH ON LEFT + INTERACTIVE VIDEO/PRESENTATION ON RIGHT) -->
                    <div v-if="isSplitHero" class="row align-items-center g-4 g-lg-5 mb-4">
                        <!-- Left Column: Search & Messaging -->
                        <div class="col-lg-7 text-lg-start text-center">
                            <div class="d-inline-flex align-items-center gap-2 bg-white bg-opacity-10 px-3 py-1 rounded-pill mb-3 border border-white border-opacity-25 shadow-xs">
                                <i class="bi bi-patch-check-fill text-warning"></i>
                                <span class="small fw-semibold text-white">
                                    {{ publicSettings.hero_badge_text || 'Plataforma Académica Oficial — IES Alto Huallaga (Tocache)' }}
                                </span>
                            </div>

                            <h1 class="display-6 fw-bold mb-3 text-white lh-sm">
                                {{ publicSettings.hero_title || 'Repositorio Institucional de Proyectos de Innovación y Aplicación Tecnológica' }}
                            </h1>
                            <p class="lead text-white text-opacity-90 mb-4" style="font-size: 1.05rem; line-height: 1.6;">
                                {{ publicSettings.hero_subtitle || 'Preservación, difusión y consulta abierta de la producción científica, tecnológica y proyectos aplicados desarrollados por estudiantes y docentes de educación superior.' }}
                            </p>

                            <!-- Large Search Box -->
                            <form @submit.prevent="executeSearch()" class="d-flex shadow-lg rounded-pill p-2 bg-white mb-3">
                                <span class="input-group-text bg-transparent border-0 ps-3">
                                    <i class="bi bi-search text-muted fs-5"></i>
                                </span>
                                <input
                                    type="text"
                                    v-model="searchQuery"
                                    class="form-control border-0 shadow-none px-2 fs-6"
                                    placeholder="Buscar por título, autor, palabras clave, tecnologías..."
                                    aria-label="Buscar proyectos"
                                >
                                <button type="submit" class="btn btn-iah-primary rounded-pill px-4 py-2 fs-6">
                                    Buscar
                                </button>
                                <router-link to="/buscar" class="btn btn-outline-secondary rounded-pill px-3 ms-2 d-none d-sm-inline-flex align-items-center">
                                    <i class="bi bi-sliders me-1"></i> Avanzada
                                </router-link>
                            </form>

                            <!-- Popular Keywords -->
                            <div class="d-flex flex-wrap justify-content-lg-start justify-content-center align-items-center gap-2">
                                <span class="small text-white text-opacity-75 me-1"><i class="bi bi-tags me-1"></i> Temas destacados:</span>
                                <button
                                    v-for="kw in topKeywords.slice(0, 5)"
                                    :key="kw.keyword"
                                    @click="executeSearch(kw.keyword)"
                                    class="btn btn-sm btn-outline-light rounded-pill px-3 py-1 text-white border-opacity-50"
                                >
                                    {{ kw.keyword }}
                                </button>
                            </div>
                        </div>

                        <!-- Right Column: Interactive Video / Presentation Player -->
                        <div class="col-lg-5">
                            <div class="hero-embed-wrapper text-start">
                                <div class="d-flex justify-content-between align-items-center mb-2 px-2 pt-1 text-white small">
                                    <div class="d-flex align-items-center gap-2">
                                        <span class="badge bg-danger text-uppercase" style="font-size: 0.65rem;">
                                            {{ publicSettings.hero_video_type || 'Multimedia' }}
                                        </span>
                                        <strong class="text-truncate" style="max-width: 210px;">
                                            {{ publicSettings.hero_video_title || 'Presentación Institucional' }}
                                        </strong>
                                    </div>
                                    <button @click="showVideoModal = true" class="btn btn-link btn-sm text-white p-0 text-decoration-none" title="Ver en pantalla completa">
                                        <i class="bi bi-arrows-fullscreen"></i>
                                    </button>
                                </div>
                                <iframe
                                    :src="embedVideoUrl"
                                    class="hero-embed-iframe"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowfullscreen
                                ></iframe>
                            </div>
                        </div>
                    </div>

                    <!-- CENTERED CLASSIC / MODAL HERO LAYOUT -->
                    <div v-else class="text-center">
                        <div class="d-inline-flex align-items-center gap-2 bg-white bg-opacity-10 px-3 py-1 rounded-pill mb-3 border border-white border-opacity-25 shadow-xs">
                            <i class="bi bi-patch-check-fill text-warning"></i>
                            <span class="small fw-semibold text-white">
                                {{ publicSettings.hero_badge_text || 'Plataforma Académica Oficial — IES Alto Huallaga (Tocache)' }}
                            </span>
                        </div>

                        <h1 class="display-5 fw-bold mb-3 text-white">
                            {{ publicSettings.hero_title || 'Repositorio Institucional de Proyectos de Innovación y Aplicación Tecnológica' }}
                        </h1>
                        <p class="lead text-white text-opacity-90 max-w-700 mx-auto mb-4" style="max-width: 800px;">
                            {{ publicSettings.hero_subtitle || 'Preservación, difusión y consulta abierta de la producción científica, tecnológica y proyectos aplicados desarrollados por estudiantes y docentes de educación superior.' }}
                        </p>

                        <!-- Optional Modal Play Button if video enabled in modal mode -->
                        <div v-if="publicSettings.hero_video_enabled === '1' && embedVideoUrl" class="mb-4">
                            <button @click="showVideoModal = true" class="hero-play-btn">
                                <i class="bi bi-play-circle-fill text-warning fs-5"></i>
                                <span>{{ publicSettings.hero_video_title || 'Ver Presentación Institucional' }}</span>
                            </button>
                        </div>

                        <!-- Large Search Box -->
                        <div class="row justify-content-center mb-4">
                            <div class="col-lg-8 col-md-10">
                                <form @submit.prevent="executeSearch()" class="d-flex shadow-lg rounded-pill p-2 bg-white">
                                    <span class="input-group-text bg-transparent border-0 ps-3">
                                        <i class="bi bi-search text-muted fs-5"></i>
                                    </span>
                                    <input
                                        type="text"
                                        v-model="searchQuery"
                                        class="form-control border-0 shadow-none px-2 fs-6"
                                        placeholder="Buscar por título, autor, palabras clave, tecnologías, resumen..."
                                        aria-label="Buscar proyectos"
                                    >
                                    <button type="submit" class="btn btn-iah-primary rounded-pill px-4 py-2 fs-6">
                                        Buscar
                                    </button>
                                    <router-link to="/buscar" class="btn btn-outline-secondary rounded-pill px-3 ms-2 d-none d-sm-inline-flex align-items-center">
                                        <i class="bi bi-sliders me-1"></i> Avanzada
                                    </router-link>
                                </form>
                            </div>
                        </div>

                        <!-- Popular Keywords -->
                        <div class="d-flex flex-wrap justify-content-center align-items-center gap-2 mt-3">
                            <span class="small text-white text-opacity-75 me-1"><i class="bi bi-tags me-1"></i> Temas destacados:</span>
                            <button
                                v-for="kw in topKeywords.slice(0, 5)"
                                :key="kw.keyword"
                                @click="executeSearch(kw.keyword)"
                                class="btn btn-sm btn-outline-light rounded-pill px-3 py-1 text-white border-opacity-50"
                            >
                                {{ kw.keyword }}
                            </button>
                        </div>
                    </div>

                    <!-- METRICS COUNTERS -->
                    <div class="row g-3 mt-4 pt-3 text-center">
                        <div class="col-6 col-md-2">
                            <div class="stat-counter-box">
                                <h2 class="display-6 fw-bold mb-0 text-white">{{ counters.total_projects }}</h2>
                                <p class="small text-white text-opacity-75 mb-0">Proyectos Publicados</p>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="stat-counter-box">
                                <h2 class="display-6 fw-bold mb-0 text-white">{{ counters.total_authors }}</h2>
                                <p class="small text-white text-opacity-75 mb-0">Autores e Investigadores</p>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="stat-counter-box">
                                <h2 class="display-6 fw-bold mb-0 text-white">{{ counters.total_programs }}</h2>
                                <p class="small text-white text-opacity-75 mb-0">Programas de Estudio</p>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="stat-counter-box">
                                <h2 class="display-6 fw-bold mb-0 text-white">{{ counters.total_documents }}</h2>
                                <p class="small text-white text-opacity-75 mb-0">Documentos Preservados</p>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="stat-counter-box">
                                <h2 class="display-6 fw-bold mb-0 text-white">{{ counters.total_views }}</h2>
                                <p class="small text-white text-opacity-75 mb-0">Visualizaciones</p>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="stat-counter-box">
                                <h2 class="display-6 fw-bold mb-0 text-white">{{ counters.total_downloads }}</h2>
                                <p class="small text-white text-opacity-75 mb-0">Descargas de Archivos</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- FULLSCREEN VIDEO / PRESENTATION MODAL -->
            <div v-if="showVideoModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.85); z-index: 9999;">
                <div class="modal-dialog modal-xl modal-dialog-centered" style="max-width: 90vw;">
                    <div class="modal-content bg-dark border-0 rounded-4 overflow-hidden shadow-lg">
                        <div class="modal-header border-bottom border-secondary border-opacity-25 py-2 px-3 text-white">
                            <h6 class="modal-title fw-bold">
                                <i class="bi bi-play-btn-fill text-danger me-2"></i>
                                {{ publicSettings.hero_video_title || 'Presentación Institucional del Repositorio' }}
                            </h6>
                            <button type="button" class="btn-close btn-close-white" @click="showVideoModal = false"></button>
                        </div>
                        <div class="modal-body p-0" style="height: 75vh;">
                            <iframe
                                :src="embedVideoUrl"
                                class="w-100 h-100 border-0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                allowfullscreen
                            ></iframe>
                        </div>
                    </div>
                </div>
            </div>

            <!-- COMUNIDADES ACADÉMICAS -->
            <section class="py-5">
                <div class="container">
                    <div class="d-flex justify-content-between align-items-center mb-4">
                        <div>
                            <h2 class="h4 fw-bold mb-1 text-iah-primary">Comunidades y Colecciones</h2>
                            <p class="text-muted small mb-0">Explora la producción tecnológica organizada por programas de estudio del IES Alto Huallaga</p>
                        </div>
                        <router-link to="/buscar" class="btn btn-outline-primary btn-sm rounded-pill px-3">
                            Ver todo el repositorio <i class="bi bi-arrow-right ms-1"></i>
                        </router-link>
                    </div>

                    <div class="row g-4">
                        <div v-for="comm in communities" :key="comm.id" class="col-md-6 col-lg-3">
                            <div class="card card-academic h-100 p-4 d-flex flex-column justify-content-between">
                                <div>
                                    <div class="d-flex align-items-center mb-3">
                                        <div class="community-logo-container rounded-3 bg-white border shadow-xs d-flex align-items-center justify-content-center me-3 flex-shrink-0"
                                             style="width: 58px; height: 58px; padding: 6px; overflow: hidden; background: #ffffff;">
                                            <img
                                                v-if="(comm.logo_url || comm.logo_image || comm.program_logo_url) && !hasLogoError(comm.id)"
                                                :src="comm.logo_url || comm.logo_image || comm.program_logo_url"
                                                :alt="'Logo ' + (comm.program_name || comm.name)"
                                                class="img-fluid"
                                                style="max-height: 100%; max-width: 100%; object-fit: contain;"
                                                @error="onLogoError(comm.id)"
                                            >
                                            <div v-else class="rounded-2 bg-light text-iah-primary w-100 h-100 d-flex align-items-center justify-content-center fs-4">
                                                <i :class="['bi', getProgramIcon(comm.program_code || comm.code)]"></i>
                                            </div>
                                        </div>
                                        <div class="overflow-hidden">
                                            <h3 class="h6 fw-bold mb-1 text-dark text-truncate" :title="comm.name">{{ comm.name }}</h3>
                                            <span class="badge bg-light text-secondary border small fw-semibold font-monospace">
                                                {{ comm.program_code || comm.code || 'PROG' }}
                                            </span>
                                        </div>
                                    </div>
                                    <p class="text-muted small mb-3 line-clamp-3">
                                        {{ comm.description }}
                                    </p>
                                </div>
                                <div>
                                    <hr class="my-2 opacity-10">
                                    <div class="d-flex justify-content-between align-items-center">
                                        <span class="small text-muted fw-semibold">
                                            <i class="bi bi-folder me-1"></i> {{ comm.collections ? comm.collections.length : 0 }} colecciones
                                        </span>
                                        <router-link :to="'/comunidad/' + comm.slug" class="btn btn-link btn-sm p-0 text-iah-primary fw-bold text-decoration-none">
                                            Explorar <i class="bi bi-chevron-right"></i>
                                        </router-link>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- PROYECTOS RECIENTEMENTE PUBLICADOS -->
            <section class="py-5 bg-light border-top border-bottom">
                <div class="container">
                    <div class="d-flex justify-content-between align-items-center mb-4">
                        <div>
                            <h2 class="h4 fw-bold mb-1 text-iah-primary">Últimas Publicaciones</h2>
                            <p class="text-muted small mb-0">Proyectos de innovación aprobados y catalogados con acceso abierto</p>
                        </div>
                        <router-link to="/buscar" class="btn btn-outline-primary btn-sm rounded-pill px-3">
                            Explorar catálogo completo <i class="bi bi-arrow-right ms-1"></i>
                        </router-link>
                    </div>

                    <div class="row g-4">
                        <div v-for="proj in recentProjects" :key="proj.id" class="col-md-6 col-lg-4">
                            <div class="card card-academic h-100 p-4 d-flex flex-column justify-content-between">
                                <div>
                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                        <div class="d-flex align-items-center gap-1">
                                            <span class="badge bg-iah-primary bg-opacity-10 text-iah-primary fw-semibold small">
                                                <i class="bi bi-mortarboard me-1"></i> {{ proj.program_code }}
                                            </span>
                                            <span v-if="proj.access_level === 'restricted'" class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 small" title="Acceso Cerrado / Restringido">
                                                <i class="bi bi-lock-fill me-1"></i> Cerrado
                                            </span>
                                            <span v-else-if="proj.access_level === 'embargoed'" class="badge bg-warning bg-opacity-10 text-dark border border-warning border-opacity-50 small" title="Acceso Embargado">
                                                <i class="bi bi-lock-fill me-1"></i> Embargado
                                            </span>
                                            <span v-else class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 small" title="Acceso Abierto">
                                                <i class="bi bi-unlock-fill me-1"></i> Abierto
                                            </span>
                                        </div>
                                        <span class="badge bg-success bg-opacity-10 text-success small font-monospace">
                                            {{ proj.execution_year }}
                                        </span>
                                    </div>
                                    <h3 class="h6 fw-bold mb-2">
                                        <router-link :to="'/proyecto/' + proj.id" class="text-dark text-decoration-none hover-primary">
                                            {{ proj.title }}
                                        </router-link>
                                    </h3>
                                    <p class="text-muted small mb-3 line-clamp-3">
                                        {{ proj.abstract }}
                                    </p>
                                </div>
                                <div>
                                    <div class="small text-muted mb-3">
                                        <i class="bi bi-person me-1"></i>
                                        <span v-if="proj.authors && proj.authors.length > 0">
                                            {{ proj.authors.map(a => a.full_name).join(', ') }}
                                        </span>
                                        <span v-else>Autor institucional</span>
                                    </div>
                                    <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                                        <span class="small text-muted">
                                            <i class="bi bi-eye me-1"></i> {{ proj.views_count }} &nbsp;
                                            <i class="bi bi-download me-1"></i> {{ proj.downloads_count }}
                                        </span>
                                        <router-link :to="'/proyecto/' + proj.id" class="btn btn-outline-primary btn-sm rounded-pill px-3">
                                            Ver Ficha
                                        </router-link>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    `
};
