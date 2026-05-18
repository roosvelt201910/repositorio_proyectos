<?php
$page_title = 'Detalle de Tesis';
require_once 'includes/header.php';
$id = $_GET['id'] ?? 0;

// Obtener informaci¨®n de la tesis
$stmt = $pdo->prepare("
    SELECT t.*, c.nombre as categoria_nombre, u.nombre as usuario_nombre
    FROM tesis t
    LEFT JOIN categorias c ON t.categoria_id = c.id
    LEFT JOIN usuarios u ON t.usuario_id = u.id
    WHERE t.id = ? AND t.estado = 'aprobado'
");
$stmt->execute([$id]);
$tesis = $stmt->fetch();

if (!$tesis) {
    header('Location: ' . SITE_URL);
    exit();
}

// Verificar si el archivo existe f¨ªsicamente
$file_exists = false;
if ($tesis['archivo_nombre'] && isLoggedIn()) {
    $file_path = 'uploads/' . $tesis['archivo_nombre'];
    $file_exists = file_exists($file_path);
}
?>

<style>
html, body {
    height: 100%;
    margin: 0;
    padding: 0;
}

.lightbox {
    display: none;
    position: fixed;
    z-index: 9999;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.85);
    backdrop-filter: blur(5px);
}

.lightbox-content {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: white;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.lightbox-header {
    background: #f8f9fa;
    padding: 10px 20px;
    flex: 0 0 auto;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid #dee2e6;
}

.lightbox-title {
    margin: 0;
    font-size: 1.2rem;
    color: #333;
    max-width: 80%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.lightbox-close {
    background: none;
    border: none;
    font-size: 1.5rem;
    color: #6c757d;
    cursor: pointer;
    padding: 5px 10px;
    border-radius: 5px;
    transition: all 0.3s ease;
}

.lightbox-close:hover {
    background: #e9ecef;
    color: #495057;
}

.lightbox-body {
    flex: 1 1 auto;
    padding: 0;
    overflow: hidden;
    height: 100%;
    display: flex;
    flex-direction: column;
}

#documentContainer {
    flex: 1;
    height: 100%;
}

.document-viewer {
    width: 100%;
    height: 100%;
    border: none;
    display: block;
}

.loading-spinner {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    color: #666;
}

.spinner-border {
    width: 3rem;
    height: 3rem;
}

@media (max-width: 768px) {
    .lightbox-title {
        font-size: 1rem;
        max-width: 70%;
    }
}
</style>


<div class="container">
    <div class="row">
        <div class="col-lg-8">
            <div class="card shadow-sm">
                <div class="card-body">
                    <h1 class="h2 mb-3"><?php echo htmlspecialchars($tesis['titulo']); ?></h1>
                    
                    <div class="mb-4">
                        <span class="badge bg-secondary me-2">
                            <i class="fas fa-tag"></i> <?php echo htmlspecialchars($tesis['categoria_nombre']); ?>
                        </span>
                        <span class="text-muted">
                            <i class="fas fa-calendar"></i> Publicado: <?php echo date('d/m/Y', strtotime($tesis['fecha_publicacion'])); ?>
                        </span>
                    </div>
                    
                    <h3>Autor</h3>
                    <p><i class="fas fa-user"></i> <?php echo htmlspecialchars($tesis['autor']); ?></p>
                    
                    <h3>Descripci&oacute;n</h3>
                    <p><?php echo nl2br(htmlspecialchars($tesis['descripcion'])); ?></p>
                    
                    <?php if ($tesis['archivo_nombre'] && isLoggedIn()): ?>
                        <div class="mt-4">
                            <h3>Documento</h3>
                            <div class="d-flex gap-2 flex-wrap">
                                <?php if ($file_exists): ?>
                                    <button onclick="openDocumentViewer(<?php echo $tesis['id']; ?>)" class="btn btn-primary">
                                        <i class="fas fa-eye"></i> Ver Documento
                                    </button>
                                    <a href="download.php?id=<?php echo $tesis['id']; ?>" class="btn btn-success">
                                        <i class="fas fa-download"></i> Descargar Documento
                                    </a>
                                <?php else: ?>
                                    <div class="alert alert-warning">
                                        <i class="fas fa-exclamation-triangle"></i> 
                                        El documento no est¨¢ disponible actualmente.
                                    </div>
                                <?php endif; ?>
                            </div>
                        </div>
                    <?php elseif (!isLoggedIn()): ?>
                        <div class="alert alert-info mt-4">
                            <i class="fas fa-info-circle"></i> 
                            <a href="login.php">Inicia sesi&oacute;n</a> para ver y descargar este documento.
                        </div>
                    <?php endif; ?>
                </div>
            </div>
        </div>
        
        <div class="col-lg-4">
            <div class="card shadow-sm">
                <div class="card-body">
                    <h4>Informaci&oacute;n adicional</h4>
                    <ul class="list-unstyled">
                        <li><strong>ID:</strong> #<?php echo $tesis['id']; ?></li>
                        <li><strong>Subido por:</strong> <?php echo htmlspecialchars($tesis['usuario_nombre']); ?></li>
                        <li><strong>Fecha de carga:</strong> <?php echo date('d/m/Y H:i', strtotime($tesis['fecha_creacion'])); ?></li>
                    </ul>
                    
                    <hr>
                    
                    <button onclick="window.print()" class="btn btn-outline-primary btn-sm">
                        <i class="fas fa-print"></i> Imprimir
                    </button>
                    <button onclick="copyToClipboard('<?php echo SITE_URL . '/detalle_tesis.php?id=' . $tesis['id']; ?>')" 
                            class="btn btn-outline-primary btn-sm">
                        <i class="fas fa-share"></i> Compartir
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Lightbox Modal -->
<div id="documentLightbox" class="lightbox">
    <div class="lightbox-content">
        <div class="lightbox-header">
            <h5 class="lightbox-title"><?php echo htmlspecialchars($tesis['titulo']); ?></h5>
            <button class="lightbox-close" onclick="closeLightbox()">
                <i class="fas fa-times"></i>
            </button>
        </div>
        <div class="lightbox-body">
            <div class="loading-spinner" id="loadingSpinner">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Cargando...</span>
                </div>
                <div class="mt-2">Cargando documento...</div>
            </div>
            <div id="documentContainer" style="display: none;">
                <?php if ($file_exists): ?>
                    <?php 
                    $ext = strtolower(pathinfo($tesis['archivo_nombre'], PATHINFO_EXTENSION));
                    if ($ext === 'pdf'): ?>
                        <iframe id="documentFrame" class="document-viewer" 
                                src="viewer.php?id=<?php echo $tesis['id']; ?>"
                                loading="lazy"></iframe>
                    <?php elseif (in_array($ext, ['jpg', 'jpeg', 'png', 'gif'])): ?>
                        <img src="uploads/<?php echo $tesis['archivo_nombre']; ?>" 
                             style="max-width: 100%; max-height: 100%; display: block; margin: auto;">
                    <?php else: ?>
                        <div class="alert alert-warning m-3">
                            Este tipo de archivo no se puede visualizar directamente.
                        </div>
                    <?php endif; ?>
                <?php endif; ?>
            </div>
        </div>
    </div>
</div>

<script>
function openDocumentViewer(tesisId) {
    const lightbox = document.getElementById('documentLightbox');
    const container = document.getElementById('documentContainer');
    const spinner = document.getElementById('loadingSpinner');
    
    lightbox.style.display = 'block';
    spinner.style.display = 'block';
    container.style.display = 'none';
    
    setTimeout(function () {
        spinner.style.display = 'none';
        container.style.display = 'block';
        const iframe = document.getElementById('documentFrame');
        if (iframe) iframe.src = iframe.src;
    }, 500);

    document.body.style.overflow = 'hidden';
}

function closeLightbox() {
    document.getElementById('documentLightbox').style.display = 'none';
    document.body.style.overflow = 'auto';
}

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeLightbox();
});

document.getElementById('documentLightbox').addEventListener('click', function(e) {
    if (e.target === this) closeLightbox();
});

function copyToClipboard(text) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(function() {
            const toast = document.createElement('div');
            toast.className = 'alert alert-success position-fixed';
            toast.style.cssText = 'top: 20px; right: 20px; z-index: 10000;';
            toast.innerHTML = '<i class="fas fa-check"></i> Enlace copiado';
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3000);
        });
    }
}
</script>

<?php require_once 'includes/footer.php'; ?>
