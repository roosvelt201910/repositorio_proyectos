import apiClient, { API_BASE } from '../api.js';

const CardIcon = {
    props: { name: { type: String, required: true } },
    template: `
        <svg width="1.15em" height="1.15em" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
             class="flex-shrink-0" aria-hidden="true" focusable="false">
            <use :href="'#iah-card-' + name" />
        </svg>
    `
};

const TopicSlider = {
    components: { CardIcon },
    props: { topics: { type: Array, required: true } },
    setup() {
        const { ref, onMounted, onBeforeUnmount } = Vue;
        const track = ref(null);
        const hasOverflow = ref(false);
        const range = ref('');
        let observer;
        let timer;
        let target = null;

        const measure = () => {
            target = null;
            const list = track.value;
            const left = Math.max(0, Math.min(list.scrollLeft, list.scrollWidth - list.clientWidth));
            const right = left + list.clientWidth;
            hasOverflow.value = list.scrollWidth > list.clientWidth + 1;
            const items = Array.from(list.children);
            const first = items.findIndex(item => item.offsetLeft >= left - 1);
            const end = items.findIndex(item => item.offsetLeft + item.offsetWidth > right + 1);
            const last = end < 0 ? items.length : end;
            range.value = `${first + 1}${last > first + 1 ? '–' + last : ''} de ${items.length}`;
        };

        const onScroll = () => {
            if ('onscrollend' in track.value) return;
            clearTimeout(timer);
            timer = setTimeout(measure, 120);
        };

        const move = (direction) => {
            const list = track.value;
            const max = list.scrollWidth - list.clientWidth;
            const left = target ?? list.scrollLeft;
            // Mover por grupos de temas completos, sin asumir un ancho fijo.
            const items = Array.from(list.children);
            if (direction > 0) {
                const next = items.find(item => item.offsetLeft + item.offsetWidth > left + list.clientWidth + 1);
                target = next ? Math.min(next.offsetLeft, max) : 0;
            } else {
                const previous = items.filter(item => item.offsetLeft < left - 1).pop();
                const edge = previous && previous.offsetLeft + previous.offsetWidth;
                target = previous ? items.find(item => item.offsetLeft >= edge - list.clientWidth - 1).offsetLeft : max;
            }
            list.scrollTo({ left: target });
        };

        onMounted(() => {
            observer = new ResizeObserver(measure);
            observer.observe(track.value);
            for (const item of track.value.children) observer.observe(item);
            measure();
        });
        onBeforeUnmount(() => {
            observer.disconnect();
            clearTimeout(timer);
        });

        return { track, hasOverflow, range, move, measure, onScroll };
    },
    template: `
        <section class="topic-slider" aria-label="Temas destacados" aria-roledescription="carrusel">
            <div class="topic-toolbar">
                <span class="d-inline-flex align-items-center gap-2 fw-semibold">
                    <card-icon name="tag" /> Temas destacados
                </span>
                <div v-if="hasOverflow" class="d-flex align-items-center gap-2">
                    <span class="topic-range" role="status">{{ range }}</span>
                    <button type="button" aria-label="Temas anteriores" @click="move(-1)">
                        <card-icon name="chevron" class="topic-back" />
                    </button>
                    <button type="button" aria-label="Temas siguientes" @click="move(1)">
                        <card-icon name="chevron" />
                    </button>
                </div>
            </div>
            <ul ref="track" class="topic-track" @scroll.passive="onScroll" @scrollend="measure">
                <li v-for="topic in topics" :key="topic.keyword">
                    <router-link :to="{ path: '/buscar', query: { q: topic.keyword } }">
                        {{ topic.keyword }}
                    </router-link>
                </li>
            </ul>
        </section>
    `
};

export default {
    name: 'HomeView',
    components: { CardIcon, TopicSlider },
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
                const projRes = await apiClient.get('/projects?per_page=6&sort=recent&view=public');
                if (projRes.data?.data) {
                    recentProjects.value = projRes.data.data;
                }
            } catch (err) {
                console.error("Error al cargar datos del portal de inicio:", err);
            } finally {
                loading.value = false;
            }
        };

        const executeSearch = () => {
            router.push({ path: '/buscar', query: { q: searchQuery.value } });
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
                case 'APSTI': return 'laptop';
                case 'FAR': return 'capsule';
                case 'AGRO': return 'sprout';
                case 'ADM': return 'briefcase';
                default: return 'book';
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
            <svg width="0" height="0" class="position-absolute" aria-hidden="true" focusable="false">
                <symbol id="iah-card-laptop" viewBox="0 0 24 24">
                    <rect x="4" y="4" width="16" height="12" rx="2"/>
                    <path d="M4 16l-2 3q0 1 2 1h16q2 0 2-1l-2-3M10 8l-2 2 2 2m4-4 2 2-2 2"/>
                </symbol>
                <symbol id="iah-card-capsule" viewBox="0 0 24 24">
                    <path d="M4.5 11.5l7-7a5.66 5.66 0 0 1 8 8l-7 7a5.66 5.66 0 0 1-8-8ZM8 8l8 8"/>
                </symbol>
                <symbol id="iah-card-sprout" viewBox="0 0 24 24">
                    <path d="M12 21v-6C12 9 8 7 2 7q0 9 10 9m0-3C12 6 15 3 22 3q0 10-10 10M6 21h12"/>
                </symbol>
                <symbol id="iah-card-briefcase" viewBox="0 0 24 24">
                    <rect x="2" y="7" width="20" height="14" rx="2"/>
                    <path d="M8 7V5q0-2 2-2h4q2 0 2 2v2M2 12q10 4 20 0m-10 1v3"/>
                </symbol>
                <symbol id="iah-card-book" viewBox="0 0 24 24">
                    <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>
                </symbol>
                <symbol id="iah-card-calendar" viewBox="0 0 24 24">
                    <rect x="3" y="5" width="18" height="16" rx="2"/>
                    <path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1"/>
                </symbol>
                <symbol id="iah-card-unlock" viewBox="0 0 24 24">
                    <rect x="4" y="10" width="16" height="11" rx="2"/>
                    <path d="M7 10V7a5 5 0 0 1 10 0m-5 7v3"/>
                </symbol>
                <symbol id="iah-card-lock" viewBox="0 0 24 24">
                    <rect x="4" y="10" width="16" height="11" rx="2"/>
                    <path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v3"/>
                </symbol>
                <symbol id="iah-card-clock" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>
                </symbol>
                <symbol id="iah-card-authors" viewBox="0 0 24 24">
                    <circle cx="9" cy="7.5" r="3.5"/>
                    <path d="M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M16 4a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5v1"/>
                </symbol>
                <symbol id="iah-card-eye" viewBox="0 0 24 24">
                    <path d="M2 12Q6 5 12 5t10 7q-4 7-10 7T2 12Z"/><circle cx="12" cy="12" r="3"/>
                </symbol>
                <symbol id="iah-card-download" viewBox="0 0 24 24">
                    <path d="M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>
                </symbol>
                <symbol id="iah-card-arrow" viewBox="0 0 24 24">
                    <path d="M4 12h16m-7-7 7 7-7 7"/>
                </symbol>
                <symbol id="iah-card-folder" viewBox="0 0 24 24">
                    <path d="M2 18V6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM2 11h20"/>
                </symbol>
                <symbol id="iah-card-tag" viewBox="0 0 24 24">
                    <path d="M3 5a2 2 0 0 1 2-2h7l9 9a2 2 0 0 1 0 3l-6 6a2 2 0 0 1-3 0l-9-9Z"/>
                    <circle cx="8" cy="8" r="1.5"/>
                </symbol>
                <symbol id="iah-card-chevron" viewBox="0 0 24 24">
                    <path d="m9 5 7 7-7 7"/>
                </symbol>
            </svg>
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

                            <topic-slider v-if="topKeywords.length" :topics="topKeywords" />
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
                                <topic-slider v-if="topKeywords.length" :topics="topKeywords" class="mt-3" />
                            </div>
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
                            Ver todo el repositorio <card-icon name="arrow" class="ms-1" />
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
                                                <card-icon :name="getProgramIcon(comm.program_code || comm.code)" />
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
                                            <card-icon name="folder" class="me-1" /> {{ comm.collections ? comm.collections.length : 0 }} colecciones
                                        </span>
                                        <router-link :to="'/comunidad/' + comm.slug" class="btn btn-link btn-sm p-0 text-iah-primary fw-bold text-decoration-none">
                                            Explorar <card-icon name="arrow" />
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
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                        <div>
                            <h2 class="h4 fw-bold mb-1 text-iah-primary">Últimas publicaciones</h2>
                            <p class="text-muted small mb-0">Proyectos de innovación publicados recientemente por el instituto.</p>
                        </div>
                        <router-link to="/buscar" class="btn btn-outline-primary btn-sm rounded-pill px-3 py-2">
                            Explorar catálogo completo <card-icon name="arrow" class="ms-1" />
                        </router-link>
                    </div>

                    <div class="publication-grid">
                        <article v-for="proj in recentProjects" :key="proj.id" class="publication-card">
                            <header>
                                <div class="publication-meta">
                                    <span class="publication-program" :data-program="proj.program_code" :title="proj.program_name">
                                        <card-icon :name="getProgramIcon(proj.program_code)" />
                                        {{ proj.program_code || proj.program_name || 'Institucional' }}
                                    </span>
                                    <span v-if="proj.execution_year">
                                        <card-icon name="calendar" /> {{ proj.execution_year }}
                                    </span>
                                    <span v-if="proj.access_level === 'public'" class="publication-access text-success-emphasis bg-success-subtle">
                                        <card-icon name="unlock" /> Abierto
                                    </span>
                                    <span v-else-if="proj.access_level === 'embargoed'" class="publication-access text-warning-emphasis bg-warning-subtle">
                                        <card-icon name="clock" /> Embargado
                                    </span>
                                    <span v-else class="publication-access text-danger-emphasis bg-danger-subtle">
                                        <card-icon name="lock" /> Restringido
                                    </span>
                                </div>
                                <h3>
                                    <router-link :to="'/proyecto/' + proj.id" class="stretched-link">
                                        {{ proj.title }}
                                    </router-link>
                                </h3>
                            </header>
                            <p class="publication-summary">{{ proj.abstract }}</p>
                            <p class="publication-authors">
                                <card-icon name="authors" />
                                <span><span class="visually-hidden">Autoría: </span>{{ (proj.authors || []).map(a => a.full_name).join(', ') || 'Autor institucional' }}</span>
                            </p>
                            <footer>
                                <span><card-icon name="eye" /> {{ proj.views_count ?? 0 }} <span class="visually-hidden">vistas</span></span>
                                <span><card-icon name="download" /> {{ proj.downloads_count ?? 0 }} <span class="visually-hidden">descargas</span></span>
                                <span class="publication-action" aria-hidden="true">Ver ficha <card-icon name="arrow" /></span>
                            </footer>
                        </article>
                    </div>
                </div>
            </section>
        </div>
    `
};
