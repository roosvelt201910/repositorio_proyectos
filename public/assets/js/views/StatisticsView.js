import apiClient, { API_BASE } from '../api.js';

export default {
    name: 'StatisticsView',
    setup() {
        const { ref, onMounted, nextTick, inject } = Vue;
        const publicSettings = inject('publicSettings', ref({}));

        const loading = ref(true);
        const chartType = ref('bar'); // 'bar' | 'doughnut'
        const counters = ref({
            total_projects: 0,
            total_authors: 0,
            total_programs: 0,
            total_communities: 0,
            total_collections: 0,
            total_documents: 0,
            total_views: 0,
            total_downloads: 0
        });
        const byProgram = ref([]);
        const byYear = ref([]);
        const topKeywords = ref([]);

        const chartCanvas = ref(null);
        let chartInstance = null;

        const fetchStatistics = async () => {
            loading.value = true;
            try {
                const res = await apiClient.get('/dashboard/public');
                const data = res.data?.data || {};
                counters.value = data.counters || counters.value;
                byProgram.value = data.by_program || [];
                byYear.value = data.by_year || [];
                topKeywords.value = data.top_keywords || [];
            } catch (err) {
                console.error("Error al cargar estadísticas públicas:", err);
            } finally {
                loading.value = false;
            }

            // Ensure DOM is fully updated before drawing canvas
            await nextTick();
            setTimeout(() => {
                renderChart();
            }, 50);
        };

        const setChartType = (type) => {
            chartType.value = type;
            nextTick(() => {
                renderChart();
            });
        };

        const renderChart = () => {
            if (!chartCanvas.value || !window.Chart) return;

            if (chartInstance) {
                chartInstance.destroy();
                chartInstance = null;
            }

            const ctx = chartCanvas.value.getContext('2d');
            const labels = byProgram.value.map(p => p.program_code ? `${p.program_code} - ${p.program_name}` : p.program_name);
            const shortLabels = byProgram.value.map(p => p.program_code || p.program_name);
            const counts = byProgram.value.map(p => parseInt(p.count ?? p.project_count ?? 0, 10));

            const palette = [
                '#123B6D',
                '#841F3D',
                '#198754',
                '#0dcaf0',
                '#ffc107',
                '#6f42c1',
                '#fd7e14'
            ];

            if (chartType.value === 'doughnut') {
                chartInstance = new Chart(ctx, {
                    type: 'doughnut',
                    data: {
                        labels: labels.length ? labels : ['Sin proyectos'],
                        datasets: [{
                            data: counts.length ? counts : [0],
                            backgroundColor: palette,
                            borderWidth: 2,
                            borderColor: '#ffffff'
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: { boxWidth: 14, font: { size: 11 } }
                            },
                            tooltip: {
                                callbacks: {
                                    label: (context) => ` ${context.label}: ${context.parsed} proyecto(s)`
                                }
                            }
                        }
                    }
                });
            } else {
                chartInstance = new Chart(ctx, {
                    type: 'bar',
                    data: {
                        labels: shortLabels.length ? shortLabels : ['Sin proyectos'],
                        datasets: [{
                            label: 'Proyectos Publicados',
                            data: counts.length ? counts : [0],
                            backgroundColor: palette.slice(0, counts.length),
                            borderRadius: 8,
                            maxBarThickness: 55
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false },
                            tooltip: {
                                callbacks: {
                                    title: (items) => {
                                        const idx = items[0]?.dataIndex;
                                        return byProgram.value[idx]?.program_name || '';
                                    },
                                    label: (context) => ` ${context.parsed.y} proyecto(s) aprobado(s) y publicado(s)`
                                }
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                ticks: {
                                    stepSize: 1,
                                    precision: 0
                                },
                                grid: {
                                    color: 'rgba(0, 0, 0, 0.05)'
                                }
                            },
                            x: {
                                grid: { display: false }
                            }
                        }
                    }
                });
            }
        };

        onMounted(() => {
            fetchStatistics();
        });

        return {
            publicSettings,
            loading,
            chartType,
            setChartType,
            counters,
            byProgram,
            byYear,
            topKeywords,
            chartCanvas,
            API_BASE
        };
    },
    template: `
        <div class="statistics-view py-5 bg-light">
            <div class="container" style="max-width: 1150px;">
                <!-- BREADCRUMB -->
                <nav aria-label="breadcrumb" class="mb-4">
                    <ol class="breadcrumb small">
                        <li class="breadcrumb-item"><router-link to="/" class="text-decoration-none">Inicio</router-link></li>
                        <li class="breadcrumb-item active" aria-current="page">Estadísticas del Repositorio</li>
                    </ol>
                </nav>

                <!-- HEADER CARD -->
                <div class="card border-0 shadow-sm rounded-4 p-4 p-md-5 mb-4 bg-white">
                    <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 border-bottom pb-4 mb-4">
                        <div class="d-flex align-items-center gap-3">
                            <div class="rounded-4 bg-danger bg-opacity-10 text-danger p-3 d-flex align-items-center justify-content-center shadow-sm" style="width: 64px; height: 64px;">
                                <i class="bi bi-graph-up-arrow fs-2"></i>
                            </div>
                            <div>
                                <span class="badge bg-iah-primary mb-1">Métricas de Acceso Abierto</span>
                                <h2 class="fw-bold text-iah-primary mb-1">
                                    {{ publicSettings.statistics_title || 'Estadísticas del Repositorio Institucional' }}
                                </h2>
                                <p class="text-muted small mb-0">
                                    Indicadores de producción académica, impacto tecnológico y visualizaciones del IES Alto Huallaga
                                </p>
                            </div>
                        </div>

                        <div class="d-flex gap-2 flex-wrap">
                            <a :href="API_BASE + '/oai?verb=Identify'" target="_blank" class="btn btn-outline-secondary rounded-pill px-3 btn-sm">
                                <i class="bi bi-hdd-network me-1"></i> OAI-PMH 2.0
                            </a>
                            <router-link to="/buscar" class="btn btn-iah-primary rounded-pill px-3 btn-sm fw-semibold shadow-sm">
                                <i class="bi bi-search me-1"></i> Explorar Colección
                            </router-link>
                        </div>
                    </div>

                    <!-- LOADING STATE -->
                    <div v-if="loading" class="text-center py-5">
                        <div class="spinner-border text-primary" role="status"></div>
                        <p class="text-muted small mt-2">Cargando métricas institucionales en tiempo real...</p>
                    </div>

                    <!-- CONTENT ONCE LOADED -->
                    <div v-else>
                        <!-- KPI METRIC CARDS -->
                        <div class="row g-3 mb-5">
                            <div class="col-6 col-md-4 col-lg-2">
                                <div class="card p-3 border-0 bg-light rounded-4 text-center h-100 shadow-xs">
                                    <i class="bi bi-folder2-open text-iah-primary fs-3 mb-1"></i>
                                    <h3 class="fw-bold mb-0 text-dark">{{ counters.total_projects }}</h3>
                                    <span class="small text-muted" style="font-size: 0.75rem;">Proyectos Publicados</span>
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-lg-2">
                                <div class="card p-3 border-0 bg-light rounded-4 text-center h-100 shadow-xs">
                                    <i class="bi bi-people-fill text-primary fs-3 mb-1"></i>
                                    <h3 class="fw-bold mb-0 text-dark">{{ counters.total_authors }}</h3>
                                    <span class="small text-muted" style="font-size: 0.75rem;">Autores Egresados</span>
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-lg-2">
                                <div class="card p-3 border-0 bg-light rounded-4 text-center h-100 shadow-xs">
                                    <i class="bi bi-eye-fill text-warning fs-3 mb-1"></i>
                                    <h3 class="fw-bold mb-0 text-dark">{{ counters.total_views }}</h3>
                                    <span class="small text-muted" style="font-size: 0.75rem;">Fichas Consultadas</span>
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-lg-2">
                                <div class="card p-3 border-0 bg-light rounded-4 text-center h-100 shadow-xs">
                                    <i class="bi bi-cloud-arrow-down-fill text-success fs-3 mb-1"></i>
                                    <h3 class="fw-bold mb-0 text-dark">{{ counters.total_downloads }}</h3>
                                    <span class="small text-muted" style="font-size: 0.75rem;">Descargas de Tesis</span>
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-lg-2">
                                <div class="card p-3 border-0 bg-light rounded-4 text-center h-100 shadow-xs">
                                    <i class="bi bi-mortarboard-fill text-danger fs-3 mb-1"></i>
                                    <h3 class="fw-bold mb-0 text-dark">{{ counters.total_programs }}</h3>
                                    <span class="small text-muted" style="font-size: 0.75rem;">Programas de Estudio</span>
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-lg-2">
                                <div class="card p-3 border-0 bg-light rounded-4 text-center h-100 shadow-xs">
                                    <i class="bi bi-file-earmark-pdf-fill text-info fs-3 mb-1"></i>
                                    <h3 class="fw-bold mb-0 text-dark">{{ counters.total_documents }}</h3>
                                    <span class="small text-muted" style="font-size: 0.75rem;">Documentos PDF/A</span>
                                </div>
                            </div>
                        </div>

                        <!-- MAIN CHARTS ROW -->
                        <div class="row g-4 mb-5">
                            <!-- CHART CARD: PROJECTS BY PROGRAM -->
                            <div class="col-lg-8">
                                <div class="card p-4 border rounded-4 bg-white h-100 shadow-sm">
                                    <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                                        <h5 class="fw-bold text-iah-primary mb-0">
                                            <i class="bi bi-bar-chart-line-fill me-2"></i> Distribución de Proyectos por Programa de Estudios
                                        </h5>
                                        <div class="btn-group btn-group-sm" role="group">
                                            <button
                                                type="button"
                                                class="btn btn-outline-primary"
                                                :class="{ 'active': chartType === 'bar' }"
                                                @click="setChartType('bar')"
                                            >
                                                <i class="bi bi-bar-chart-fill me-1"></i> Barras
                                            </button>
                                            <button
                                                type="button"
                                                class="btn btn-outline-primary"
                                                :class="{ 'active': chartType === 'doughnut' }"
                                                @click="setChartType('doughnut')"
                                            >
                                                <i class="bi bi-pie-chart-fill me-1"></i> Circular
                                            </button>
                                        </div>
                                    </div>

                                    <!-- CANVAS CONTAINER -->
                                    <div style="height: 320px; position: relative;">
                                        <canvas ref="chartCanvas"></canvas>
                                    </div>

                                    <!-- DATA BREAKDOWN TABLE / LIST -->
                                    <div class="mt-4 pt-3 border-top">
                                        <div class="row g-2">
                                            <div v-for="item in byProgram" :key="item.program_code" class="col-md-6">
                                                <div class="d-flex align-items-center justify-content-between p-2 rounded-3 bg-light">
                                                    <div class="d-flex align-items-center gap-2 text-truncate me-2">
                                                        <span class="badge bg-iah-primary fw-bold">{{ item.program_code }}</span>
                                                        <span class="small text-truncate" :title="item.program_name">{{ item.program_name }}</span>
                                                    </div>
                                                    <span class="badge bg-secondary rounded-pill px-2">
                                                        {{ item.count }} {{ item.count == 1 ? 'proyecto' : 'proyectos' }}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- RIGHT CARD: POPULAR KEYWORDS & REPOSITORIO HEALTH -->
                            <div class="col-lg-4">
                                <div class="card p-4 border rounded-4 bg-white h-100 shadow-sm d-flex flex-column">
                                    <h5 class="fw-bold text-iah-primary mb-3">
                                        <i class="bi bi-tags-fill me-2"></i> Temas y Tecnologías Más Consultadas
                                    </h5>
                                    <div class="d-flex flex-wrap gap-2 mb-4">
                                        <router-link
                                            v-for="kw in topKeywords"
                                            :key="kw.keyword"
                                            :to="'/buscar?q=' + encodeURIComponent(kw.keyword)"
                                            class="badge bg-light text-dark border p-2 fw-semibold text-decoration-none d-inline-flex align-items-center"
                                            style="font-size: 0.82rem;"
                                        >
                                            {{ kw.keyword }}
                                            <span class="badge bg-iah-primary ms-2">{{ kw.count }}</span>
                                        </router-link>
                                    </div>

                                    <!-- ANNUAL PRODUCTION -->
                                    <div v-if="byYear.length" class="mt-auto pt-3 border-top">
                                        <h6 class="fw-bold small text-muted text-uppercase mb-2">
                                            <i class="bi bi-calendar3 me-1"></i> Producción por Año
                                        </h6>
                                        <div v-for="y in byYear" :key="y.year" class="d-flex justify-content-between align-items-center small py-1">
                                            <span>Año Académico {{ y.year }}</span>
                                            <span class="fw-bold text-iah-primary">{{ y.count }} proyectos</span>
                                        </div>
                                    </div>

                                    <div class="mt-3 pt-3 border-top">
                                        <h6 class="fw-bold small text-muted text-uppercase mb-2">
                                            <i class="bi bi-shield-check me-1"></i> Preservación Digital
                                        </h6>
                                        <p class="small text-muted mb-0" style="line-height: 1.5;">
                                            Todos los documentos cuentan con identificador permanente Handle institucional y protocolo de cosecha automática OAI-PMH 2.0.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};
