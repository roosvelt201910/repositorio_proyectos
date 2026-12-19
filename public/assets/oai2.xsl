<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns:oai="http://www.openarchives.org/OAI/2.0/"
    xmlns:dc="http://purl.org/dc/elements/1.1/"
    xmlns:oai_dc="http://www.openarchives.org/OAI/2.0/oai_dc/">

    <xsl:output method="html" encoding="UTF-8" indent="yes" doctype-system="about:blank"/>

    <xsl:template match="/">
        <html lang="es">
        <head>
            <meta charset="UTF-8"/>
            <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
            <title>Servidor OAI-PMH 2.0 — IES Alto Huallaga</title>
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"/>
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css"/>
            <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet"/>
            <style>
                body {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    background-color: #F4F6F9;
                    color: #1e293b;
                    margin: 0;
                    padding: 0;
                }
                .brand-header {
                    background: linear-gradient(135deg, #123B6D 0%, #092744 100%);
                    color: #ffffff;
                }
                .badge-pill-soft {
                    padding: 0.35rem 0.75rem;
                    border-radius: 50rem;
                    font-size: 0.78rem;
                    font-weight: 600;
                }
                .card-custom {
                    border: none;
                    border-radius: 1rem;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
                    background: #ffffff;
                }
                .verb-link {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.4rem;
                    padding: 0.45rem 1.1rem;
                    border-radius: 50rem;
                    font-size: 0.85rem;
                    font-weight: 600;
                    text-decoration: none;
                    transition: all 0.2s ease-in-out;
                    border: 1px solid rgba(255,255,255,0.3);
                    color: #ffffff;
                }
                .verb-link:hover {
                    background: #ffffff;
                    color: #123B6D;
                    transform: translateY(-2px);
                }
                .verb-link.active {
                    background: #ffffff;
                    color: #123B6D;
                    box-shadow: 0 4px 10px rgba(0,0,0,0.15);
                }
                .meta-label {
                    font-weight: 700;
                    color: #123B6D;
                    font-size: 0.82rem;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }
                .badge-tag {
                    background-color: #EBF3FC;
                    color: #123B6D;
                    font-weight: 500;
                    font-size: 0.75rem;
                    padding: 0.25rem 0.6rem;
                    border-radius: 0.35rem;
                    margin-right: 0.3rem;
                    display: inline-block;
                    margin-bottom: 0.3rem;
                }
                .oai-code {
                    background: #0f172a;
                    color: #38bdf8;
                    border-radius: 0.6rem;
                    padding: 0.8rem 1rem;
                    font-family: SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                    font-size: 0.83rem;
                    overflow-x: auto;
                }
            </style>
        </head>
        <body>
            <!-- HEADER INSTITUCIONAL -->
            <header class="brand-header py-4 shadow-sm">
                <div class="container">
                    <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
                        <div class="d-flex align-items-center gap-3">
                            <div class="rounded-3 bg-white text-primary p-2 d-flex align-items-center justify-content-center shadow-sm" style="width: 52px; height: 52px;">
                                <i class="bi bi-hdd-network-fill fs-2" style="color: #123B6D;"></i>
                            </div>
                            <div>
                                <h1 class="h4 fw-bold mb-0 text-white">Servidor OAI-PMH 2.0</h1>
                                <p class="mb-0 text-white-50 small">
                                    IES Público "Alto Huallaga" — Tocache, San Martín, Perú &#160;|&#160;
                                    <span class="text-white">Protocolo de Cosecha de Metadatos</span>
                                </p>
                            </div>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                            <a href="../../#/" class="btn btn-outline-light btn-sm rounded-pill px-3">
                                <i class="bi bi-house-door me-1"></i> Ir al Repositorio
                            </a>
                        </div>
                    </div>

                    <!-- BARRA DE VERBOS OAI-PMH -->
                    <div class="mt-4 pt-3 border-top border-white border-opacity-25">
                        <div class="small text-white-50 mb-2 fw-semibold">Consultas y Verbos Disponibles:</div>
                        <div class="d-flex flex-wrap gap-2">
                            <a href="?verb=Identify" class="verb-link">
                                <i class="bi bi-info-circle"></i> Identify
                            </a>
                            <a href="?verb=ListMetadataFormats" class="verb-link">
                                <i class="bi bi-code-slash"></i> ListMetadataFormats
                            </a>
                            <a href="?verb=ListSets" class="verb-link">
                                <i class="bi bi-folder2-open"></i> ListSets
                            </a>
                            <a href="?verb=ListIdentifiers&amp;metadataPrefix=oai_dc" class="verb-link">
                                <i class="bi bi-list-check"></i> ListIdentifiers
                            </a>
                            <a href="?verb=ListRecords&amp;metadataPrefix=oai_dc" class="verb-link">
                                <i class="bi bi-collection"></i> ListRecords
                            </a>
                        </div>
                    </div>
                </div>
            </header>

            <!-- CONTENIDO PRINCIPAL -->
            <main class="container py-4">
                <!-- BADGES DE CONFORMIDAD -->
                <div class="d-flex flex-wrap gap-2 align-items-center mb-4">
                    <span class="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 badge-pill-soft">
                        <i class="bi bi-shield-check me-1"></i> OAI-PMH Protocol v2.0
                    </span>
                    <span class="badge bg-warning bg-opacity-10 text-dark border border-warning border-opacity-50 badge-pill-soft">
                        <i class="bi bi-bookmark-star me-1"></i> Dublin Core (RFC 5013)
                    </span>
                    <span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 badge-pill-soft">
                        <i class="bi bi-diagram-3 me-1"></i> Interoperable con ALICIA (CONCYTEC)
                    </span>
                    <span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-25 badge-pill-soft">
                        <i class="bi bi-globe me-1"></i> Red La Referencia
                    </span>
                </div>

                <!-- RESUMEN DE LA PETICIÓN -->
                <div class="card card-custom p-4 mb-4">
                    <div class="row g-3 align-items-center">
                        <div class="col-md-3">
                            <div class="text-muted small">Verbo Solicitado</div>
                            <span class="badge bg-dark fs-6 px-3 py-2 mt-1">
                                <xsl:value-of select="/oai:OAI-PMH/oai:request/@verb"/>
                            </span>
                        </div>
                        <div class="col-md-5">
                            <div class="text-muted small">URL del Endpoint</div>
                            <code class="d-block text-truncate mt-1 text-primary fw-semibold">
                                <xsl:value-of select="/oai:OAI-PMH/oai:request"/>
                            </code>
                        </div>
                        <div class="col-md-4 text-md-end">
                            <div class="text-muted small">Fecha/Hora de Respuesta (UTC)</div>
                            <div class="fw-bold mt-1 text-secondary">
                                <i class="bi bi-clock me-1"></i>
                                <xsl:value-of select="/oai:OAI-PMH/oai:responseDate"/>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ERRORES -->
                <xsl:if test="/oai:OAI-PMH/oai:error">
                    <div class="alert alert-danger shadow-sm rounded-4 p-4 mb-4">
                        <div class="d-flex align-items-center gap-3">
                            <i class="bi bi-exclamation-triangle-fill fs-2"></i>
                            <div>
                                <h5 class="fw-bold mb-1">
                                    Error OAI-PMH: <xsl:value-of select="/oai:OAI-PMH/oai:error/@code"/>
                                </h5>
                                <p class="mb-0">
                                    <xsl:value-of select="/oai:OAI-PMH/oai:error"/>
                                </p>
                            </div>
                        </div>
                    </div>
                </xsl:if>

                <!-- VISTA: IDENTIFY -->
                <xsl:apply-templates select="/oai:OAI-PMH/oai:Identify"/>

                <!-- VISTA: LIST METADATA FORMATS -->
                <xsl:apply-templates select="/oai:OAI-PMH/oai:ListMetadataFormats"/>

                <!-- VISTA: LIST SETS -->
                <xsl:apply-templates select="/oai:OAI-PMH/oai:ListSets"/>

                <!-- VISTA: LIST IDENTIFIERS -->
                <xsl:apply-templates select="/oai:OAI-PMH/oai:ListIdentifiers"/>

                <!-- VISTA: LIST RECORDS / GET RECORD -->
                <xsl:apply-templates select="/oai:OAI-PMH/oai:ListRecords"/>
                <xsl:apply-templates select="/oai:OAI-PMH/oai:GetRecord"/>

                <!-- GUÍA INSTITUCIONAL DE COSECHA CONCYTEC -->
                <div class="card card-custom p-4 mt-5 bg-white border">
                    <h5 class="fw-bold text-primary mb-3">
                        <i class="bi bi-journal-text me-2"></i>
                        Guía de Cosecha e Interoperabilidad Institucional
                    </h5>
                    <div class="row g-4">
                        <div class="col-lg-6">
                            <h6 class="fw-bold text-dark">Directiva N.° 004-2016-CONCYTEC-P</h6>
                            <p class="text-muted small">
                                El Repositorio Institucional del IES Alto Huallaga expone sus registros académicos y proyectos tecnológicos cumpliendo los lineamientos técnicos del Repositorio Nacional Digital de Ciencia, Tecnología e Innovación de Acceso Abierto (ALICIA) y el esquema Dublin Core no calificado de 15 elementos estándar.
                            </p>
                            <div class="oai-code">
                                baseURL: <xsl:value-of select="/oai:OAI-PMH/oai:request"/><br/>
                                protocolVersion: 2.0<br/>
                                metadataPrefix: oai_dc<br/>
                                repositoryIdentifier: oai:iesaltohuallaga.edu.pe
                            </div>
                        </div>
                        <div class="col-lg-6">
                            <h6 class="fw-bold text-dark">Ejemplo de Cosecha en Python</h6>
                            <div class="oai-code">
                                import urllib.request<br/>
                                url = "<xsl:value-of select="/oai:OAI-PMH/oai:request"/>?verb=ListRecords&amp;metadataPrefix=oai_dc"<br/>
                                data = urllib.request.urlopen(url).read()<br/>
                                print(f"Respuesta recibida: {len(data)} bytes")
                            </div>
                            <div class="text-muted small mt-2">
                                <i class="bi bi-envelope-fill me-1"></i> Contacto Técnico:
                                <strong class="text-dark">repositorio@iesaltohuallaga.edu.pe</strong>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            <!-- FOOTER -->
            <footer class="bg-white border-top py-4 mt-5 text-center text-muted small">
                <div class="container">
                    <div>Instituto de Educación Superior Tecnológico Público "Alto Huallaga" — Tocache, San Martín, Perú</div>
                    <div class="mt-1">Servicio de Interoperabilidad Académica OAI-PMH 2.0 — Todos los derechos reservados 2026</div>
                </div>
            </footer>
        </body>
        </html>
    </xsl:template>

    <!-- TEMPLATE: IDENTIFY -->
    <xsl:template match="oai:Identify">
        <div class="card card-custom p-4 mb-4">
            <h4 class="fw-bold text-primary mb-4 pb-2 border-bottom">
                <i class="bi bi-info-circle-fill me-2"></i> Parámetros de Identificación del Repositorio
            </h4>
            <div class="row g-4">
                <div class="col-md-6">
                    <div class="mb-3">
                        <span class="meta-label d-block">Nombre del Repositorio</span>
                        <strong class="fs-5 text-dark"><xsl:value-of select="oai:repositoryName"/></strong>
                    </div>
                    <div class="mb-3">
                        <span class="meta-label d-block">URL Base Oficial (baseURL)</span>
                        <code class="text-primary fs-6"><xsl:value-of select="oai:baseURL"/></code>
                    </div>
                    <div class="mb-3">
                        <span class="meta-label d-block">Versión del Protocolo</span>
                        <span class="badge bg-success px-3 py-2"><xsl:value-of select="oai:protocolVersion"/></span>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="mb-3">
                        <span class="meta-label d-block">Correo del Administrador</span>
                        <a class="text-decoration-none fw-semibold">
                            <xsl:attribute name="href">mailto:<xsl:value-of select="oai:adminEmail"/></xsl:attribute>
                            <xsl:value-of select="oai:adminEmail"/>
                        </a>
                    </div>
                    <div class="mb-3">
                        <span class="meta-label d-block">Fecha de Registro Más Antiguo</span>
                        <span class="text-muted"><xsl:value-of select="oai:earliestDatestamp"/></span>
                    </div>
                    <div class="mb-3">
                        <span class="meta-label d-block">Granularidad Temporal / Registros Eliminados</span>
                        <span class="badge bg-light text-dark border me-2"><xsl:value-of select="oai:granularity"/></span>
                        <span class="badge bg-light text-dark border"><xsl:value-of select="oai:deletedRecord"/></span>
                    </div>
                </div>
            </div>
        </div>
    </xsl:template>

    <!-- TEMPLATE: LIST METADATA FORMATS -->
    <xsl:template match="oai:ListMetadataFormats">
        <div class="card card-custom p-4 mb-4">
            <h4 class="fw-bold text-primary mb-4 pb-2 border-bottom">
                <i class="bi bi-code-slash me-2"></i> Formatos de Metadatos Soportados
            </h4>
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead class="table-light">
                        <tr>
                            <th>Prefijo (metadataPrefix)</th>
                            <th>Esquema XML (Schema)</th>
                            <th>Espacio de Nombres (Namespace)</th>
                        </tr>
                    </thead>
                    <tbody>
                        <xsl:for-each select="oai:metadataFormat">
                            <tr>
                                <td>
                                    <span class="badge bg-primary px-3 py-2 font-monospace fs-6">
                                        <xsl:value-of select="oai:metadataPrefix"/>
                                    </span>
                                </td>
                                <td>
                                    <a target="_blank" class="text-decoration-none">
                                        <xsl:attribute name="href"><xsl:value-of select="oai:schema"/></xsl:attribute>
                                        <xsl:value-of select="oai:schema"/>
                                    </a>
                                </td>
                                <td>
                                    <code class="text-muted"><xsl:value-of select="oai:metadataNamespace"/></code>
                                </td>
                            </tr>
                        </xsl:for-each>
                    </tbody>
                </table>
            </div>
        </div>
    </xsl:template>

    <!-- TEMPLATE: LIST SETS -->
    <xsl:template match="oai:ListSets">
        <div class="card card-custom p-4 mb-4">
            <h4 class="fw-bold text-primary mb-4 pb-2 border-bottom">
                <i class="bi bi-folder2-open me-2"></i> Conjuntos del Repositorio (Comunidades y Colecciones)
            </h4>
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead class="table-light">
                        <tr>
                            <th style="width: 30%;">setSpec (Identificador)</th>
                            <th>setName (Nombre de la Comunidad o Colección)</th>
                        </tr>
                    </thead>
                    <tbody>
                        <xsl:for-each select="oai:set">
                            <tr>
                                <td>
                                    <span class="badge bg-dark px-2 py-1 font-monospace">
                                        <xsl:value-of select="oai:setSpec"/>
                                    </span>
                                </td>
                                <td>
                                    <strong class="text-dark"><xsl:value-of select="oai:setName"/></strong>
                                </td>
                            </tr>
                        </xsl:for-each>
                    </tbody>
                </table>
            </div>
        </div>
    </xsl:template>

    <!-- TEMPLATE: LIST IDENTIFIERS -->
    <xsl:template match="oai:ListIdentifiers">
        <div class="card card-custom p-4 mb-4">
            <h4 class="fw-bold text-primary mb-4 pb-2 border-bottom">
                <i class="bi bi-list-check me-2"></i> Cabeceras de Identificadores Cosechables
            </h4>
            <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead class="table-light">
                        <tr>
                            <th>Identificador OAI</th>
                            <th>Fecha de Modificación</th>
                            <th>Conjuntos Asociados (setSpec)</th>
                        </tr>
                    </thead>
                    <tbody>
                        <xsl:for-each select="oai:header">
                            <tr>
                                <td>
                                    <code class="fw-bold text-primary"><xsl:value-of select="oai:identifier"/></code>
                                </td>
                                <td>
                                    <span class="text-muted small"><xsl:value-of select="oai:datestamp"/></span>
                                </td>
                                <td>
                                    <xsl:for-each select="oai:setSpec">
                                        <span class="badge bg-light text-dark border me-1"><xsl:value-of select="."/></span>
                                    </xsl:for-each>
                                </td>
                            </tr>
                        </xsl:for-each>
                    </tbody>
                </table>
            </div>
        </div>
    </xsl:template>

    <!-- TEMPLATE: LIST RECORDS / GET RECORD -->
    <xsl:template match="oai:ListRecords | oai:GetRecord">
        <div class="mb-4">
            <h4 class="fw-bold text-primary mb-3">
                <i class="bi bi-collection-fill me-2"></i> Registros de Metadatos Dublin Core
            </h4>
            <div class="d-flex flex-column gap-4">
                <xsl:for-each select="oai:record">
                    <div class="card card-custom p-4">
                        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-start mb-3 pb-2 border-bottom">
                            <div>
                                <span class="badge bg-primary px-3 py-1 font-monospace mb-2">
                                    <xsl:value-of select="oai:header/oai:identifier"/>
                                </span>
                                <h5 class="fw-bold text-dark mb-1">
                                    <xsl:value-of select="oai:metadata/oai_dc:dc/dc:title"/>
                                </h5>
                            </div>
                            <div class="text-md-end text-muted small mt-2 mt-md-0">
                                <div><strong>Fecha OAI:</strong> <xsl:value-of select="oai:header/oai:datestamp"/></div>
                                <div class="mt-1">
                                    <xsl:for-each select="oai:header/oai:setSpec">
                                        <span class="badge bg-light text-dark border me-1"><xsl:value-of select="."/></span>
                                    </xsl:for-each>
                                </div>
                            </div>
                        </div>

                        <!-- CAMPOS DUBLIN CORE -->
                        <div class="row g-3">
                            <div class="col-md-6">
                                <div class="mb-2">
                                    <span class="meta-label d-block">Autores (dc:creator)</span>
                                    <div>
                                        <xsl:for-each select="oai:metadata/oai_dc:dc/dc:creator">
                                            <span class="d-block text-dark fw-semibold">
                                                <i class="bi bi-person me-1 text-primary"></i> <xsl:value-of select="."/>
                                            </span>
                                        </xsl:for-each>
                                    </div>
                                </div>
                                <div class="mb-2" test="oai:metadata/oai_dc:dc/dc:contributor">
                                    <span class="meta-label d-block">Asesores (dc:contributor)</span>
                                    <div>
                                        <xsl:for-each select="oai:metadata/oai_dc:dc/dc:contributor">
                                            <span class="d-block text-muted small">
                                                <i class="bi bi-mortarboard me-1 text-warning"></i> <xsl:value-of select="."/>
                                            </span>
                                        </xsl:for-each>
                                    </div>
                                </div>
                                <div class="mb-2">
                                    <span class="meta-label d-block">Editor Institucional (dc:publisher)</span>
                                    <span class="text-muted small"><xsl:value-of select="oai:metadata/oai_dc:dc/dc:publisher"/></span>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="mb-2">
                                    <span class="meta-label d-block">Identificador Persistente / Handle (dc:identifier)</span>
                                    <xsl:for-each select="oai:metadata/oai_dc:dc/dc:identifier">
                                        <span class="d-block text-primary fw-semibold"><xsl:value-of select="."/></span>
                                    </xsl:for-each>
                                </div>
                                <div class="mb-2">
                                    <span class="meta-label d-block">Derechos de Acceso y Licencia (dc:rights)</span>
                                    <xsl:for-each select="oai:metadata/oai_dc:dc/dc:rights">
                                        <span class="badge bg-light text-dark border me-1"><xsl:value-of select="."/></span>
                                    </xsl:for-each>
                                </div>
                                <div class="mb-2">
                                    <span class="meta-label d-block">Palabras Clave (dc:subject)</span>
                                    <div>
                                        <xsl:for-each select="oai:metadata/oai_dc:dc/dc:subject">
                                            <span class="badge-tag"><xsl:value-of select="."/></span>
                                        </xsl:for-each>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- RESUMEN / ABSTRACT -->
                        <div class="mt-3 pt-3 border-top">
                            <span class="meta-label d-block mb-1">Resumen (dc:description)</span>
                            <p class="text-muted small mb-0" style="text-align: justify;">
                                <xsl:value-of select="oai:metadata/oai_dc:dc/dc:description"/>
                            </p>
                        </div>
                    </div>
                </xsl:for-each>
            </div>
        </div>
    </xsl:template>
</xsl:stylesheet>
