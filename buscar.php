<?php
$page_title = 'Buscar Tesis';
require_once 'includes/header.php';

// Parámetros de búsqueda
$q = cleanInput($_GET['q'] ?? '');
$categoria_id = $_GET['categoria'] ?? '';
$fecha_desde = $_GET['fecha_desde'] ?? '';
$fecha_hasta = $_GET['fecha_hasta'] ?? '';
$orden = $_GET['orden'] ?? 'fecha_desc';

// Construir consulta
$where = ["t.estado = 'aprobado'"];
$params = [];

if ($q) {
    $where[] = "(t.titulo LIKE ? OR t.descripcion LIKE ? OR t.autor LIKE ?)";
    $search_term = "%$q%";
    $params[] = $search_term;
    $params[] = $search_term;
    $params[] = $search_term;
}

if ($categoria_id) {
    $where[] = "t.categoria_id = ?";
    $params[] = $categoria_id;
}

if ($fecha_desde) {
    $where[] = "t.fecha_publicacion >= ?";
    $params[] = $fecha_desde;
}

if ($fecha_hasta) {
    $where[] = "t.fecha_publicacion <= ?";
    $params[] = $fecha_hasta;
}

// Ordenamiento
$order_by = match($orden) {
    'fecha_asc' => 't.fecha_publicacion ASC',
    'fecha_desc' => 't.fecha_publicacion DESC',
    'titulo_asc' => 't.titulo ASC',
    'titulo_desc' => 't.titulo DESC',
    default => 't.fecha_publicacion DESC'
};

$where_clause = implode(' AND ', $where);

// Paginación
$page = max(1, $_GET['page'] ?? 1);
$limit = 12;
$offset = ($page - 1) * $limit;

// Contar total
$count_sql = "SELECT COUNT(*) FROM tesis t WHERE $where_clause";
$stmt = $pdo->prepare($count_sql);
$stmt->execute($params);
$total = $stmt->fetchColumn();
$total_pages = ceil($total / $limit);

// Obtener resultados
$sql = "
    SELECT t.*, c.nombre as categoria_nombre, u.nombre as usuario_nombre
    FROM tesis t
    LEFT JOIN categorias c ON t.categoria_id = c.id
    LEFT JOIN usuarios u ON t.usuario_id = u.id
    WHERE $where_clause
    ORDER BY $order_by
    LIMIT $limit OFFSET $offset
";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$resultados = $stmt->fetchAll();

// Obtener categorías para el filtro
$categorias = $pdo->query("SELECT * FROM categorias WHERE activa = 1 ORDER BY nombre")->fetchAll();
?>

<div class="container">
    <h1 class="mb-4">Buscar Tesis y Proyectos</h1>
    
    <!-- Formulario de búsqueda -->
    <div class="search-filters">
        <form method="GET" action="">
            <div class="row g-3">
                <div class="col-md-6">
                    <label class="form-label">Buscar</label>
                    <input type="text" name="q" class="form-control" placeholder="Título, autor o descripción..." 
                           value="<?php echo htmlspecialchars($q); ?>">
                </div>
                
                <div class="col-md-3">
                    <label class="form-label">Categoría</label>
                    <select name="categoria" class="form-select">
                        <option value="">Todas</option>
                        <?php foreach ($categorias as $cat): ?>
                            <option value="<?php echo $cat['id']; ?>" 
                                    <?php echo $categoria_id == $cat['id'] ? 'selected' : ''; ?>>
                                <?php echo htmlspecialchars($cat['nombre']); ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>
                
                <div class="col-md-3">
                    <label class="form-label">Ordenar por</label>
                    <select name="orden" class="form-select">
                        <option value="fecha_desc" <?php echo $orden == 'fecha_desc' ? 'selected' : ''; ?>>
                            Más recientes
                        </option>
                        <option value="fecha_asc" <?php echo $orden == 'fecha_asc' ? 'selected' : ''; ?>>
                            Más antiguos
                        </option>
                        <option value="titulo_asc" <?php echo $orden == 'titulo_asc' ? 'selected' : ''; ?>>
                            Título A-Z
                        </option>
                        <option value="titulo_desc" <?php echo $orden == 'titulo_desc' ? 'selected' : ''; ?>>
                            Título Z-A
                        </option>
                    </select>
                </div>
                
                <div class="col-md-3">
                    <label class="form-label">Fecha desde</label>
                    <input type="date" name="fecha_desde" class="form-control" 
                           value="<?php echo htmlspecialchars($fecha_desde); ?>">
                </div>
                
                <div class="col-md-3">
                    <label class="form-label">Fecha hasta</label>
                    <input type="date" name="fecha_hasta" class="form-control" 
                           value="<?php echo htmlspecialchars($fecha_hasta); ?>">
                </div>
                
                <div class="col-md-6">
                    <label class="form-label"> </label>
                    <div class="btn-group w-100">
                        <button type="submit" class="btn btn-primary">
                            <i class="fas fa-search"></i> Buscar
                        </button>
                        <a href="buscar.php" class="btn btn-secondary">
                            <i class="fas fa-redo"></i> Limpiar
                        </a>
                    </div>
                </div>
            </div>
        </form>
    </div>
    
    <!-- Resultados -->
    <div class="row mt-4">
        <div class="col-12">
            <div class="d-flex justify-content-between align-items-center mb-3">
                <h3>Resultados <span class="text-muted">(<?php echo $total; ?> encontrados)</span></h3>
            </div>
        </div>
        
        <?php if (empty($resultados)): ?>
            <div class="col-12">
                <div class="alert alert-info">
                    <i class="fas fa-info-circle"></i> No se encontraron resultados para tu búsqueda.
                </div>
            </div>
        <?php else: ?>
            <?php foreach ($resultados as $tesis): ?>
                <div class="col-md-6 col-lg-4 mb-4">
                    <div class="card h-100 shadow-sm">
                        <div class="card-body">
                            <h5 class="card-title">
                                <a href="detalle_tesis.php?id=<?php echo $tesis['id']; ?>" class="text-decoration-none">
                                    <?php echo htmlspecialchars($tesis['titulo']); ?>
                                </a>
                            </h5>
                            <h6 class="card-subtitle mb-2 text-muted">
                                <i class="fas fa-user"></i> <?php echo htmlspecialchars($tesis['autor']); ?>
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
    <?php if ($total_pages > 1): ?>
    <nav>
        <ul class="pagination justify-content-center">
            <li class="page-item <?php echo $page <= 1 ? 'disabled' : ''; ?>">
                <a class="page-link" href="?<?php echo http_build_query(array_merge($_GET, ['page' => $page - 1])); ?>">
                    Anterior
                </a>
            </li>
            
            <?php for ($i = max(1, $page - 2); $i <= min($total_pages, $page + 2); $i++): ?>
                <li class="page-item <?php echo $i == $page ? 'active' : ''; ?>">
                    <a class="page-link" href="?<?php echo http_build_query(array_merge($_GET, ['page' => $i])); ?>">
                        <?php echo $i; ?>
                    </a>
                </li>
            <?php endfor; ?>
            
            <li class="page-item <?php echo $page >= $total_pages ? 'disabled' : ''; ?>">
                <a class="page-link" href="?<?php echo http_build_query(array_merge($_GET, ['page' => $page + 1])); ?>">
                    Siguiente
                </a>
            </li>
        </ul>
    </nav>
    <?php endif; ?>
</div>

<?php require_once 'includes/footer.php'; ?>