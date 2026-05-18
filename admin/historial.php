<?php
$page_title = 'Historial de Cambios';
require_once '../includes/header.php';
requireAdmin(); // Solo administradores pueden acceder

// Procesar el filtro de búsqueda (por tesis, usuario, fecha)
$tesis_id = $_GET['tesis_id'] ?? '';
$usuario_id = $_GET['usuario_id'] ?? '';
$fecha_inicio = $_GET['fecha_inicio'] ?? '';
$fecha_fin = $_GET['fecha_fin'] ?? '';

// Construir la consulta SQL con los filtros
$where_conditions = [];
$params = [];

if ($tesis_id) {
    $where_conditions[] = 'h.tesis_id = ?';
    $params[] = $tesis_id;
}

if ($usuario_id) {
    $where_conditions[] = 'h.usuario_id = ?';
    $params[] = $usuario_id;
}

if ($fecha_inicio && $fecha_fin) {
    $where_conditions[] = 'h.fecha BETWEEN ? AND ?';
    $params[] = $fecha_inicio;
    $params[] = $fecha_fin;
}

// Si no hay filtros, no agregamos ninguna condición WHERE
$where_sql = count($where_conditions) > 0 ? 'WHERE ' . implode(' AND ', $where_conditions) : '';

// Contar el total de registros con los filtros
$count_stmt = $pdo->prepare("
    SELECT COUNT(*) FROM historial_cambios h
    LEFT JOIN tesis t ON h.tesis_id = t.id
    LEFT JOIN usuarios u ON h.usuario_id = u.id
    $where_sql
");
$count_stmt->execute($params);
$total_records = $count_stmt->fetchColumn();

// Calcular el total de páginas
$records_per_page = 10;
$total_pages = ceil($total_records / $records_per_page);

// Obtener la página actual (por defecto es la primera página)
$page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
$page = max($page, 1); // Asegurarse de que la página no sea menor que 1
$offset = ($page - 1) * $records_per_page;

// Obtener el historial de cambios con límite
$stmt = $pdo->prepare("
    SELECT h.*, t.titulo AS tesis_titulo, u.nombre AS usuario_nombre
    FROM historial_cambios h
    LEFT JOIN tesis t ON h.tesis_id = t.id
    LEFT JOIN usuarios u ON h.usuario_id = u.id
    $where_sql
    ORDER BY h.fecha DESC
    LIMIT ? OFFSET ?
");
$stmt->execute(array_merge($params, [$records_per_page, $offset]));
$historial_list = $stmt->fetchAll();

// Obtener las tesis y usuarios para los filtros
$tesis_stmt = $pdo->query("SELECT id, titulo FROM tesis ORDER BY titulo");
$usuarios_stmt = $pdo->query("SELECT id, nombre FROM usuarios ORDER BY nombre");

$tesis_list = $tesis_stmt->fetchAll();
$usuarios_list = $usuarios_stmt->fetchAll();
?>

<!-- HTML para la gestión del historial de cambios -->
<div class="container-fluid">
    <div class="row">
        <div class="col-12">
            <h1><i class="fas fa-history"></i> Historial de Cambios</h1>

            <!-- Filtros de búsqueda -->
            <form method="GET" class="mb-4">
                <div class="row">
                    <div class="col-md-3">
                        <label for="tesis_id" class="form-label">Tesis</label>
                        <select class="form-select" name="tesis_id" id="tesis_id">
                            <option value="">Seleccione una tesis</option>
                            <?php foreach ($tesis_list as $tesis): ?>
                                <option value="<?php echo $tesis['id']; ?>" <?php echo $tesis['id'] == $tesis_id ? 'selected' : ''; ?>>
                                    <?php echo htmlspecialchars($tesis['titulo']); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label for="usuario_id" class="form-label">Usuario</label>
                        <select class="form-select" name="usuario_id" id="usuario_id">
                            <option value="">Seleccione un usuario</option>
                            <?php foreach ($usuarios_list as $usuario): ?>
                                <option value="<?php echo $usuario['id']; ?>" <?php echo $usuario['id'] == $usuario_id ? 'selected' : ''; ?>>
                                    <?php echo htmlspecialchars($usuario['nombre']); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label for="fecha_inicio" class="form-label">Fecha de Inicio</label>
                        <input type="date" class="form-control" name="fecha_inicio" id="fecha_inicio" value="<?php echo $fecha_inicio; ?>">
                    </div>
                    <div class="col-md-3">
                        <label for="fecha_fin" class="form-label">Fecha de Fin</label>
                        <input type="date" class="form-control" name="fecha_fin" id="fecha_fin" value="<?php echo $fecha_fin; ?>">
                    </div>
                </div>
                <button type="submit" class="btn btn-primary mt-3">Filtrar</button>
            </form>

            <!-- Tabla del historial de cambios -->
            <div class="card">
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-striped">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Tesis</th>
                                    <th>Usuario</th>
                                    <th>Acción</th>
                                    <th>Descripción</th>
                                    <th>Fecha</th>
                                </tr>
                            </thead>
                            <tbody>
                                <?php foreach ($historial_list as $historial): ?>
                                <tr>
                                    <td><?php echo $historial['id']; ?></td>
                                    <td><?php echo htmlspecialchars($historial['tesis_titulo']); ?></td>
                                    <td><?php echo htmlspecialchars($historial['usuario_nombre']); ?></td>
                                    <td><?php echo htmlspecialchars($historial['accion']); ?></td>
                                    <td><?php echo htmlspecialchars($historial['descripcion']); ?></td>
                                    <td><?php echo date('d/m/Y H:i', strtotime($historial['fecha'])); ?></td>
                                </tr>
                                <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Paginación -->
            <nav aria-label="Page navigation">
                <ul class="pagination justify-content-center">
                    <?php for ($i = 1; $i <= $total_pages; $i++): ?>
                        <li class="page-item <?php echo $i == $page ? 'active' : ''; ?>">
                            <a class="page-link" href="?page=<?php echo $i; ?>&tesis_id=<?php echo $tesis_id; ?>&usuario_id=<?php echo $usuario_id; ?>&fecha_inicio=<?php echo $fecha_inicio; ?>&fecha_fin=<?php echo $fecha_fin; ?>">
                                <?php echo $i; ?>
                            </a>
                        </li>
                    <?php endfor; ?>
                </ul>
            </nav>
        </div>
    </div>
</div>

<?php require_once '../includes/footer.php'; ?>
