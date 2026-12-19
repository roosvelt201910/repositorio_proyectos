import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'SearchView',
    setup() {
        const { ref, reactive, onMounted, watch } = Vue;
        const route = VueRouter.useRoute();
        const router = VueRouter.useRouter();

        const viewMode = ref('card'); // 'card' or 'list'
        const loading = ref(false);
        const projects = ref([]);
        const total = ref(0);
        const currentPage = ref(1);
        const lastPage = ref(1);
        const perPage = ref(12);

        // Filter parameters
        const filters = reactive({
            q: route.query.q || '',
            program_id: route.query.program_id || '',
            community_id: route.query.community_id || '',
            collection_id: route.query.collection_id || '',
            project_type_id: route.query.project_type_id || '',
            year_from: route.query.year_from || '',
            year_to: route.query.year_to || '',
            author: route.query.author || '',
            advisor: route.query.advisor || '',
            keyword: route.query.keyword || '',
            sort: route.query.sort || 'recent'
        });

        // Catalog dropdowns
        const programs = ref([]);
        const communities = ref([]);
        const collections = ref([]);
        const projectTypes = ref([]);

        const fetchCatalogs = async () => {
            try {
                const [progRes, commRes, typeRes] = await Promise.all([
                    apiClient.get('/academic-programs'),
                    apiClient.get('/communities'),
                    apiClient.get('/project-types')
                ]);
                programs.value = progRes.data?.data || [];
                communities.value = commRes.data?.data || [];
                projectTypes.value = typeRes.data?.data || [];

                updateCollectionsList();
            } catch (err) {
                console.error("Error al cargar catálogos:", err);
            }
        };

        const updateCollectionsList = () => {
            if (!filters.community_id) {
                // Flatten all collections
                const all = [];
                communities.value.forEach(c => {
                    (c.collections || []).forEach(coll => all.push(coll));
                });
                collections.value = all;
            } else {
                const comm = communities.value.find(c => c.id == filters.community_id);
                collections.value = comm ? (comm.collections || []) : [];
            }
        };

        const executeSearch = async (page = 1) => {
            loading.value = true;
            currentPage.value = page;

            const params = {
                page: page,
                per_page: perPage.value,
                sort: filters.sort,
                view: 'public'
            };

            if (filters.q) params.q = filters.q;
            if (filters.program_id) params.program_id = filters.program_id;
            if (filters.community_id) params.community_id = filters.community_id;
            if (filters.collection_id) params.collection_id = filters.collection_id;
            if (filters.project_type_id) params.project_type_id = filters.project_type_id;
            if (filters.year_from) params.year_from = filters.year_from;
            if (filters.year_to) params.year_to = filters.year_to;
            if (filters.author) params.author = filters.author;
            if (filters.advisor) params.advisor = filters.advisor;
            if (filters.keyword) params.keyword = filters.keyword;

            // Update URL query parameters without reloading
            router.replace({ path: '/buscar', query: params });

            try {
                const res = await apiClient.get('/projects', { params });
                projects.value = res.data?.data || [];
                total.value = res.data?.meta?.total || 0;
                lastPage.value = res.data?.meta?.last_page || 1;
            } catch (err) {
                console.error("Error al buscar proyectos:", err);
            } finally {
                loading.value = false;
                window.scrollTo({ top: 180, behavior: 'smooth' });
            }
        };

        const resetFilters = () => {
            filters.q = '';
            filters.program_id = '';
            filters.community_id = '';
            filters.collection_id = '';
            filters.project_type_id = '';
            filters.year_from = '';
            filters.year_to = '';
            filters.author = '';
            filters.advisor = '';
            filters.keyword = '';
            filters.sort = 'recent';
            executeSearch(1);
        };

        watch(() => filters.community_id, () => {
            updateCollectionsList();
        });

        watch(() => route.query, (newQ) => {
            if (newQ.q !== undefined && newQ.q !== filters.q) {
                filters.q = newQ.q;
                executeSearch(1);
            }
        });

        onMounted(async () => {
            await fetchCatalogs();
            executeSearch(1);
        });

        return {
            viewMode,
            loading,
            projects,
            total,
            currentPage,
            lastPage,
            filters,
            programs,
            communities,
            collections,
            projectTypes,
            executeSearch,
            resetFilters,
            API_BASE
        };
    },
    template: `
        <div class="search-view py-4">
            <div class="container">
                <!-- Search Header Bar -->
                <div class="card p-3 mb-4 shadow-sm border-0 rounded-4">
                    <form @submit.prevent="executeSearch(1)" class="row g-2 align-items-center">
                        <div class="col-md-9">
                            <div class="input-group">
                                <span class="input-group-text bg-light border-end-0">
                                    <i class="bi bi-search text-muted"></i>
                                </span>
                                <input
                                    type="text"
                                    v-model="filters.q"
                                    class="form-control border-start-0 ps-0"
                                    placeholder="Buscar por título, autor, resumen, palabras clave o tecnologías..."
                                >
                            </div>
                        </div>
                        <div class="col-md-3 d-flex gap-2">
                            <button type="submit" class="btn btn-iah-primary flex-grow-1">
                                <i class="bi bi-search me-1"></i> Buscar
                            </button>
                            <button type="button" @click="resetFilters()" class="btn btn-outline-secondary" title="Limpiar filtros">
                                <i class="bi bi-x-circle"></i>
                            </button>
                        </div>
                    </form>
                </div>

                <div class="row">
                    <!-- SIDEBAR: ADVANCED FILTERS -->
                    <div class="col-lg-3 mb-4">
                        <div class="card p-3 border-0 shadow-sm rounded-4 sticky-top" style="top: 80px;">
                            <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                                <h5 class="fw-bold mb-0 text-iah-primary fs-6">
                                    <i class="bi bi-funnel me-1"></i> Filtros de Búsqueda
                                </h5>
                                <button @click="resetFilters()" class="btn btn-link btn-sm text-decoration-none p-0 text-muted small">
                                    Limpiar todo
                                </button>
                            </div>

                            <!-- Programa de Estudios -->
                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Programa de Estudios</label>
                                <select v-model="filters.program_id" @change="executeSearch(1)" class="form-select form-select-sm">
                                    <option value="">Todos los programas</option>
                                    <option v-for="p in programs" :key="p.id" :value="p.id">{{ p.name }} ({{ p.code }})</option>
                                </select>
                            </div>

                            <!-- Comunidad -->
                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Comunidad</label>
                                <select v-model="filters.community_id" @change="executeSearch(1)" class="form-select form-select-sm">
                                    <option value="">Todas las comunidades</option>
                                    <option v-for="c in communities" :key="c.id" :value="c.id">{{ c.name }}</option>
                                </select>
                            </div>

                            <!-- Colección -->
                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Colección</label>
                                <select v-model="filters.collection_id" @change="executeSearch(1)" class="form-select form-select-sm">
                                    <option value="">Todas las colecciones</option>
                                    <option v-for="coll in collections" :key="coll.id" :value="coll.id">{{ coll.name }}</option>
                                </select>
                            </div>

                            <!-- Tipo de Proyecto -->
                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Tipo de Proyecto</label>
                                <select v-model="filters.project_type_id" @change="executeSearch(1)" class="form-select form-select-sm">
                                    <option value="">Todos los tipos</option>
                                    <option v-for="t in projectTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
                                </select>
                            </div>

                            <!-- Rango de Años -->
                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Año de Ejecución</label>
                                <div class="d-flex gap-2">
                                    <input type="number" v-model="filters.year_from" placeholder="Desde" class="form-control form-control-sm">
                                    <input type="number" v-model="filters.year_to" placeholder="Hasta" class="form-control form-control-sm">
                                </div>
                            </div>

                            <!-- Autor / Asesor -->
                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Autor</label>
                                <input type="text" v-model="filters.author" placeholder="Nombre del autor" class="form-control form-control-sm">
                            </div>

                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Asesor</label>
                                <input type="text" v-model="filters.advisor" placeholder="Nombre del asesor" class="form-control form-control-sm">
                            </div>

                            <button @click="executeSearch(1)" class="btn btn-iah-primary btn-sm w-100 mt-2">
                                Aplicar Filtros
                            </button>
                        </div>
                    </div>

                    <!-- RESULTS AREA -->
                    <div class="col-lg-9">
                        <!-- Controls Bar -->
                        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 pb-2 border-bottom">
                            <div>
                                <span class="fw-bold text-dark fs-5">{{ total }}</span>
                                <span class="text-muted ms-1">proyectos encontrados</span>
                            </div>

                            <div class="d-flex align-items-center gap-3 mt-2 mt-sm-0">
                                <!-- Order Select -->
                                <div class="d-flex align-items-center">
                                    <label class="small text-muted me-2 text-nowrap">Ordenar por:</label>
                                    <select v-model="filters.sort" @change="executeSearch(1)" class="form-select form-select-sm w-auto">
                                        <option value="recent">Más recientes</option>
                                        <option value="oldest">Más antiguos</option>
                                        <option value="title_asc">Título A-Z</option>
                                        <option value="most_viewed">Más consultados</option>
                                        <option value="most_downloaded">Más descargados</option>
                                    </select>
                                </div>

                                <!-- View mode switcher -->
                                <div class="btn-group btn-group-sm">
                                    <button
                                        @click="viewMode = 'card'"
                                        :class="['btn', viewMode === 'card' ? 'btn-iah-primary' : 'btn-outline-secondary']"
                                        title="Vista en tarjetas"
                                    >
                                        <i class="bi bi-grid-fill"></i>
                                    </button>
                                    <button
                                        @click="viewMode = 'list'"
                                        :class="['btn', viewMode === 'list' ? 'btn-iah-primary' : 'btn-outline-secondary']"
                                        title="Vista en lista"
                                    >
                                        <i class="bi bi-list-ul"></i>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Loading Spinner -->
                        <div v-if="loading" class="text-center py-5">
                            <div class="spinner-border text-primary" role="status"></div>
                            <p class="text-muted mt-2">Buscando proyectos académicos en el repositorio...</p>
                        </div>

                        <!-- Empty State -->
                        <div v-else-if="projects.length === 0" class="text-center py-5 card border-0 shadow-sm p-5">
                            <i class="bi bi-search display-1 text-muted opacity-50 mb-3"></i>
                            <h4 class="fw-bold">No se encontraron proyectos con los criterios indicados</h4>
                            <p class="text-muted mx-auto" style="max-width: 500px;">
                                Intenta utilizar términos más generales, verificar la ortografía o limpiar algunos de los filtros aplicados en el panel lateral.
                            </p>
                            <div>
                                <button @click="resetFilters()" class="btn btn-iah-primary rounded-pill px-4">
                                    Limpiar Filtros de Búsqueda
                                </button>
                            </div>
                        </div>

                        <!-- CARD VIEW -->
                        <div v-else-if="viewMode === 'card'" class="row g-4 mb-4">
                            <div v-for="proj in projects" :key="proj.id" class="col-md-6">
                                <div class="card card-academic h-100 d-flex flex-column">
                                    <div class="card-body p-4 d-flex flex-column">
                                        <div class="d-flex justify-content-between align-items-start mb-2">
                                            <div class="d-flex align-items-center gap-1">
                                                <span class="badge bg-light text-dark border">
                                                    {{ proj.program_code }}
                                                </span>
                                                <span v-if="proj.access_level === 'restricted'" class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25" title="Acceso Cerrado / Restringido">
                                                    <i class="bi bi-lock-fill me-1"></i> Cerrado
                                                </span>
                                                <span v-else-if="proj.access_level === 'embargoed'" class="badge bg-warning bg-opacity-10 text-dark border border-warning border-opacity-50" title="Acceso Embargado">
                                                    <i class="bi bi-lock-fill me-1"></i> Embargado
                                                </span>
                                                <span v-else class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25" title="Acceso Abierto">
                                                    <i class="bi bi-unlock-fill me-1"></i> Abierto
                                                </span>
                                            </div>
                                            <span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">
                                                {{ proj.execution_year }}
                                            </span>
                                        </div>

                                        <h5 class="card-title fw-bold fs-6 mb-2">
                                            <router-link :to="'/proyecto/' + proj.id" class="text-decoration-none text-dark hover-primary">
                                                {{ proj.title }}
                                            </router-link>
                                        </h5>

                                        <p class="card-text text-muted small flex-grow-1 mb-3" style="display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">
                                            {{ proj.abstract }}
                                        </p>

                                        <div class="small mb-2">
                                            <span class="text-muted"><i class="bi bi-person me-1"></i> Autor(es):</span>
                                            <span class="fw-medium text-dark ms-1">
                                                {{ (proj.authors || []).map(a => a.full_name).join(', ') || 'IES Alto Huallaga' }}
                                            </span>
                                        </div>

                                        <div class="small mb-3 text-muted">
                                            <i class="bi bi-folder me-1"></i> {{ proj.collection_name }}
                                        </div>

                                        <div class="pt-3 border-top mt-auto d-flex justify-content-between align-items-center">
                                            <div class="small text-muted">
                                                <i class="bi bi-eye me-1"></i> {{ proj.views_count }} &nbsp;|&nbsp;
                                                <i class="bi bi-download me-1"></i> {{ proj.downloads_count }}
                                            </div>
                                            <router-link :to="'/proyecto/' + proj.id" class="btn btn-sm btn-iah-primary rounded-pill px-3">
                                                Ver Expediente
                                            </router-link>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- LIST VIEW -->
                        <div v-else class="list-group mb-4 shadow-sm border-0">
                            <div v-for="proj in projects" :key="proj.id" class="list-group-item list-group-item-action p-4 border-bottom">
                                <div class="d-flex justify-content-between align-items-start mb-1">
                                    <div class="d-flex align-items-center gap-1">
                                        <span class="badge bg-light text-dark border me-1">{{ proj.program_name }}</span>
                                        <span v-if="proj.access_level === 'restricted'" class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25" title="Acceso Cerrado / Restringido">
                                            <i class="bi bi-lock-fill me-1"></i> Cerrado
                                        </span>
                                        <span v-else-if="proj.access_level === 'embargoed'" class="badge bg-warning bg-opacity-10 text-dark border border-warning border-opacity-50" title="Acceso Embargado">
                                            <i class="bi bi-lock-fill me-1"></i> Embargado
                                        </span>
                                        <span v-else class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25" title="Acceso Abierto">
                                            <i class="bi bi-unlock-fill me-1"></i> Abierto
                                        </span>
                                    </div>
                                    <span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">{{ proj.execution_year }}</span>
                                </div>
                                <h5 class="fw-bold fs-6 mb-1">
                                    <router-link :to="'/proyecto/' + proj.id" class="text-decoration-none text-dark">
                                        {{ proj.title }}
                                    </router-link>
                                </h5>
                                <p class="text-muted small mb-2" style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                                    {{ proj.abstract }}
                                </p>
                                <div class="d-flex flex-wrap justify-content-between align-items-center small text-muted">
                                    <div>
                                        <span class="me-3"><i class="bi bi-person me-1"></i> {{ (proj.authors || []).map(a => a.full_name).join(', ') }}</span>
                                        <span class="me-3"><i class="bi bi-folder me-1"></i> {{ proj.collection_name }}</span>
                                        <span><i class="bi bi-bookmark me-1"></i> {{ proj.code }}</span>
                                    </div>
                                    <div class="mt-2 mt-md-0">
                                        <span class="me-3"><i class="bi bi-eye me-1"></i> {{ proj.views_count }}</span>
                                        <span class="me-3"><i class="bi bi-download me-1"></i> {{ proj.downloads_count }}</span>
                                        <router-link :to="'/proyecto/' + proj.id" class="btn btn-sm btn-outline-primary rounded-pill px-3">
                                            Consultar
                                        </router-link>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- PAGINATION -->
                        <nav v-if="lastPage > 1" class="d-flex justify-content-center mt-4">
                            <ul class="pagination">
                                <li :class="['page-item', currentPage === 1 ? 'disabled' : '']">
                                    <button class="page-link" @click="executeSearch(currentPage - 1)">Anterior</button>
                                </li>
                                <li v-for="p in lastPage" :key="p" :class="['page-item', currentPage === p ? 'active' : '']">
                                    <button class="page-link" @click="executeSearch(p)">{{ p }}</button>
                                </li>
                                <li :class="['page-item', currentPage === lastPage ? 'disabled' : '']">
                                    <button class="page-link" @click="executeSearch(currentPage + 1)">Siguiente</button>
                                </li>
                            </ul>
                        </nav>
                    </div>
                </div>
            </div>
        </div>
    `
};
