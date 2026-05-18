<?php
$page_title = 'Inicio';
require_once 'includes/header.php';

// Configuración de paginación
$limit = 12; // Número de tesis por página
$page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
$offset = ($page - 1) * $limit;

// Obtener tesis recientes aprobadas con paginación
$stmt = $pdo->prepare("
    SELECT t.id, t.titulo, t.descripcion, t.fecha_publicacion, c.nombre as categoria_nombre, u.nombre as usuario_nombre
    FROM tesis t
    LEFT JOIN categorias c ON t.categoria_id = c.id
    LEFT JOIN usuarios u ON t.usuario_id = u.id
    WHERE t.estado = 'aprobado'
    ORDER BY t.fecha_creacion DESC
    LIMIT :limit OFFSET :offset
");
$stmt->bindParam(':limit', $limit, PDO::PARAM_INT);
$stmt->bindParam(':offset', $offset, PDO::PARAM_INT);
$stmt->execute();
$tesis_recientes = $stmt->fetchAll();

// Obtener total de tesis aprobadas para la paginación
$stmt = $pdo->query("SELECT COUNT(*) FROM tesis WHERE estado = 'aprobado'");
$total_tesis = $stmt->fetchColumn();

// Obtener categorías activas
$stmt = $pdo->query("SELECT * FROM categorias WHERE activa = 1 ORDER BY nombre");
$categorias = $stmt->fetchAll();
?>

<div class="container">
    <!-- Hero Section -->
    <div class="row mb-5">
        <div class="col-12">
            <div class="bg-light p-5 rounded-3">
                <h1 class="display-4">Bienvenido al Repositorio de Tesis y Proyectos</h1>
                <p class="lead">Explora, descarga y comparte trabajos académicos de alta calidad.</p>
                
                <!-- Barra de búsqueda rápida -->
                <form action="buscar.php" method="GET" class="mt-4">
                    <div class="input-group input-group-lg">
                        <input type="text" name="q" class="form-control" placeholder="Buscar por título, autor o descripción...">
                        <button class="btn btn-primary" type="submit">
                            <i class="fas fa-search"></i> Buscar
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
    
    <!-- Filtros por categoría -->
    <div class="row mb-4">
        <div class="col-12">
            <h3>Explorar por Categoría</h3>
            <div class="d-flex flex-wrap gap-2">
                <a href="buscar.php" class="btn btn-outline-primary">
                    <i class="fas fa-list"></i> Todas
                </a>
                <?php foreach ($categorias as $categoria): ?>
                    <a href="buscar.php?categoria=<?php echo $categoria['id']; ?>" class="btn btn-outline-primary">
                        <i class="fas fa-tag"></i> <?php echo htmlspecialchars($categoria['nombre']); ?>
                    </a>
                <?php endforeach; ?>
            </div>
        </div>
    </div>
    
    <!-- Tesis recientes -->
    <div class="row">
        <div class="col-12">
            <h2 class="mb-4">Tesis y Proyectos Recientes</h2>
        </div>
        
        <?php if (empty($tesis_recientes)): ?>
            <div class="col-12">
                <div class="alert alert-info">
                    <i class="fas fa-info-circle"></i> No hay tesis disponibles en este momento.
                </div>
            </div>
        <?php else: ?>
            <?php foreach ($tesis_recientes as $tesis): ?>
                <div class="col-md-6 col-lg-4 mb-4">
                    <div class="card h-100 shadow-sm">
                        <div class="card-body">
                            <h5 class="card-title">
                                <a href="detalle_tesis.php?id=<?php echo $tesis['id']; ?>" class="text-decoration-none">
                                    <?php echo htmlspecialchars($tesis['titulo']); ?>
                                </a>
                            </h5>
                            <h6 class="card-subtitle mb-2 text-muted">
                                <i class="fas fa-user"></i> <?php echo htmlspecialchars($tesis['usuario_nombre']); ?>
                            </h6>
                            <p class="card-text">
                                <?php 
                                $descripcion = htmlspecialchars($tesis['descripcion']);
                                echo strlen($descripcion) > 150 ? substr($descripcion, 0, 150) . '...' : $descripcion;
                                ?>
                            </p>
                            <div class="d-flex justify-content-between align-items-center">
                                <small class="text-muted">
                                    <i class="fas fa-calendar"></i> <?php echo date('d/m/Y', strtotime($tesis['fecha_publicacion'])); ?>
                                </small>
                                <span class="badge bg-secondary">
                                    <i class="fas fa-tag"></i> <?php echo htmlspecialchars($tesis['categoria_nombre']); ?>
                                </span>
                            </div>
                        </div>
                        <div class="card-footer bg-transparent">
                            <div class="d-grid">
                                <a href="detalle_tesis.php?id=<?php echo $tesis['id']; ?>" class="btn btn-primary btn-sm">
                                    <i class="fas fa-eye"></i> Ver Detalles
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            <?php endforeach; ?>
        <?php endif; ?>
    </div>
    
    <!-- Paginación -->
    <div class="row mt-4">
        <div class="col-12 text-center">
            <?php
            $total_pages = ceil($total_tesis / $limit);
            if ($page > 1): ?>
                <a href="?page=<?php echo $page - 1; ?>" class="btn btn-outline-primary">
                    <i class="fas fa-chevron-left"></i> Anterior
                </a>
            <?php endif; ?>
            
            <?php if ($page < $total_pages): ?>
                <a href="?page=<?php echo $page + 1; ?>" class="btn btn-outline-primary">
                    Siguiente <i class="fas fa-chevron-right"></i>
                </a>
            <?php endif; ?>
        </div>
    </div>

    <!-- Ver más -->
    <div class="row mt-4">
        <div class="col-12 text-center">
            <a href="buscar.php" class="btn btn-outline-primary">
                <i class="fas fa-plus"></i> Ver Todas las Tesis
            </a>
        </div>
    </div>
</div>

<?php require_once 'includes/footer.php'; ?>
