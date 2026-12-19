import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'ProjectDetailView',
    setup() {
        const { ref, computed, onMounted } = Vue;
        const route = VueRouter.useRoute();

        const project = ref(null);
        const loading = ref(true);
        const error = ref(null);
        const showPdfModal = ref(false);
        const currentPdfUrl = ref('');
        const showCoverModal = ref(false);
        const coverError = ref(false);
        const showTechnicalDetails = ref(false);
        const activeTechTab = ref('problema'); // 'problema', 'metodologia', 'resultados', 'archivos'

        const coverUrl = computed(() => {
            if (!project.value?.id) return '';
            return `${API_BASE}/projects/${project.value.id}/cover`;
        });

        const fetchProject = async () => {
            loading.value = true;
            error.value = null;
            const id = route.params.id;

            try {
                const res = await apiClient.get(`/projects/${id}`);
                project.value = res.data?.data;
            } catch (err) {
                console.error("Error al cargar proyecto:", err);
                error.value = err.response?.data?.message || 'No fue posible cargar el proyecto solicitado.';
            } finally {
                loading.value = false;
            }
        };

        const mainFile = computed(() => {
            if (!project.value?.files || project.value.files.length === 0) return null;
            return project.value.files.find(file => file.file_category === 'final_report') || null;
        });

        const mainFileSize = computed(() => {
            if (!mainFile.value?.file_size) return '1 MB';
            const bytes = mainFile.value.file_size;
            if (bytes >= 1048576) {
                return (bytes / 1048576).toFixed(1) + ' MB';
            }
            return Math.round(bytes / 1024) + ' KB';
        });

        const authorsText = computed(() => {
            if (!project.value?.authors || project.value.authors.length === 0) return 'Autor no registrado';
            return project.value.authors.map(a => a.full_name).join(', ');
        });

        const advisorsText = computed(() => {
            if (!project.value?.advisors || project.value.advisors.length === 0) return 'No registrado';
            return project.value.advisors.map(a => a.full_name).join(', ');
        });

        const accessInfo = computed(() => {
            const level = (project.value?.access_level || 'public').toLowerCase();
            if (level === 'restricted' || level === 'cerrado' || level === 'closed') {
                return {
                    isOpen: false,
                    isRestricted: true,
                    label: 'Acceso Cerrado',
                    icon: 'bi-lock-fill',
                    badgeClass: 'bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25',
                    tooltip: 'Acceso Cerrado / Restringido — Disponible exclusivamente para la comunidad institucional acreditada del IES Alto Huallaga'
                };
            }
            if (level === 'embargoed' || level === 'embargado') {
                return {
                    isOpen: false,
                    isRestricted: false,
                    isEmbargoed: true,
                    label: 'Acceso Embargado',
                    icon: 'bi-lock-fill',
                    badgeClass: 'bg-warning bg-opacity-10 text-dark border border-warning border-opacity-50',
                    tooltip: project.value?.embargo_lift_date 
                        ? `Acceso Embargado temporalmente con fecha de liberación: ${project.value.embargo_lift_date}`
                        : 'Acceso Embargado temporalmente conforme a resolución institucional'
                };
            }
            return {
                isOpen: true,
                isRestricted: false,
                isEmbargoed: false,
                label: 'Acceso Abierto',
                icon: 'bi-unlock-fill',
                badgeClass: 'bg-success bg-opacity-10 text-success border border-success border-opacity-25',
                tooltip: 'Acceso Abierto — Consulta pública, libre y gratuita a nivel mundial'
            };
        });

        const currentUser = computed(() => {
            try {
                const stored = localStorage.getItem('iah_user');
                return stored ? JSON.parse(stored) : null;
            } catch {
                return null;
            }
        });

        const isAdminOrAuthor = computed(() => {
            if (!currentUser.value) return false;
            const roles = currentUser.value.roles || [];
            if (roles.includes('super_admin') || roles.includes('admin') || roles.includes('coordinator')) {
                return true;
            }
            if (project.value && project.value.created_by == currentUser.value.id) {
                return true;
            }
            return false;
        });

        const canRead = computed(() => accessInfo.value.isOpen || isAdminOrAuthor.value ||
            project.value?.evaluators?.some(member => member.evaluator_id == currentUser.value?.id));
        const handleCoverClick = () => {
            if (canRead.value) {
                openMainFileViewer();
            } else {
                showCoverModal.value = true;
            }
        };

        const copyToClipboard = async (text, label) => {
            try {
                await navigator.clipboard.writeText(text);
                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: 'success',
                    title: `${label} copiada al portapapeles`,
                    showConfirmButton: false,
                    timer: 2500
                });
            } catch {
                Swal.fire({
                    title: 'Copiar contenido',
                    text: text,
                    icon: 'info'
                });
            }
        };

        const copyApaCitation = () => {
            if (project.value?.citations?.apa7) {
                copyToClipboard(project.value.citations.apa7, 'Cita APA 7');
            }
        };

        const downloadMainFile = () => {
            if (mainFile.value) {
                downloadFile(mainFile.value.id);
            } else {
                Swal.fire('Documento en Trámite', 'El archivo PDF principal aún no está disponible para descarga directa.', 'info');
            }
        };

        // El visor y las descargas de expedientes en trámite necesitan la sesión de la API.
        const downloadFile = async (fileId) => {
            try {
                const { data } = await apiClient.get('/files/' + fileId + '/download', { responseType: 'blob' });
                const file = project.value.files.find(f => f.id == fileId);
                exportFile(data, file?.original_name || 'documento.pdf', data.type);
            } catch {
                Swal.fire('Documento no disponible', 'No se pudo descargar el archivo con su perfil actual.', 'warning');
            }
        };

        const openMainFileViewer = () => {
            if (mainFile.value) {
                openPdfViewer(mainFile.value.id);
            } else {
                Swal.fire('Aviso', 'No hay archivo PDF disponible para visualización.', 'info');
            }
        };

        const releasePdf = () => {
            if (currentPdfUrl.value.startsWith('blob:')) URL.revokeObjectURL(currentPdfUrl.value);
            currentPdfUrl.value = '';
        };
        Vue.onBeforeUnmount(releasePdf);
        Vue.watch(showPdfModal, shown => { if (!shown) releasePdf(); });
        const openPdfViewer = async (fileId) => {
            try {
                const file = project.value.files.find(f => f.id == fileId);
                const open = project.value.status === 'published' && accessInfo.value.isOpen && file?.access_level === 'public';
                const url = open
                    ? `${API_BASE}/files/${fileId}/view`
                    : URL.createObjectURL(await apiClient.get('/files/' + fileId + '/view', { responseType: 'blob' }).then(({ data }) => {
                        if (data.type !== 'application/pdf') throw new Error('Formato no válido');
                        return data;
                    }));
                releasePdf();
                currentPdfUrl.value = url;
                showPdfModal.value = true;
            } catch {
                Swal.fire('Documento no disponible', 'No se pudo abrir el PDF con su perfil actual.', 'warning');
            }
        };

        const exportFile = (content, filename, mimeType) => {
            const blob = new Blob([content], { type: mimeType });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        };

        const exportBibTex = () => {
            if (project.value?.citations?.bibtex) {
                exportFile(project.value.citations.bibtex, `${project.value.code}.bib`, 'text/plain;charset=utf-8');
            }
        };

        const exportRis = () => {
            if (project.value?.citations?.ris) {
                exportFile(project.value.citations.ris, `${project.value.code}.ris`, 'application/x-research-info-systems;charset=utf-8');
            }
        };

        const shareProject = () => {
            if (navigator.share) {
                navigator.share({
                    title: project.value.title,
                    text: project.value.abstract,
                    url: project.value.persistent_uri
                }).catch(() => {});
            } else {
                copyToClipboard(project.value.persistent_uri, 'Enlace permanente');
            }
        };

        onMounted(() => {
            fetchProject();
        });

        return {
            project,
            loading,
            error,
            mainFile,
            mainFileSize,
            authorsText,
            advisorsText,
            accessInfo,
            canRead,
            isAdminOrAuthor,
            handleCoverClick,
            showPdfModal,
            currentPdfUrl,
            showCoverModal,
            coverError,
            coverUrl,
            showTechnicalDetails,
            activeTechTab,
            copyToClipboard,
            copyApaCitation,
            downloadMainFile,
            downloadFile,
            openMainFileViewer,
            openPdfViewer,
            exportBibTex,
            exportRis,
            shareProject,
            API_BASE
        };
    },
    template: `
        <div class="project-detail-view py-4">
            <div class="container">
                <!-- Breadcrumbs -->
                <nav aria-label="breadcrumb" class="mb-3">
                    <ol class="breadcrumb small">
                        <li class="breadcrumb-item"><router-link to="/" class="text-decoration-none">Inicio</router-link></li>
                        <li class="breadcrumb-item"><router-link to="/buscar" class="text-decoration-none">Proyectos</router-link></li>
                        <li class="breadcrumb-item active text-truncate" style="max-width: 320px;" aria-current="page" v-if="project">{{ project.title }}</li>
                    </ol>
                </nav>

                <!-- Loading State -->
                <div v-if="loading" class="text-center py-5">
                    <div class="spinner-border text-primary" role="status"></div>
                    <p class="text-muted mt-2">Cargando expediente institucional...</p>
                </div>

                <!-- Error State -->
                <div v-else-if="error" class="alert alert-danger shadow-sm p-4 rounded-4 text-center my-4">
                    <i class="bi bi-exclamation-triangle-fill fs-2 mb-2 d-block"></i>
                    <h5 class="fw-bold">Acceso no disponible</h5>
                    <p class="mb-3">{{ error }}</p>
                    <router-link to="/buscar" class="btn btn-outline-danger rounded-pill px-4">
                        Regresar a la búsqueda
                    </router-link>
                </div>

                <!-- CORE-STYLE PUBLIC PROJECT RECORD -->
                <div v-else-if="project" class="core-record-wrap mb-4">
                    <div class="row g-4 g-lg-5">
                        <!-- LEFT COLUMN: THUMBNAIL & LOCATION OF REPOSITORY -->
                        <div class="col-lg-3 col-md-4">
                            <div class="d-flex flex-column align-items-center gap-4 sticky-top" style="top: 90px;">
                                <!-- 1. Document Thumbnail / Cover Preview -->
                                <div class="w-100 text-center">
                                    <div class="core-paper-card mx-auto position-relative" @click="handleCoverClick()" :title="accessInfo.isOpen ? 'Haga clic para previsualizar documento oficial' : 'Haga clic para ver la carátula oficial'">
                                        <!-- Paper top banner -->
                                        <div class="paper-banner">
                                            <span class="text-truncate fw-bold">IES ALTO HUALLAGA</span>
                                            <span v-if="accessInfo.isOpen" class="badge bg-white text-dark py-0 px-1" style="font-size: 0.55rem;">PDF</span>
                                            <span v-else class="badge bg-danger text-white py-0 px-1" style="font-size: 0.55rem;"><i class="bi bi-lock-fill me-1"></i>CERRADO</span>
                                        </div>

                                        <!-- Real Extracted Cover Image -->
                                        <div v-if="project.has_cover && !coverError" class="paper-real-cover-container">
                                            <img :src="coverUrl" 
                                                 alt="Carátula Oficial del Proyecto" 
                                                 class="paper-real-cover-img" 
                                                 @error="coverError = true">
                                        </div>

                                        <!-- Paper body mockup fallback (if cover is not available) -->
                                        <div v-else class="paper-body text-start">
                                            <div class="paper-mock-title mb-1">
                                                {{ project.title }}
                                            </div>
                                            <div class="text-muted fw-semibold mb-2" style="font-size: 0.58rem;">
                                                {{ authorsText }}
                                            </div>
                                            <div class="d-flex flex-column gap-1 opacity-75">
                                                <div class="paper-mock-line w-100"></div>
                                                <div class="paper-mock-line w-75"></div>
                                                <div class="paper-mock-line w-100"></div>
                                                <div class="paper-mock-line w-50"></div>
                                                <div class="paper-mock-line w-100"></div>
                                                <div class="paper-mock-line w-85"></div>
                                                <div class="paper-mock-line w-100"></div>
                                                <div class="paper-mock-line w-60"></div>
                                            </div>
                                            <div class="mt-auto pt-2 border-top d-flex justify-content-between text-muted" style="font-size: 0.55rem;">
                                                <span>{{ project.code }}</span>
                                                <span>Año {{ project.execution_year }}</span>
                                            </div>
                                        </div>

                                        <!-- Hover overlay -->
                                        <div class="paper-overlay" :class="{ 'bg-danger bg-opacity-90': !accessInfo.isOpen }">
                                            <i :class="accessInfo.isOpen ? 'bi bi-file-earmark-pdf-fill fs-1 text-white mb-1' : 'bi bi-eye-fill fs-1 text-white mb-1'"></i>
                                            <span class="fw-bold small">{{ accessInfo.isOpen ? 'Ver Documento' : 'Ver Carátula' }}</span>
                                            <span class="text-white text-opacity-75" style="font-size: 0.7rem;">{{ accessInfo.isOpen ? '(Visor Integrado)' : '(Carátula Oficial HD)' }}</span>
                                        </div>
                                    </div>
                                </div>

                                <!-- 2. Location of Repository Widget (matching sample) -->
                                <div class="w-100 text-center">
                                    <div class="fw-bold text-dark text-start mb-2" style="font-size: 0.95rem;">
                                        Ubicación del Repositorio
                                    </div>
                                    <div class="core-map-container p-2 mx-auto">
                                        <svg viewBox="0 0 240 180" class="w-100" style="max-height: 160px;">
                                            <!-- Background map canvas -->
                                            <rect width="240" height="180" fill="#f8fafc" rx="4"/>
                                            <!-- Simplified Peru country shape -->
                                            <path d="M 65,22 Q 100,28 130,20 Q 165,38 185,65 Q 198,105 178,135 Q 148,162 112,166 Q 88,152 72,122 Q 52,86 48,52 Z" 
                                                  fill="#e2e8f0" stroke="#cbd5e1" stroke-width="1.2" />
                                            <!-- Highlighted San Martín / Alto Huallaga region -->
                                            <path d="M 98,68 Q 118,63 122,78 Q 116,98 102,93 Z" 
                                                  fill="#d1d5db" stroke="#94a3b8" stroke-width="1" />
                                            <!-- Grid lines -->
                                            <line x1="20" y1="90" x2="220" y2="90" stroke="#f1f5f9" stroke-dasharray="3,3" />
                                            <line x1="120" y1="20" x2="120" y2="160" stroke="#f1f5f9" stroke-dasharray="3,3" />
                                            <!-- Green pulsing dot at Tocache (-8.18, -76.51) -->
                                            <circle cx="110" cy="82" r="10" fill="rgba(25, 135, 84, 0.25)">
                                                <animate attributeName="r" values="5;14;5" dur="2s" repeatCount="indefinite"/>
                                                <animate attributeName="opacity" values="0.8;0;0.8" dur="2s" repeatCount="indefinite"/>
                                            </circle>
                                            <circle cx="110" cy="82" r="5" fill="#198754" stroke="#ffffff" stroke-width="2" />
                                            <!-- Location label -->
                                            <text x="124" y="84" font-size="8.5" font-weight="700" fill="#092744">Tocache</text>
                                            <text x="124" y="94" font-size="6.5" fill="#64748b">IES Alto Huallaga</text>
                                        </svg>
                                        <div class="text-center text-muted mt-1" style="font-size: 0.74rem;">
                                            <i class="bi bi-geo-alt-fill text-success me-1"></i> Tocache, San Martín — Perú
                                        </div>
                                    </div>
                                </div>

                                <!-- 3. Quick Stats & Open Access Badges -->
                                <div class="w-100 p-3 bg-light rounded-3 border text-start" style="font-size: 0.8rem;">
                                    <div class="d-flex align-items-center justify-content-between mb-2">
                                        <span class="text-muted">Acceso:</span>
                                        <span :class="['badge border fw-semibold', accessInfo.badgeClass]" :title="accessInfo.tooltip">
                                            <i :class="['bi me-1', accessInfo.icon]"></i> {{ accessInfo.label }}
                                        </span>
                                    </div>
                                    <div class="d-flex align-items-center justify-content-between mb-2">
                                        <span class="text-muted">Consultas:</span>
                                        <strong class="text-dark">{{ project.views_count }} vistas</strong>
                                    </div>
                                    <div class="d-flex align-items-center justify-content-between">
                                        <span class="text-muted">Descargas:</span>
                                        <strong class="text-dark">{{ project.downloads_count }} descargas</strong>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- RIGHT COLUMN: CORE RECORD CONTENT -->
                        <div class="col-lg-9 col-md-8">
                            <!-- Badges: Code, Access Status, Execution Year -->
                            <div class="d-flex align-items-center gap-2 mb-2 flex-wrap">
                                <span class="badge bg-light text-dark border">
                                    <i class="bi bi-folder2 me-1"></i> {{ project.code }}
                                </span>
                                <span :class="['badge border fw-semibold', accessInfo.badgeClass]" :title="accessInfo.tooltip">
                                    <i :class="['bi me-1', accessInfo.icon]"></i> {{ accessInfo.label }}
                                </span>
                                <span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">
                                    Año {{ project.execution_year }}
                                </span>
                                <span v-if="project.purpose_label" class="badge text-bg-primary text-wrap">{{ project.purpose_label }}</span>
                                <span v-if="project.innovation_area_label" class="badge bg-light text-dark border">
                                    Mejora: {{ project.innovation_area_label }}
                                </span>
                            </div>

                            <!-- Title -->
                            <h1 class="core-title mb-2">
                                {{ project.title }}
                            </h1>
                            <h2 v-if="project.alternative_title" class="h6 text-muted fst-italic mb-3">
                                {{ project.alternative_title }}
                            </h2>

                            <!-- Author Line: Por ... -->
                            <div class="core-author-line mb-3">
                                <span class="text-secondary fw-semibold">Por:</span>
                                <span class="fw-semibold text-dark ms-1">
                                    {{ authorsText }}
                                </span>
                            </div>

                            <details v-if="project.academic_review" class="border rounded-3 p-3 mb-3 text-break">
                                <summary class="fw-semibold">Control interno de titulación · Solo gestión académica</summary>
                                <ul class="mt-2 mb-1">
                                    <li v-for="author in project.authors" :key="author.id">{{ author.full_name }} · {{ author.program_name }}</li>
                                </ul>
                                <p v-if="project.academic_review.report_ref" class="mt-2 mb-1">Última verificación de originalidad: {{ project.academic_review.report_ref }}
                                    ({{ project.academic_review.similarity }} % de similitud). Formación: {{ project.academic_review.training_mode }}.</p>
                                <p v-if="project.defense?.act_ref" class="mb-0">
                                    Acta aprobatoria: {{ project.defense.act_ref }}. Grabación en custodia: {{ project.defense.recording_ref }}.
                                </p>
                            </details>
                            <section v-if="isAdminOrAuthor && ['draft', 'observed'].includes(project.status)" class="p-3 rounded-3 border bg-light mb-3">
                                <h3 class="h6">{{ project.status === 'draft' ? 'Borrador' : 'Expediente con observaciones' }}</h3>
                                <p v-for="obs in project.observations" :key="obs.id" class="small">{{ obs.observation_text }}</p>
                                <p v-for="ev in project.evaluations" :key="ev.id" class="small">{{ ev.general_comments }} {{ ev.recommendation }}</p>
                                <router-link :to="{path: '/registro-proyecto', query: {editar: project.id}}" class="btn btn-iah-primary">
                                    Revisar y completar expediente
                                </router-link>
                            </section>

                            <!-- Access Notice for Closed / Restricted Projects -->
                            <div v-if="!accessInfo.isOpen" class="alert alert-danger bg-danger bg-opacity-10 border border-danger border-opacity-25 rounded-3 d-flex align-items-center gap-3 py-2 px-3 mb-3">
                                <i class="bi bi-lock-fill text-danger fs-3 flex-shrink-0"></i>
                                <div>
                                    <div class="fw-bold text-danger">Proyecto con Acceso Cerrado / Restringido</div>
                                    <div class="small text-muted">Por políticas de confidencialidad institucional y propiedad intelectual, el texto completo del documento no se encuentra disponible para descarga pública. Únicamente se exhibe la carátula, resumen y abstract.</div>
                                </div>
                            </div>

                            <!-- Action Buttons Bar -->
                            <div class="d-flex flex-wrap align-items-center gap-2 mb-4 pb-2">
                                <!-- Get PDF Button (ONLY for Open Access) -->
                                <button v-if="canRead && mainFile" @click="downloadMainFile()" class="core-btn-pdf">
                                    <i class="bi bi-file-earmark-pdf-fill"></i>
                                    <span>Descargar PDF ({{ mainFileSize }})</span>
                                </button>

                                <!-- Read Online in Embedded Viewer (ONLY for Open Access) -->
                                <button v-if="canRead && mainFile" @click="openMainFileViewer()" class="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1 px-3 py-2" style="font-weight: 550; border-radius: 5px;">
                                    <i class="bi bi-eye"></i>
                                    <span>Ver en línea</span>
                                </button>

                                <!-- Cite Dropdown Button -->
                                <div class="dropdown">
                                    <button class="core-btn-cite dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                                        <i class="bi bi-quote"></i>
                                        <span>Citar</span>
                                    </button>
                                    <ul class="dropdown-menu dropdown-menu-modern shadow border-0 p-2" style="min-width: 260px;">
                                        <li>
                                            <button @click="copyApaCitation()" class="dropdown-item-modern border-0 bg-transparent w-100 text-start">
                                                <div class="menu-icon-box bg-primary bg-opacity-10 text-primary">
                                                    <i class="bi bi-clipboard-check"></i>
                                                </div>
                                                <div>
                                                    <div class="fw-semibold text-dark">Copiar Cita APA 7</div>
                                                    <div class="text-muted" style="font-size: 0.7rem;">Normas APA 7.ª edición</div>
                                                </div>
                                            </button>
                                        </li>
                                        <li>
                                            <button @click="exportBibTex()" class="dropdown-item-modern border-0 bg-transparent w-100 text-start">
                                                <div class="menu-icon-box bg-warning bg-opacity-10 text-warning">
                                                    <i class="bi bi-file-code"></i>
                                                </div>
                                                <div>
                                                    <div class="fw-semibold text-dark">Exportar BibTeX</div>
                                                    <div class="text-muted" style="font-size: 0.7rem;">Archivo .bib para LaTeX</div>
                                                </div>
                                            </button>
                                        </li>
                                        <li>
                                            <button @click="exportRis()" class="dropdown-item-modern border-0 bg-transparent w-100 text-start">
                                                <div class="menu-icon-box bg-success bg-opacity-10 text-success">
                                                    <i class="bi bi-journal-text"></i>
                                                </div>
                                                <div>
                                                    <div class="fw-semibold text-dark">Exportar RIS</div>
                                                    <div class="text-muted" style="font-size: 0.7rem;">Mendeley, Zotero, EndNote</div>
                                                </div>
                                            </button>
                                        </li>
                                        <li><div class="dropdown-divider my-1"></div></li>
                                        <li>
                                            <button @click="copyToClipboard(project.persistent_uri, 'URI permanente')" class="dropdown-item-modern border-0 bg-transparent w-100 text-start">
                                                <div class="menu-icon-box bg-info bg-opacity-10 text-info">
                                                    <i class="bi bi-link-45deg"></i>
                                                </div>
                                                <div>
                                                    <div class="fw-semibold text-dark">Copiar Handle</div>
                                                    <div class="text-muted" style="font-size: 0.7rem;">Enlace permanente persistente</div>
                                                </div>
                                            </button>
                                        </li>
                                    </ul>
                                </div>

                                <!-- Share Button -->
                                <button @click="shareProject()" class="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1 px-3 py-2" style="font-weight: 550; border-radius: 5px;" title="Compartir">
                                    <i class="bi bi-share"></i>
                                    <span>Compartir</span>
                                </button>

                                <!-- Admin Direct Management Link (only for privileged user) -->
                                <router-link v-if="isAdminOrAuthor" :to="'/admin'" class="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1 px-3 py-2 ms-auto" style="font-weight: 550; border-radius: 5px;" title="Gestionar en Panel de Control">
                                    <i class="bi bi-shield-lock"></i>
                                    <span>Gestión Admin</span>
                                </router-link>
                            </div>

                            <!-- Abstract Section -->
                            <h3 class="core-abstract-heading">
                                Resumen
                            </h3>
                            <div class="core-abstract-text mb-4">
                                {{ project.abstract }}
                            </div>

                            <div v-if="project.abstract_en" class="mb-4">
                                <h4 class="fw-bold text-dark fs-6 mb-2">Resumen en inglés (Abstract)</h4>
                                <div class="core-abstract-text fst-italic">
                                    {{ project.abstract_en }}
                                </div>
                            </div>

                            <!-- Structured Metadata List (matching exact CORE sample) -->
                            <div class="core-meta-list border-top pt-3">
                                <!-- Topics -->
                                <div v-if="project.keywords && project.keywords.length > 0" class="core-meta-item">
                                    <span class="core-meta-label">Palabras clave:</span>
                                    <span v-for="(kw, idx) in project.keywords" :key="kw.id">
                                        <router-link :to="{ path: '/buscar', query: { keyword: kw.keyword } }" class="text-decoration-none text-iah-primary fw-medium">
                                            {{ kw.keyword }}
                                        </router-link><span v-if="idx < project.keywords.length - 1">, </span>
                                    </span>
                                </div>

                                <!-- Publisher -->
                                <div class="core-meta-item">
                                    <span class="core-meta-label">Editorial / Institución:</span>
                                    <span>Instituto de Educación Superior Público "Alto Huallaga"</span>
                                </div>

                                <!-- Program -->
                                <div class="core-meta-item">
                                    <span class="core-meta-label">Programa de Estudios:</span>
                                    <span class="fw-semibold text-dark">{{ project.program_name }}</span>
                                    <span class="text-muted ms-1">({{ project.program_code }})</span>
                                </div>

                                <!-- Year -->
                                <div class="core-meta-item">
                                    <span class="core-meta-label">Año de Ejecución:</span>
                                    <span>{{ project.execution_year }}</span>
                                </div>

                                <!-- Advisor -->
                                <div v-if="project.advisors && project.advisors.length > 0" class="core-meta-item">
                                    <span class="core-meta-label">Docente Asesor:</span>
                                    <span>{{ advisorsText }}</span>
                                </div>

                                <!-- DOI / Handle identifier -->
                                <div class="core-meta-item">
                                    <span class="core-meta-label">Identificador permanente (Handle / DOI):</span>
                                    <a :href="project.persistent_uri" target="_blank" class="text-iah-primary text-decoration-none fw-semibold">
                                        {{ project.persistent_uri }}
                                    </a>
                                    <button @click="copyToClipboard(project.persistent_uri, 'URI permanente')" class="btn btn-link btn-sm p-0 ms-2 text-muted" title="Copiar enlace">
                                        <i class="bi bi-clipboard"></i>
                                    </button>
                                </div>

                                <!-- OAI identifier -->
                                <div class="core-meta-item">
                                    <span class="core-meta-label">Identificador OAI-PMH:</span>
                                    <span class="font-monospace text-secondary">oai:repositorio.iesaltohuallaga.edu.pe:{{ project.code }}</span>
                                </div>

                                <!-- Provided by -->
                                <div class="core-meta-item">
                                    <span class="core-meta-label">Custodiado por:</span>
                                    <router-link to="/" class="text-iah-primary text-decoration-none fw-semibold">
                                        Repositorio Institucional de Proyectos — IES Alto Huallaga
                                    </router-link>
                                </div>

                                <!-- Downloaded from / License -->
                                <div class="core-meta-item pt-1">
                                    <span class="core-meta-label">Licencia de uso:</span>
                                    <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" class="text-iah-primary text-decoration-none fw-semibold">
                                        http://creativecommons.org/licenses/by/4.0/
                                    </a>
                                    <span class="badge bg-light text-dark border ms-2 small">
                                        <i class="bi bi-creative-commons me-1"></i> CC BY 4.0
                                    </span>
                                </div>
                            </div>

                            <!-- EXPANDABLE ACCORDION FOR COMPLETE TECHNICAL DOSSIER (ONLY WHEN OPEN ACCESS) -->
                            <div v-if="canRead" class="mt-4 pt-3 border-top">
                                <button
                                    class="btn btn-outline-primary btn-sm rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1"
                                    @click="showTechnicalDetails = !showTechnicalDetails"
                                >
                                    <i :class="showTechnicalDetails ? 'bi bi-chevron-up' : 'bi bi-chevron-down'"></i>
                                    <span>{{ showTechnicalDetails ? 'Ocultar Expediente Técnico Completo' : 'Ver Expediente Técnico Completo y Evidencias' }}</span>
                                </button>

                                <div v-show="showTechnicalDetails" class="mt-3 p-4 bg-light rounded-4 border">
                                    <ul class="nav nav-pills gap-2 mb-3 border-bottom pb-2">
                                        <li class="nav-item">
                                            <button
                                                class="nav-link py-1 px-3 rounded-pill small fw-semibold"
                                                :class="{ 'active bg-iah-primary text-white': activeTechTab === 'problema' }"
                                                @click="activeTechTab = 'problema'"
                                            >
                                                Problema y Justificación
                                            </button>
                                        </li>
                                        <li class="nav-item">
                                            <button
                                                class="nav-link py-1 px-3 rounded-pill small fw-semibold"
                                                :class="{ 'active bg-iah-primary text-white': activeTechTab === 'metodologia' }"
                                                @click="activeTechTab = 'metodologia'"
                                            >
                                                Metodología y Tecnologías
                                            </button>
                                        </li>
                                        <li class="nav-item">
                                            <button
                                                class="nav-link py-1 px-3 rounded-pill small fw-semibold"
                                                :class="{ 'active bg-iah-primary text-white': activeTechTab === 'resultados' }"
                                                @click="activeTechTab = 'resultados'"
                                            >
                                                Resultados y Conclusiones
                                            </button>
                                        </li>
                                        <li class="nav-item">
                                            <button
                                                class="nav-link py-1 px-3 rounded-pill small fw-semibold"
                                                :class="{ 'active bg-iah-primary text-white': activeTechTab === 'archivos' }"
                                                @click="activeTechTab = 'archivos'"
                                            >
                                                Archivos y Evidencias ({{ project.files ? project.files.length : 0 }})
                                            </button>
                                        </li>
                                    </ul>

                                    <!-- Tech Tab 1 -->
                                    <div v-if="activeTechTab === 'problema'" class="row g-3">
                                        <div v-if="project.problem_statement" class="col-12">
                                            <h6 class="fw-bold text-dark mb-1">Planteamiento del Problema:</h6>
                                            <p class="text-secondary small mb-0">{{ project.problem_statement }}</p>
                                        </div>
                                        <div v-if="project.justification" class="col-12">
                                            <h6 class="fw-bold text-dark mb-1">Justificación Institucional:</h6>
                                            <p class="text-secondary small mb-0">{{ project.justification }}</p>
                                        </div>
                                    </div>

                                    <!-- Tech Tab 2 -->
                                    <div v-else-if="activeTechTab === 'metodologia'" class="row g-3">
                                        <div v-if="project.methodology" class="col-12">
                                            <h6 class="fw-bold text-dark mb-1">Metodología Aplicada:</h6>
                                            <p class="text-secondary small mb-0">{{ project.methodology }}</p>
                                        </div>
                                        <div v-if="project.solution_description" class="col-12">
                                            <h6 class="fw-bold text-dark mb-1">Solución o mejora propuesta:</h6>
                                            <p class="text-secondary small mb-0">{{ project.solution_description }}</p>
                                        </div>
                                        <div v-if="project.technologies_used" class="col-12">
                                            <h6 class="fw-bold text-dark mb-1">Tecnologías y Herramientas:</h6>
                                            <p class="text-secondary small mb-0 font-monospace bg-white p-2 border rounded">{{ project.technologies_used }}</p>
                                        </div>
                                    </div>

                                    <!-- Tech Tab 3 -->
                                    <div v-else-if="activeTechTab === 'resultados'" class="row g-3">
                                        <div v-if="project.results" class="col-12">
                                            <h6 class="fw-bold text-dark mb-1">Resultados Obtenidos:</h6>
                                            <p class="text-secondary small mb-0">{{ project.results }}</p>
                                        </div>
                                        <div v-if="project.conclusions" class="col-12">
                                            <h6 class="fw-bold text-dark mb-1">Conclusiones:</h6>
                                            <p class="text-secondary small mb-0">{{ project.conclusions }}</p>
                                        </div>
                                    </div>

                                    <!-- Tech Tab 4: Files -->
                                    <div v-else-if="activeTechTab === 'archivos'">
                                        <div v-if="project.files && project.files.length > 0" class="d-flex flex-column gap-2">
                                            <div v-for="file in project.files" :key="file.id" class="p-3 bg-white border rounded-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                                                <div class="d-flex align-items-center gap-2">
                                                    <i class="bi bi-file-earmark-pdf-fill text-danger fs-4"></i>
                                                    <div>
                                                        <div class="d-flex align-items-center gap-2">
                                                            <strong class="d-block small text-dark">{{ file.original_name }}</strong>
                                                            <span v-if="(file.access_level === 'restricted' || !accessInfo.isOpen)" class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 small" style="font-size: 0.68rem;" title="Documento con Acceso Cerrado / Restringido">
                                                                <i class="bi bi-lock-fill me-1"></i> Cerrado
                                                            </span>
                                                            <span v-else class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 small" style="font-size: 0.68rem;" title="Documento con Acceso Abierto">
                                                                <i class="bi bi-unlock-fill me-1"></i> Abierto
                                                            </span>
                                                        </div>
                                                        <span class="text-muted" style="font-size: 0.72rem;">
                                                            Versión {{ file.current_version }} • {{ (file.file_size / 1024).toFixed(1) }} KB • SHA-256 verificado
                                                        </span>
                                                    </div>
                                                </div>
                                                <div class="d-flex gap-2">
                                                    <button @click="openPdfViewer(file.id)" class="btn btn-outline-primary btn-sm rounded-pill">
                                                        <i class="bi bi-eye me-1"></i> Ver
                                                    </button>
                                                    <button @click="downloadFile(file.id)" class="btn btn-outline-secondary btn-sm rounded-pill">
                                                        <i class="bi bi-download me-1"></i> Descargar
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        <div v-else class="text-center text-muted small py-3">
                                            No hay archivos adicionales adjuntos al expediente.
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- MODAL PDF VIEWER (PDF.js Embedded Iframe) -->
            <div v-if="showPdfModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.75);">
                <div class="modal-dialog modal-xl modal-dialog-centered" style="max-width: 90vw;">
                    <div class="modal-content border-0 rounded-4 shadow-lg overflow-hidden">
                        <div class="modal-header bg-iah-primary text-white py-2 px-3">
                            <h6 class="modal-title fw-bold">
                                <i class="bi bi-file-earmark-pdf me-1"></i> Visualizador Oficial — {{ project?.code }}
                            </h6>
                            <button type="button" class="btn-close btn-close-white" @click="showPdfModal = false"></button>
                        </div>
                        <div class="modal-body p-0" style="height: 75vh;">
                            <iframe :src="currentPdfUrl" class="w-100 h-100 border-0"></iframe>
                        </div>
                        <div class="modal-footer py-2 px-3 bg-light d-flex justify-content-between">
                            <span class="small text-muted">
                                Instituto de Educación Superior Público "Alto Huallaga" — Tocache
                            </span>
                            <div class="d-flex gap-2">
                                <a :href="currentPdfUrl" target="_blank" class="btn btn-outline-primary btn-sm rounded-pill">
                                    <i class="bi bi-box-arrow-up-right me-1"></i> Abrir en pestaña nueva
                                </a>
                                <button type="button" class="btn btn-secondary btn-sm rounded-pill" @click="showPdfModal = false">
                                    Cerrar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- MODAL CARÁTULA OFICIAL EXTRAÍDA (Acceso Cerrado) -->
            <div v-if="showCoverModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.85); z-index: 1060;">
                <div class="modal-dialog modal-lg modal-dialog-centered">
                    <div class="modal-content border-0 rounded-4 shadow-lg overflow-hidden">
                        <div class="modal-header bg-iah-primary text-white py-2 px-3">
                            <div>
                                <h6 class="modal-title fw-bold mb-0">
                                    <i class="bi bi-file-earmark-image me-1"></i> Carátula Oficial del Expediente
                                </h6>
                                <small class="text-white text-opacity-75">{{ project?.code }} — {{ accessInfo.label }}</small>
                            </div>
                            <button type="button" class="btn-close btn-close-white" @click="showCoverModal = false"></button>
                        </div>
                        <div class="modal-body p-4 bg-light text-center">
                            <div v-if="!accessInfo.isOpen" class="alert alert-danger d-flex align-items-center gap-2 small text-start mb-3 border-danger border-opacity-25">
                                <i class="bi bi-lock-fill fs-4 text-danger flex-shrink-0"></i>
                                <div>
                                    <strong>Expediente con Acceso Cerrado / Restringido.</strong><br>
                                    Por políticas de reserva y derechos institucionales, el contenido interno del documento está restringido para descarga pública. Únicamente se exhibe la carátula oficial extraída del PDF y el resumen académico.
                                </div>
                            </div>

                            <div class="d-inline-block p-2 bg-white rounded-3 shadow border" style="max-width: 100%;">
                                <img :src="coverUrl" alt="Carátula Oficial Extraída" class="img-fluid rounded-2" style="max-height: 68vh; width: auto; object-fit: contain;">
                            </div>
                        </div>
                        <div class="modal-footer py-2 px-3 bg-light d-flex justify-content-between">
                            <a :href="coverUrl" target="_blank" download class="btn btn-outline-primary btn-sm rounded-pill">
                                <i class="bi bi-download me-1"></i> Descargar Carátula (PNG)
                            </a>
                            <button type="button" class="btn btn-secondary btn-sm rounded-pill px-4" @click="showCoverModal = false">Cerrar</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
