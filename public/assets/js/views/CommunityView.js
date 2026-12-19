import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'CommunityView',
    setup() {
        const { ref, onMounted } = Vue;
        const route = VueRouter.useRoute();

        const community = ref(null);
        const loading = ref(true);

        const fetchCommunity = async () => {
            loading.value = true;
            const slug = route.params.slug;
            try {
                const res = await apiClient.get(`/communities/${slug}`);
                community.value = res.data?.data;
            } catch (err) {
                console.error("Error al cargar comunidad:", err);
            } finally {
                loading.value = false;
            }
        };

        onMounted(() => {
            fetchCommunity();
        });

        return {
            community,
            loading
        };
    },
    template: `
        <div class="community-view py-4">
            <div class="container">
                <nav aria-label="breadcrumb" class="mb-3">
                    <ol class="breadcrumb small">
                        <li class="breadcrumb-item"><router-link to="/">Inicio</router-link></li>
                        <li class="breadcrumb-item"><router-link to="/buscar">Comunidades</router-link></li>
                        <li class="breadcrumb-item active" aria-current="page" v-if="community">{{ community.name }}</li>
                    </ol>
                </nav>

                <div v-if="loading" class="text-center py-5">
                    <div class="spinner-border text-primary" role="status"></div>
                </div>

                <div v-else-if="community">
                    <div class="card p-4 border-0 shadow-sm rounded-4 mb-4" style="background: linear-gradient(135deg, #123B6D 0%, #092744 100%); color: #fff;">
                        <div class="d-flex align-items-center gap-3">
                            <div v-if="community.logo_url || community.logo_image || community.program_logo_url"
                                 class="bg-white rounded-3 p-2 shadow-sm d-flex align-items-center justify-content-center flex-shrink-0"
                                 style="width: 72px; height: 72px;">
                                <img :src="community.logo_url || community.logo_image || community.program_logo_url"
                                     :alt="community.name"
                                     style="max-height: 56px; max-width: 56px; object-fit: contain;">
                            </div>
                            <div>
                                <span class="badge bg-warning text-dark px-3 py-1 mb-2 align-self-start font-monospace">{{ community.program_code }}</span>
                                <h2 class="fw-bold mb-1">{{ community.name }}</h2>
                                <p class="lead text-white text-opacity-90 mb-0 small" style="max-width: 800px;">
                                    {{ community.description }}
                                </p>
                            </div>
                        </div>
                    </div>

                    <h4 class="fw-bold text-iah-primary mb-3">Colecciones de esta Comunidad</h4>
                    <div class="row g-3 mb-5">
                        <div v-for="coll in (community.collections || [])" :key="coll.id" class="col-md-6 col-lg-4">
                            <div class="card card-academic h-100 p-3">
                                <h5 class="fw-bold fs-6 mb-1">
                                    <router-link :to="{ path: '/buscar', query: { collection_id: coll.id } }" class="text-decoration-none text-dark hover-primary">
                                        <i class="bi bi-folder2-open text-iah-primary me-1"></i> {{ coll.name }}
                                    </router-link>
                                </h5>
                                <p class="text-muted small mb-3 flex-grow-1">{{ coll.description }}</p>
                                <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                                    <span class="badge bg-light text-dark border">{{ coll.projects_count }} proyectos</span>
                                    <router-link :to="{ path: '/buscar', query: { collection_id: coll.id } }" class="btn btn-sm btn-outline-primary rounded-pill">
                                        Explorar
                                    </router-link>
                                </div>
                            </div>
                        </div>
                    </div>

                    <h4 class="fw-bold text-iah-primary mb-3">Proyectos Recientes en esta Comunidad</h4>
                    <div class="row g-4">
                        <div v-for="proj in (community.recent_projects || [])" :key="proj.id" class="col-md-6">
                            <div class="card card-academic h-100 p-3">
                                <h6 class="fw-bold mb-1">
                                    <router-link :to="'/proyecto/' + proj.id" class="text-decoration-none text-dark">
                                        {{ proj.title }}
                                    </router-link>
                                </h6>
                                <p class="text-muted small mb-2" style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                                    {{ proj.abstract }}
                                </p>
                                <div class="d-flex justify-content-between align-items-center small text-muted pt-2 border-top">
                                    <span><i class="bi bi-person me-1"></i> {{ (proj.authors || []).map(a => a.full_name).join(', ') }}</span>
                                    <router-link :to="'/proyecto/' + proj.id" class="btn btn-sm btn-iah-primary rounded-pill px-3">
                                        Ver Ficha
                                    </router-link>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
