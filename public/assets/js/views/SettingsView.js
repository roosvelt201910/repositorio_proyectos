import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'SettingsView',
    setup() {
        const { ref, reactive, computed, onMounted } = Vue;
        const router = VueRouter.useRouter();
        const route = VueRouter.useRoute();

        const activeSection = ref(route?.query?.tab || 'hero');
        const setSection = (sec) => {
            activeSection.value = sec;
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };

        const loading = ref(true);
        const isSaving = ref(false);
        const settings = reactive({});

        // Logo Upload State
        const logoFile = ref(null);
        const logoPreview = ref(null);
        const isUploadingLogo = ref(false);
        const logoInput = ref(null);

        // Hero Background & Video Customization State
        const heroImageFile = ref(null);
        const heroImagePreview = ref(null);
        const isUploadingHeroImage = ref(false);
        const heroImageInput = ref(null);

        const fetchSettings = async () => {
            loading.value = true;
            try {
                const res = await apiClient.get('/settings');
                const list = res.data?.data || [];
                list.forEach(item => {
                    settings[item.setting_key] = item.setting_value;
                });
            } catch (err) {
                console.error("Error al cargar configuraciones:", err);
                if (err.response?.status === 403 || err.response?.status === 401) {
                    Swal.fire('Acceso denegado', 'Se requieren permisos de Super Administrador.', 'warning');
                    router.push('/login');
                }
            } finally {
                loading.value = false;
            }
        };

        const saveSettings = async () => {
            isSaving.value = true;
            try {
                await apiClient.put('/settings', { settings });
                window.dispatchEvent(new Event('settings-changed'));
                await Swal.fire({
                    title: '¡Configuración Guardada!',
                    text: 'Los parámetros institucionales fueron actualizados exitosamente en MySQL.',
                    icon: 'success',
                    confirmButtonColor: '#123B6D'
                });
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al guardar.', 'error');
            } finally {
                isSaving.value = false;
            }
        };

        // Logo Upload Handlers
        const onLogoFileSelected = (event) => {
            const file = event.target.files?.[0];
            if (!file) return;

            // Validate format
            const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp'];
            if (!allowed.includes(file.type)) {
                Swal.fire('Formato no válido', 'Solo se admiten archivos PNG, JPG, SVG o WEBP.', 'warning');
                return;
            }

            // Validate size (5MB)
            if (file.size > 5 * 1024 * 1024) {
                Swal.fire('Archivo muy pesado', 'El tamaño máximo permitido es de 5 MB.', 'warning');
                return;
            }

            logoFile.value = file;
            logoPreview.value = URL.createObjectURL(file);
        };

        const cancelLogoSelection = () => {
            logoFile.value = null;
            logoPreview.value = null;
            if (logoInput.value) {
                logoInput.value.value = '';
            }
        };

        const uploadLogo = async () => {
            if (!logoFile.value) return;

            isUploadingLogo.value = true;
            const formData = new FormData();
            formData.append('logo', logoFile.value);

            try {
                const res = await apiClient.post('/settings/logo', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });

                const newUrl = res.data?.data?.logo_url;
                if (newUrl) {
                    settings.logo_url = newUrl;
                }

                cancelLogoSelection();
                window.dispatchEvent(new Event('settings-changed'));

                await Swal.fire({
                    title: '¡Logotipo Actualizado!',
                    text: 'El nuevo logotipo institucional fue guardado y vinculado al repositorio.',
                    icon: 'success',
                    confirmButtonColor: '#123B6D'
                });
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'No fue posible subir el logotipo.', 'error');
            } finally {
                isUploadingLogo.value = false;
            }
        };

        // Hero Background & Video Handlers
        const onHeroImageSelected = (event) => {
            const file = event.target.files?.[0];
            if (!file) return;

            const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
            if (!allowed.includes(file.type)) {
                Swal.fire('Formato no válido', 'Solo se admiten archivos PNG, JPG o WEBP.', 'warning');
                return;
            }

            if (file.size > 10 * 1024 * 1024) {
                Swal.fire('Archivo muy pesado', 'El tamaño máximo permitido para el fondo es de 10 MB.', 'warning');
                return;
            }

            heroImageFile.value = file;
            heroImagePreview.value = URL.createObjectURL(file);
        };

        const cancelHeroImageSelection = () => {
            heroImageFile.value = null;
            heroImagePreview.value = null;
            if (heroImageInput.value) {
                heroImageInput.value.value = '';
            }
        };

        const uploadHeroImage = async () => {
            if (!heroImageFile.value) return;

            isUploadingHeroImage.value = true;
            const formData = new FormData();
            formData.append('image', heroImageFile.value);

            try {
                const res = await apiClient.post('/settings/hero-image', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });

                const newUrl = res.data?.data?.hero_bg_image_url || res.data?.data?.image_url;
                if (newUrl) {
                    settings.hero_bg_image_url = newUrl;
                    settings.hero_bg_type = 'image';
                }

                cancelHeroImageSelection();
                window.dispatchEvent(new Event('settings-changed'));

                await Swal.fire({
                    title: '¡Fondo Actualizado!',
                    text: 'La nueva imagen de fondo del Hero fue subida y activada con éxito.',
                    icon: 'success',
                    confirmButtonColor: '#123B6D'
                });
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'No fue posible subir la imagen de fondo.', 'error');
            } finally {
                isUploadingHeroImage.value = false;
            }
        };

        const removeHeroImage = () => {
            settings.hero_bg_type = 'default';
            settings.hero_bg_image_url = '';
            cancelHeroImageSelection();
            Swal.fire('Restablecido', 'Se restableció el fondo al degradado institucional por defecto. Guarda los cambios para confirmar.', 'info');
        };

        const formatEmbedUrl = (rawUrl, type = 'youtube') => {
            if (!rawUrl) return '';
            let url = rawUrl.trim();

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

        const onVideoUrlChange = () => {
            if (!settings.hero_video_url) return;
            const u = settings.hero_video_url.toLowerCase();
            if (u.includes('youtube.com') || u.includes('youtu.be')) {
                settings.hero_video_type = 'youtube';
            } else if (u.includes('vimeo.com')) {
                settings.hero_video_type = 'vimeo';
            } else if (u.includes('canva.com')) {
                settings.hero_video_type = 'canva';
            } else if (u.includes('prezi.com')) {
                settings.hero_video_type = 'prezi';
            }
        };

        const heroPreviewEmbedUrl = computed(() => {
            if (!settings.hero_video_url) return '';
            return formatEmbedUrl(settings.hero_video_url, settings.hero_video_type);
        });

        // Normative Documents Upload State
        const isUploadingDoc = reactive({
            policy: false,
            manual: false,
            procedure: false
        });

        const uploadNormativeDoc = async (event, type) => {
            const file = event.target.files?.[0];
            if (!file) return;

            if (file.type !== 'application/pdf') {
                Swal.fire('Formato Inválido', 'Solo se admiten documentos en formato PDF.', 'warning');
                event.target.value = '';
                return;
            }

            if (file.size > 25 * 1024 * 1024) {
                Swal.fire('Archivo muy pesado', 'El tamaño máximo permitido es de 25 MB.', 'warning');
                event.target.value = '';
                return;
            }

            isUploadingDoc[type] = true;
            const formData = new FormData();
            formData.append('document', file);
            formData.append('type', type);

            try {
                const res = await apiClient.post('/settings/document', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });

                const docUrl = res.data?.data?.url;
                if (docUrl) {
                    settings[`${type}_url`] = docUrl;
                }

                window.dispatchEvent(new Event('settings-changed'));

                await Swal.fire({
                    title: '¡Documento PDF Vinculado!',
                    text: 'El archivo oficial fue subido al servidor y vinculado exitosamente.',
                    icon: 'success',
                    confirmButtonColor: '#123B6D'
                });
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Error al subir el archivo.', 'error');
            } finally {
                isUploadingDoc[type] = false;
                event.target.value = '';
            }
        };

        onMounted(() => {
            fetchSettings();
        });

        return {
            loading,
            isSaving,
            settings,
            saveSettings,
            logoFile,
            logoPreview,
            isUploadingLogo,
            logoInput,
            onLogoFileSelected,
            cancelLogoSelection,
            uploadLogo,
            heroImageFile,
            heroImagePreview,
            isUploadingHeroImage,
            heroImageInput,
            onHeroImageSelected,
            cancelHeroImageSelection,
            uploadHeroImage,
            removeHeroImage,
            onVideoUrlChange,
            heroPreviewEmbedUrl,
            formatEmbedUrl,
            isUploadingDoc,
            uploadNormativeDoc,
            activeSection,
            setSection
        };
    },
    template: `
        <div class="settings-view py-4">
            <div class="container" style="max-width: 900px;">
                <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 pb-2 border-bottom gap-3">
                    <div>
                        <span class="badge bg-iah-primary px-3 py-1 mb-1">Super Administrador</span>
                        <h2 class="fw-bold mb-0">Configuración Institucional del Repositorio</h2>
                    </div>
                    <button @click="saveSettings()" :disabled="isSaving" class="btn btn-iah-primary rounded-pill px-4 fw-bold shadow-sm">
                        <i class="bi bi-save me-1"></i> Guardar Cambios
                    </button>
                </div>

                <div v-if="loading" class="text-center py-5">
                    <div class="spinner-border text-primary" role="status"></div>
                </div>

                <div v-else>
                    <!-- PESTAÑAS DE CONFIGURACIÓN MODERNA -->
                    <div class="d-flex overflow-auto mb-4 pb-2">
                        <ul class="nav nav-pills gap-2 p-2 bg-white rounded-pill shadow-sm border w-auto d-inline-flex flex-nowrap">
                            <li class="nav-item">
                                <button
                                    type="button"
                                    class="nav-link rounded-pill fw-semibold text-nowrap"
                                    :class="{ 'active bg-primary text-white shadow-sm': activeSection === 'hero' }"
                                    @click="setSection('hero')"
                                >
                                    <i class="bi bi-aspect-ratio me-1"></i> Banner Hero y Video
                                    <span class="badge bg-warning text-dark ms-1">NUEVO</span>
                                </button>
                            </li>
                            <li class="nav-item">
                                <button
                                    type="button"
                                    class="nav-link rounded-pill fw-semibold text-nowrap"
                                    :class="{ 'active bg-iah-primary text-white shadow-sm': activeSection === 'logo' }"
                                    @click="setSection('logo')"
                                >
                                    <i class="bi bi-image me-1"></i> Logotipo Oficial
                                </button>
                            </li>
                            <li class="nav-item">
                                <button
                                    type="button"
                                    class="nav-link rounded-pill fw-semibold text-nowrap"
                                    :class="{ 'active bg-iah-primary text-white shadow-sm': activeSection === 'normative' }"
                                    @click="setSection('normative')"
                                >
                                    <i class="bi bi-link-45deg me-1"></i> Enlaces Normativos
                                </button>
                            </li>
                            <li class="nav-item">
                                <button
                                    type="button"
                                    class="nav-link rounded-pill fw-semibold text-nowrap"
                                    :class="{ 'active bg-iah-primary text-white shadow-sm': activeSection === 'identity' }"
                                    @click="setSection('identity')"
                                >
                                    <i class="bi bi-building me-1"></i> Identidad
                                </button>
                            </li>
                            <li class="nav-item">
                                <button
                                    type="button"
                                    class="nav-link rounded-pill fw-semibold text-nowrap"
                                    :class="{ 'active bg-iah-primary text-white shadow-sm': activeSection === 'colors' }"
                                    @click="setSection('colors')"
                                >
                                    <i class="bi bi-palette me-1"></i> Colores
                                </button>
                            </li>
                            <li class="nav-item">
                                <button
                                    type="button"
                                    class="nav-link rounded-pill fw-semibold text-nowrap"
                                    :class="{ 'active bg-iah-primary text-white shadow-sm': activeSection === 'contact' }"
                                    @click="setSection('contact')"
                                >
                                    <i class="bi bi-envelope me-1"></i> Contacto
                                </button>
                            </li>
                            <li class="nav-item">
                                <button
                                    type="button"
                                    class="nav-link rounded-pill fw-semibold text-nowrap"
                                    :class="{ 'active bg-secondary text-white shadow-sm': activeSection === 'all' }"
                                    @click="setSection('all')"
                                >
                                    <i class="bi bi-view-list me-1"></i> Ver Todas
                                </button>
                            </li>
                        </ul>
                    </div>

                    <form @submit.prevent="saveSettings()">
                        <!-- CARGA Y GESTIÓN DEL LOGOTIPO INSTITUCIONAL -->
                        <div id="section-logo" class="card p-4 border-0 shadow-sm rounded-4 mb-4 bg-white" v-show="activeSection === 'logo' || activeSection === 'all'">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <h5 class="fw-bold text-iah-primary mb-0">
                                <i class="bi bi-image-fill me-2"></i> Logotipo Institucional Oficial
                            </h5>
                            <span class="badge bg-light text-dark border">Formatos: PNG, JPG, SVG, WEBP</span>
                        </div>

                        <div class="row g-4 align-items-center">
                            <!-- Visualizador del Logo -->
                            <div class="col-md-4 text-center">
                                <div class="p-3 border rounded-4 bg-light d-inline-flex flex-column align-items-center justify-content-center shadow-sm w-100" style="min-height: 190px;">
                                    <img
                                        :src="logoPreview || settings.logo_url || '/repositorio/public/assets/img/logo-ies-alto-huallaga.svg'"
                                        alt="Logotipo IES Alto Huallaga"
                                        class="img-fluid rounded-3 mb-2"
                                        style="max-height: 120px; max-width: 100%; object-fit: contain;"
                                        @error="$event.target.src = '/repositorio/public/assets/img/logo-ies-alto-huallaga.svg'"
                                    >
                                    <span class="badge bg-iah-primary px-3 py-1 small">
                                        {{ logoPreview ? 'Archivo Seleccionado' : 'Logotipo Activo' }}
                                    </span>
                                </div>
                            </div>

                            <!-- Selector de Archivo y Botones de Acción -->
                            <div class="col-md-8">
                                <p class="small text-muted mb-3">
                                    Carga el emblema o sello gráfico representativo del Instituto de Educación Superior Público "Alto Huallaga". Esta imagen se exhibirá en la barra de navegación superior, los metadatos institucionales y las portadas exportables.
                                </p>

                                <div class="mb-3">
                                    <label class="form-label small fw-semibold">Seleccionar archivo de imagen (Máximo 5 MB)</label>
                                    <input
                                        type="file"
                                        ref="logoInput"
                                        @change="onLogoFileSelected($event)"
                                        accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/webp"
                                        class="form-control"
                                    >
                                </div>

                                <div class="d-flex flex-wrap gap-2 align-items-center">
                                    <button
                                        type="button"
                                        :disabled="!logoFile || isUploadingLogo"
                                        @click="uploadLogo()"
                                        class="btn btn-iah-primary rounded-pill px-4 fw-bold shadow-sm"
                                    >
                                        <span v-if="isUploadingLogo" class="spinner-border spinner-border-sm me-1"></span>
                                        <i v-else class="bi bi-cloud-arrow-up-fill me-1"></i>
                                        Subir y Guardar Logotipo
                                    </button>

                                    <button
                                        v-if="logoFile"
                                        type="button"
                                        @click="cancelLogoSelection()"
                                        class="btn btn-outline-secondary rounded-pill px-3"
                                    >
                                        Cancelar
                                    </button>
                                </div>

                                <div class="mt-3 pt-2 border-top">
                                    <label class="form-label small fw-semibold text-muted mb-1">Ruta o URL del recurso:</label>
                                    <input type="text" v-model="settings.logo_url" class="form-control form-control-sm font-monospace text-muted" placeholder="/assets/img/...">
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- PERSONALIZACIÓN DEL BANNER HERO (PORTADA PRINCIPAL) -->
                    <div id="section-hero" class="card p-4 border-0 shadow-sm rounded-4 mb-4 bg-white border-start border-4 border-primary" v-show="activeSection === 'hero' || activeSection === 'all'">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h5 class="fw-bold text-iah-primary mb-1">
                                    <i class="bi bi-aspect-ratio me-2"></i> Personalización del Banner Hero (Portada Principal)
                                </h5>
                                <p class="text-muted small mb-0">
                                    Configura la imagen de fondo con filtro de contraste, y vincula videos o presentaciones interactivas de YouTube, Vimeo, Canva, Prezi u otros.
                                </p>
                            </div>
                            <span class="badge bg-primary bg-opacity-10 text-primary border px-3 py-2 fw-semibold">
                                <i class="bi bi-magic me-1"></i> Experiencia Visual
                            </span>
                        </div>

                        <!-- 1. FONDO DEL BANNER HERO -->
                        <div class="p-3 border rounded-3 mb-4 bg-light">
                            <h6 class="fw-bold text-dark mb-3">
                                <i class="bi bi-image me-1 text-primary"></i> 1. Tipo de Fondo de Portada
                            </h6>

                            <div class="row g-3 mb-3">
                                <div class="col-md-6">
                                    <div class="form-check p-3 bg-white border rounded-3 h-100 shadow-sm">
                                        <input class="form-check-input ms-0 me-2" type="radio" name="heroBgType" id="heroBgDefault" value="default" v-model="settings.hero_bg_type">
                                        <label class="form-check-label w-100 cursor-pointer" for="heroBgDefault">
                                            <span class="fw-bold d-block text-dark mb-1">
                                                <i class="bi bi-circle-fill text-primary me-1"></i> Degradado Azul Institucional (Por Defecto)
                                            </span>
                                            <span class="small text-muted d-block">
                                                Elegante degradado radial con colores institucionales oficiales del IES Alto Huallaga.
                                            </span>
                                        </label>
                                    </div>
                                </div>

                                <div class="col-md-6">
                                    <div class="form-check p-3 bg-white border rounded-3 h-100 shadow-sm">
                                        <input class="form-check-input ms-0 me-2" type="radio" name="heroBgType" id="heroBgImage" value="image" v-model="settings.hero_bg_type">
                                        <label class="form-check-label w-100 cursor-pointer" for="heroBgImage">
                                            <span class="fw-bold d-block text-dark mb-1">
                                                <i class="bi bi-card-image text-success me-1"></i> Imagen de Fondo Personalizada
                                            </span>
                                            <span class="small text-muted d-block">
                                                Fotografía de las instalaciones, campus, laboratorio o banner institucional con capa de contraste.
                                            </span>
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <!-- SECCIÓN DE CARGA DE IMAGEN (VISIBLE SI SELECCIONA IMAGEN) -->
                            <div v-if="settings.hero_bg_type === 'image'" class="p-3 bg-white border rounded-3 shadow-sm mb-2">
                                <div class="row g-4 align-items-center">
                                    <!-- Preview de la imagen de fondo con capa de contraste -->
                                    <div class="col-md-5">
                                        <div class="position-relative rounded-3 overflow-hidden shadow border text-center p-4 d-flex flex-column align-items-center justify-content-center"
                                             :style="{
                                                 backgroundImage: 'url(' + (heroImagePreview || settings.hero_bg_image_url || '/repositorio/public/assets/img/hero-bg.jpg') + ')',
                                                 backgroundSize: 'cover',
                                                 backgroundPosition: 'center',
                                                 minHeight: '190px'
                                             }">
                                            <!-- Capa de oscurecimiento en tiempo real -->
                                            <div class="position-absolute top-0 start-0 w-100 h-100"
                                                 :style="{ background: 'rgba(9, 39, 68, ' + (settings.hero_overlay_opacity || '0.65') + ')' }">
                                            </div>
                                            
                                            <!-- Texto institucional de demostración en tiempo real -->
                                            <div class="position-relative text-white z-1 px-2">
                                                <span class="badge bg-warning text-dark px-2 py-1 mb-2 small fw-bold">
                                                    Vista Previa de Contraste
                                                </span>
                                                <div class="fw-bold small lh-sm">
                                                    {{ settings.hero_title || 'Repositorio Institucional' }}
                                                </div>
                                                <span class="badge bg-dark bg-opacity-75 mt-2 small font-monospace">
                                                    Oscurecimiento: {{ Math.round((settings.hero_overlay_opacity || 0.65) * 100) }}%
                                                </span>
                                            </div>
                                        </div>
                                        <div class="text-center mt-2">
                                            <span class="badge bg-light text-muted border small">
                                                {{ heroImagePreview ? 'Nueva imagen lista para subir' : (settings.hero_bg_image_url ? 'Imagen de fondo activa' : 'Sin imagen cargada') }}
                                            </span>
                                        </div>
                                    </div>

                                    <!-- Controles de subida y opacidad -->
                                    <div class="col-md-7">
                                        <label class="form-label small fw-semibold">Seleccionar imagen fotográfica (JPG, PNG, WEBP — Máx. 10 MB)</label>
                                        <input
                                            type="file"
                                            ref="heroImageInput"
                                            @change="onHeroImageSelected($event)"
                                            accept="image/png, image/jpeg, image/jpg, image/webp"
                                            class="form-control mb-3"
                                        >

                                        <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
                                            <button
                                                type="button"
                                                :disabled="!heroImageFile || isUploadingHeroImage"
                                                @click="uploadHeroImage()"
                                                class="btn btn-primary rounded-pill px-4 fw-bold shadow-sm"
                                            >
                                                <span v-if="isUploadingHeroImage" class="spinner-border spinner-border-sm me-1"></span>
                                                <i v-else class="bi bi-cloud-arrow-up-fill me-1"></i> Subir Imagen de Fondo
                                            </button>

                                            <button
                                                v-if="heroImageFile"
                                                type="button"
                                                @click="cancelHeroImageSelection()"
                                                class="btn btn-outline-secondary rounded-pill px-3"
                                            >
                                                Cancelar
                                            </button>

                                            <button
                                                v-if="settings.hero_bg_image_url"
                                                type="button"
                                                @click="removeHeroImage()"
                                                class="btn btn-outline-danger rounded-pill px-3"
                                                title="Quitar imagen y volver al degradado"
                                            >
                                                <i class="bi bi-trash me-1"></i> Quitar Fondo
                                            </button>
                                        </div>

                                        <!-- Slider de Opacidad / Contraste -->
                                        <div class="mt-3 pt-3 border-top">
                                            <div class="d-flex justify-content-between align-items-center mb-1">
                                                <label class="form-label small fw-semibold mb-0">
                                                    <i class="bi bi-brightness-medium me-1"></i> Nivel de Oscurecimiento / Contraste del Fondo
                                                </label>
                                                <span class="badge bg-iah-primary fw-bold">
                                                    {{ Math.round((settings.hero_overlay_opacity || 0.65) * 100) }}%
                                                </span>
                                            </div>
                                            <input
                                                type="range"
                                                class="form-range"
                                                min="0.10"
                                                max="0.95"
                                                step="0.05"
                                                v-model="settings.hero_overlay_opacity"
                                            >
                                            <div class="d-flex justify-content-between text-muted" style="font-size: 0.75rem;">
                                                <span>Claro (10%)</span>
                                                <span>Equilibrado (65%)</span>
                                                <span>Oscuro / Alto Contraste (95%)</span>
                                            </div>
                                        </div>

                                        <div class="mt-3">
                                            <label class="form-label small fw-semibold text-muted mb-1">Ruta o URL directa de la imagen:</label>
                                            <input type="text" v-model="settings.hero_bg_image_url" class="form-control form-control-sm font-monospace text-muted" placeholder="/repositorio/public/assets/img/...">
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- 2. VIDEO / PRESENTACIÓN MULTIMEDIA (YOUTUBE, VIMEO, CANVA, PREZI, ETC.) -->
                        <div class="p-3 border rounded-3 mb-4 bg-light">
                            <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                                <div>
                                    <h6 class="fw-bold text-dark mb-0">
                                        <i class="bi bi-play-circle-fill me-1 text-danger"></i> 2. Video o Presentación Interactiva (YouTube, Vimeo, Canva, Prezi)
                                    </h6>
                                    <span class="small text-muted">
                                        Incrusta contenido multimedia enriquecido para presentar el instituto, proyectos destacados o guías.
                                    </span>
                                </div>
                                <div class="form-check form-switch mb-0">
                                    <input class="form-check-input" type="checkbox" role="switch" id="heroVideoSwitch" v-model="settings.hero_video_enabled" true-value="1" false-value="0">
                                    <label class="form-check-label small fw-bold" for="heroVideoSwitch">
                                        {{ settings.hero_video_enabled === '1' ? 'Habilitado en Portada' : 'Deshabilitado' }}
                                    </label>
                                </div>
                            </div>

                            <div v-if="settings.hero_video_enabled === '1'" class="p-3 bg-white border rounded-3 shadow-sm">
                                <div class="row g-3 mb-3">
                                    <!-- Plataforma -->
                                    <div class="col-md-4">
                                        <label class="form-label small fw-semibold">Plataforma Multimedia</label>
                                        <select v-model="settings.hero_video_type" class="form-select form-select-sm">
                                            <option value="youtube">YouTube (Video / Canal institucional)</option>
                                            <option value="vimeo">Vimeo (Video HD)</option>
                                            <option value="canva">Canva (Presentación interactiva)</option>
                                            <option value="prezi">Prezi (Presentación dinámica)</option>
                                            <option value="custom">Otro / Código Iframe personalizado</option>
                                        </select>
                                    </div>

                                    <!-- Modo de Exhibición / Layout -->
                                    <div class="col-md-4">
                                        <label class="form-label small fw-semibold">Modo de Exhibición (Diseño)</label>
                                        <select v-model="settings.hero_layout" class="form-select form-select-sm">
                                            <option value="split">Diseño Dividido (Split: Texto + Reproductor en Hero)</option>
                                            <option value="modal">Botón Interactivo (Abre Video en Pop-up Modal)</option>
                                            <option value="classic">Portada Clásica (Solo Buscador)</option>
                                        </select>
                                    </div>

                                    <!-- Título del Recurso -->
                                    <div class="col-md-4">
                                        <label class="form-label small fw-semibold">Título del Recurso Multimedia</label>
                                        <input type="text" v-model="settings.hero_video_title" class="form-control form-control-sm" placeholder="Ej. Video Institucional IES Alto Huallaga">
                                    </div>
                                </div>

                                <!-- URL o código iframe -->
                                <div class="mb-3">
                                    <div class="d-flex justify-content-between align-items-center mb-1">
                                        <label class="form-label small fw-semibold mb-0">
                                            URL o Código Embed del Video / Presentación:
                                        </label>
                                        <div class="d-flex gap-1">
                                            <span class="badge bg-danger-subtle text-danger border small" v-if="settings.hero_video_type === 'youtube'">
                                                <i class="bi bi-youtube me-1"></i> YouTube
                                            </span>
                                            <span class="badge bg-info-subtle text-info border small" v-else-if="settings.hero_video_type === 'vimeo'">
                                                <i class="bi bi-vimeo me-1"></i> Vimeo
                                            </span>
                                            <span class="badge bg-primary-subtle text-primary border small" v-else-if="settings.hero_video_type === 'canva'">
                                                <i class="bi bi-palette me-1"></i> Canva
                                            </span>
                                            <span class="badge bg-warning-subtle text-warning border small" v-else-if="settings.hero_video_type === 'prezi'">
                                                <i class="bi bi-easel me-1"></i> Prezi
                                            </span>
                                        </div>
                                    </div>
                                    <div class="input-group">
                                        <span class="input-group-text bg-light text-muted">
                                            <i class="bi bi-link-45deg"></i>
                                        </span>
                                        <input
                                            type="text"
                                            v-model="settings.hero_video_url"
                                            @input="onVideoUrlChange()"
                                            class="form-control font-monospace"
                                            placeholder="https://www.youtube.com/watch?v=... o https://vimeo.com/... o enlace Canva/Prezi o <iframe ...>"
                                        >
                                    </div>
                                    <div class="form-text small text-muted">
                                        Detecta automáticamente enlaces directos de <strong>YouTube</strong> (ej. <code>youtu.be/ID</code>), <strong>Vimeo</strong>, presentaciones de <strong>Canva</strong>, <strong>Prezi</strong> o fragmentos <code>&lt;iframe src="..."&gt;</code>.
                                    </div>
                                </div>

                                <!-- PREVIEW EN VIVO DEL REPRODUCTOR / PRESENTACIÓN -->
                                <div v-if="heroPreviewEmbedUrl" class="mt-3 pt-3 border-top">
                                    <label class="form-label small fw-bold text-dark d-flex align-items-center gap-2 mb-2">
                                        <i class="bi bi-badge-hd text-primary"></i> Vista Previa del Reproductor Embebido:
                                        <span class="badge bg-success-subtle text-success border small fw-normal">Enlace Validado</span>
                                    </label>
                                    <div class="ratio ratio-16x9 rounded-3 overflow-hidden shadow-sm border bg-dark" style="max-height: 380px;">
                                        <iframe
                                            :src="heroPreviewEmbedUrl"
                                            :title="settings.hero_video_title || 'Vista Previa Multimedia'"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                            allowfullscreen
                                            loading="lazy"
                                        ></iframe>
                                    </div>
                                </div>
                                <div v-else-if="settings.hero_video_url" class="alert alert-warning py-2 px-3 small mt-2 mb-0">
                                    <i class="bi bi-exclamation-triangle-fill me-1"></i>
                                    Ingresa una URL válida de YouTube, Vimeo, Canva o Prezi para generar la vista previa embebida.
                                </div>
                            </div>
                        </div>

                        <!-- 3. TEXTOS INSTITUCIONALES DEL HERO -->
                        <div class="p-3 border rounded-3 bg-light">
                            <h6 class="fw-bold text-dark mb-3">
                                <i class="bi bi-fonts me-1 text-primary"></i> 3. Textos Principales del Hero
                            </h6>

                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Insignia / Badge Superior</label>
                                <input type="text" v-model="settings.hero_badge_text" class="form-control form-control-sm" placeholder="Plataforma Académica Oficial — IES Alto Huallaga (Tocache)">
                            </div>

                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Título Principal del Hero</label>
                                <input type="text" v-model="settings.hero_title" class="form-control" placeholder="Repositorio Institucional de Proyectos de Innovación...">
                            </div>

                            <div>
                                <label class="form-label small fw-semibold">Subtítulo Descriptivo</label>
                                <textarea v-model="settings.hero_subtitle" rows="2" class="form-control form-control-sm" placeholder="Preservación, difusión y consulta abierta..."></textarea>
                            </div>
                        </div>
                    </div>

                    <!-- GESTIÓN DE OPCIONES NORMATIVAS Y ENLACES (POLÍTICA, MANUAL, PROCEDIMIENTO, ESTADÍSTICAS) -->
                    <div id="section-normative" class="card p-4 border-0 shadow-sm rounded-4 mb-4 bg-white" v-show="activeSection === 'normative' || activeSection === 'all'">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h5 class="fw-bold text-iah-primary mb-1">
                                    <i class="bi bi-link-45deg me-1"></i> Opciones de Cabecera: Documentos y Enlaces Normativos
                                </h5>
                                <p class="text-muted small mb-0">
                                    Gestiona los accesos directos de la barra institucional superior (Política, Manual, Procedimiento y Estadísticas) inspirados en estándares universitarios.
                                </p>
                            </div>
                            <span class="badge bg-iah-primary bg-opacity-10 text-iah-primary border px-3 py-2 fw-semibold">Gestión SuperAdmin</span>
                        </div>

                        <!-- 1. POLÍTICA DEL REPOSITORIO -->
                        <div class="p-3 border rounded-3 mb-3 bg-light">
                            <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                <div class="d-flex align-items-center gap-2">
                                    <i class="bi bi-shield-check text-warning fs-5"></i>
                                    <span class="fw-bold text-dark">1. Política del Repositorio</span>
                                </div>
                                <div class="form-check form-switch mb-0">
                                    <input class="form-check-input" type="checkbox" role="switch" id="policyEnabledSwitch" v-model="settings.policy_enabled" true-value="1" false-value="0">
                                    <label class="form-check-label small fw-semibold" for="policyEnabledSwitch">
                                        {{ settings.policy_enabled === '1' ? 'Visible en Cabecera' : 'Oculto' }}
                                    </label>
                                </div>
                            </div>

                            <div class="row g-2 mb-2">
                                <div class="col-md-5">
                                    <label class="form-label small fw-semibold text-muted mb-1">Título del Enlace</label>
                                    <input type="text" v-model="settings.policy_title" class="form-control form-control-sm" placeholder="Política del Repositorio">
                                </div>
                                <div class="col-md-7">
                                    <label class="form-label small fw-semibold text-muted mb-1">Ruta o URL del Documento Oficial</label>
                                    <div class="input-group input-group-sm">
                                        <input type="text" v-model="settings.policy_url" class="form-control font-monospace" placeholder="/politica o URL de PDF">
                                        <label class="btn btn-outline-primary mb-0" :class="{ 'disabled': isUploadingDoc.policy }">
                                            <span v-if="isUploadingDoc.policy" class="spinner-border spinner-border-sm me-1"></span>
                                            <i v-else class="bi bi-upload me-1"></i> Subir PDF
                                            <input type="file" accept="application/pdf" class="d-none" @change="uploadNormativeDoc($event, 'policy')">
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label class="form-label small fw-semibold text-muted mb-1">Resumen del Contenido Normativo</label>
                                <textarea v-model="settings.policy_content" rows="2" class="form-control form-control-sm" placeholder="Resumen o principios de acceso abierto y propiedad intelectual..."></textarea>
                            </div>
                        </div>

                        <!-- 2. MANUAL DE USUARIO -->
                        <div class="p-3 border rounded-3 mb-3 bg-light">
                            <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                <div class="d-flex align-items-center gap-2">
                                    <i class="bi bi-book text-info fs-5"></i>
                                    <span class="fw-bold text-dark">2. Manual de Usuario y Guía de Depósito</span>
                                </div>
                                <div class="form-check form-switch mb-0">
                                    <input class="form-check-input" type="checkbox" role="switch" id="manualEnabledSwitch" v-model="settings.manual_enabled" true-value="1" false-value="0">
                                    <label class="form-check-label small fw-semibold" for="manualEnabledSwitch">
                                        {{ settings.manual_enabled === '1' ? 'Visible en Cabecera' : 'Oculto' }}
                                    </label>
                                </div>
                            </div>

                            <div class="row g-2 mb-2">
                                <div class="col-md-5">
                                    <label class="form-label small fw-semibold text-muted mb-1">Título del Enlace</label>
                                    <input type="text" v-model="settings.manual_title" class="form-control form-control-sm" placeholder="Manual de Usuario">
                                </div>
                                <div class="col-md-7">
                                    <label class="form-label small fw-semibold text-muted mb-1">Ruta o URL del Manual</label>
                                    <div class="input-group input-group-sm">
                                        <input type="text" v-model="settings.manual_url" class="form-control font-monospace" placeholder="/manual o URL de PDF">
                                        <label class="btn btn-outline-primary mb-0" :class="{ 'disabled': isUploadingDoc.manual }">
                                            <span v-if="isUploadingDoc.manual" class="spinner-border spinner-border-sm me-1"></span>
                                            <i v-else class="bi bi-upload me-1"></i> Subir PDF
                                            <input type="file" accept="application/pdf" class="d-none" @change="uploadNormativeDoc($event, 'manual')">
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label class="form-label small fw-semibold text-muted mb-1">Resumen del Manual</label>
                                <textarea v-model="settings.manual_content" rows="2" class="form-control form-control-sm" placeholder="Instructivo paso a paso para registro y evaluación..."></textarea>
                            </div>
                        </div>

                        <!-- 3. PROCEDIMIENTO DEL REPOSITORIO -->
                        <div class="p-3 border rounded-3 mb-3 bg-light">
                            <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                <div class="d-flex align-items-center gap-2">
                                    <i class="bi bi-diagram-3 text-success fs-5"></i>
                                    <span class="fw-bold text-dark">3. Procedimiento del Repositorio</span>
                                </div>
                                <div class="form-check form-switch mb-0">
                                    <input class="form-check-input" type="checkbox" role="switch" id="procedureEnabledSwitch" v-model="settings.procedure_enabled" true-value="1" false-value="0">
                                    <label class="form-check-label small fw-semibold" for="procedureEnabledSwitch">
                                        {{ settings.procedure_enabled === '1' ? 'Visible en Cabecera' : 'Oculto' }}
                                    </label>
                                </div>
                            </div>

                            <div class="row g-2 mb-2">
                                <div class="col-md-5">
                                    <label class="form-label small fw-semibold text-muted mb-1">Título del Enlace</label>
                                    <input type="text" v-model="settings.procedure_title" class="form-control form-control-sm" placeholder="Procedimiento Repositorio">
                                </div>
                                <div class="col-md-7">
                                    <label class="form-label small fw-semibold text-muted mb-1">Ruta o URL de la Directiva</label>
                                    <div class="input-group input-group-sm">
                                        <input type="text" v-model="settings.procedure_url" class="form-control font-monospace" placeholder="/procedimiento o URL de PDF">
                                        <label class="btn btn-outline-primary mb-0" :class="{ 'disabled': isUploadingDoc.procedure }">
                                            <span v-if="isUploadingDoc.procedure" class="spinner-border spinner-border-sm me-1"></span>
                                            <i v-else class="bi bi-upload me-1"></i> Subir PDF
                                            <input type="file" accept="application/pdf" class="d-none" @change="uploadNormativeDoc($event, 'procedure')">
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label class="form-label small fw-semibold text-muted mb-1">Resumen del Procedimiento</label>
                                <textarea v-model="settings.procedure_content" rows="2" class="form-control form-control-sm" placeholder="Flujo de 5 etapas para presentación y aprobación..."></textarea>
                            </div>
                        </div>

                        <!-- 4. ESTADÍSTICAS DEL REPOSITORIO -->
                        <div class="p-3 border rounded-3 bg-light">
                            <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                                <div class="d-flex align-items-center gap-2">
                                    <i class="bi bi-graph-up text-danger fs-5"></i>
                                    <span class="fw-bold text-dark">4. Estadísticas del Repositorio</span>
                                </div>
                                <div class="form-check form-switch mb-0">
                                    <input class="form-check-input" type="checkbox" role="switch" id="statsEnabledSwitch" v-model="settings.statistics_enabled" true-value="1" false-value="0">
                                    <label class="form-check-label small fw-semibold" for="statsEnabledSwitch">
                                        {{ settings.statistics_enabled === '1' ? 'Visible en Cabecera' : 'Oculto' }}
                                    </label>
                                </div>
                            </div>

                            <div class="row g-2">
                                <div class="col-md-5">
                                    <label class="form-label small fw-semibold text-muted mb-1">Título del Enlace</label>
                                    <input type="text" v-model="settings.statistics_title" class="form-control form-control-sm" placeholder="Estadísticas">
                                </div>
                                <div class="col-md-7">
                                    <label class="form-label small fw-semibold text-muted mb-1">Ruta o URL del Portal de Métricas</label>
                                    <input type="text" v-model="settings.statistics_url" class="form-control form-control-sm font-monospace" placeholder="/estadisticas">
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- IDENTIDAD INSTITUCIONAL -->
                    <div id="section-identity" class="card p-4 border-0 shadow-sm rounded-4 mb-4 bg-white" v-show="activeSection === 'identity' || activeSection === 'all'">
                        <h5 class="fw-bold text-iah-primary mb-3">
                            <i class="bi bi-building me-1"></i> Identidad Institucional
                        </h5>

                        <div class="mb-3">
                            <label class="form-label fw-semibold">Nombre Oficial de la Institución</label>
                            <input type="text" v-model="settings.institution_name" class="form-control" required>
                        </div>

                        <div class="row g-3 mb-3">
                            <div class="col-md-6">
                                <label class="form-label fw-semibold">Nombre Corto / Acrónimo</label>
                                <input type="text" v-model="settings.institution_short_name" class="form-control" required>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label fw-semibold">Ubicación Geográfica</label>
                                <input type="text" v-model="settings.institution_location" class="form-control" required>
                            </div>
                        </div>

                        <div class="mb-3">
                            <label class="form-label fw-semibold">Título del Repositorio</label>
                            <input type="text" v-model="settings.repository_title" class="form-control" required>
                        </div>

                        <div class="mb-3">
                            <label class="form-label fw-semibold">
                                <i class="bi bi-geo-alt text-danger me-1"></i> Dirección Física de la Sede Central (Pie de Página)
                            </label>
                            <input type="text" v-model="settings.contact_address" class="form-control" placeholder="Ej: Av. Fernando Belaúnde Terry Km 4.8, Sector Pucayacu, Tocache, San Martín, Perú">
                            <div class="form-text small text-muted">Esta dirección se muestra dinámicamente en el pie de página institucional del repositorio.</div>
                        </div>

                        <div class="mb-3">
                            <label class="form-label fw-semibold">
                                <i class="bi bi-c-circle text-primary me-1"></i> Texto de Derechos Reservados / Copyright (Pie de Página)
                            </label>
                            <input type="text" v-model="settings.footer_copyright" class="form-control" placeholder="Ej: © {year} Instituto de Educación Superior Público &quot;Alto Huallaga&quot; — Todos los derechos reservados. Plataforma de Repositorio Institucional.">
                            <div class="form-text small text-muted">Usa <code>{year}</code> para que el año se actualice automáticamente en el pie de página.</div>
                        </div>
                    </div>

                    <!-- COLORES E IDENTIDAD VISUAL -->
                    <div id="section-colors" class="card p-4 border-0 shadow-sm rounded-4 mb-4 bg-white" v-show="activeSection === 'colors' || activeSection === 'all'">
                        <h5 class="fw-bold text-iah-primary mb-3">
                            <i class="bi bi-palette me-1"></i> Paleta de Colores y Apariencia
                        </h5>

                        <div class="row g-3 mb-3">
                            <div class="col-md-4">
                                <label class="form-label small fw-semibold">Azul Institucional</label>
                                <div class="input-group">
                                    <input type="color" v-model="settings.color_primary" class="form-control form-control-color">
                                    <input type="text" v-model="settings.color_primary" class="form-control font-monospace">
                                </div>
                            </div>
                            <div class="col-md-4">
                                <label class="form-label small fw-semibold">Azul Oscuro</label>
                                <div class="input-group">
                                    <input type="color" v-model="settings.color_dark" class="form-control form-control-color">
                                    <input type="text" v-model="settings.color_dark" class="form-control font-monospace">
                                </div>
                            </div>
                            <div class="col-md-4">
                                <label class="form-label small fw-semibold">Granate Distintivo</label>
                                <div class="input-group">
                                    <input type="color" v-model="settings.color_garnet" class="form-control form-control-color">
                                    <input type="text" v-model="settings.color_garnet" class="form-control font-monospace">
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- CONTACTO Y PARÁMETROS -->
                    <div id="section-contact" class="card p-4 border-0 shadow-sm rounded-4 mb-4 bg-white" v-show="activeSection === 'contact' || activeSection === 'all'">
                        <h5 class="fw-bold text-iah-primary mb-3">
                            <i class="bi bi-envelope me-1"></i> Contacto y Parámetros del Repositorio
                        </h5>

                        <div class="row g-3 mb-3">
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Correo de Mesa de Partes</label>
                                <input type="email" v-model="settings.contact_email" class="form-control">
                            </div>
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Teléfono Institucional</label>
                                <input type="text" v-model="settings.contact_phone" class="form-control">
                            </div>
                        </div>

                        <div class="mb-3">
                            <label class="form-label small fw-semibold">Dirección Sede Central</label>
                            <input type="text" v-model="settings.contact_address" class="form-control">
                        </div>

                        <div class="row g-3">
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Prefijo Identificador Handle</label>
                                <input type="text" v-model="settings.handle_prefix" class="form-control font-monospace">
                            </div>
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Tamaño Máximo Archivos (MB)</label>
                                <input type="number" v-model="settings.max_file_size_mb" class="form-control">
                            </div>
                        </div>
                    </div>

                    <div class="text-end mb-5">
                        <button type="submit" :disabled="isSaving" class="btn btn-iah-primary btn-lg rounded-pill px-5 fw-bold shadow">
                            <i class="bi bi-save me-1"></i> Guardar Configuración en MySQL
                        </button>
                    </div>
                </form>
                </div>
            </div>
        </div>
    `
};
