<?php
$page_title = 'Dashboard';
require_once '../includes/header.php';
requireAdmin();

// Estadísticas
$stats = [
    'total_tesis' => $pdo->query("SELECT COUNT(*) FROM tesis")->fetchColumn(),
    'tesis_aprobadas' => $pdo->query("SELECT COUNT(*) FROM tesis WHERE estado = 'aprobado'")->fetchColumn(),
    'tesis_pendientes' => $pdo->query("SELECT COUNT(*) FROM tesis WHERE estado = 'pendiente'")->fetchColumn(),
    'total_usuarios' => $pdo->query("SELECT COUNT(*) FROM usuarios")->fetchColumn(),
    'total_categorias' => $pdo->query("SELECT COUNT(*) FROM categorias WHERE activa = 1")->fetchColumn(),
];

// Actividad reciente
$stmt = $pdo->query("
    SELECT h.*, t.titulo, u.nombre
    FROM historial_cambios h
    JOIN tesis t ON h.tesis_id = t.id
    JOIN usuarios u ON h.usuario_id = u.id
    ORDER BY h.fecha DESC
    LIMIT 10
");
$actividad_reciente = $stmt->fetchAll();
?>

<div class="container-fluid">
    <h1 class="mb-4"><i class="fas fa-tachometer-alt"></i> Dashboard</h1>
    
    <!-- Tarjetas de estadísticas -->
    <div class="row mb-4">
        <div class="col-md-3">
            <div class="card stat-card text-white bg-primary">
                <div class="card-body position-relative">
                    <i class="fas fa-file-alt stat-icon"></i>
                    <h5 class="card-title">Total Tesis</h5>
                    <p class="stat-number"><?php echo $stats['total_tesis']; ?></p>
                </div>
            </div>
        </div>
        
        <div class="col-md-3">
            <div class="card stat-card text-white bg-success">
                <div class="card-body position-relative">
                    <i class="fas fa-check-circle stat-icon"></i>
                    <h5 class="card-title">Aprobadas</h5>
                    <p class="stat-number"><?php echo $stats['tesis_aprobadas']; ?></p>
                </div>
            </div>
        </div>
        
        <div class="col-md-3">
            <div class="card stat-card text-white bg-warning">
                <div class="card-body position-relative">
                    <i class="fas fa-clock stat-icon"></i>
                    <h5 class="card-title">Pendientes</h5>
                    <p class="stat-number"><?php echo $stats['tesis_pendientes']; ?></p>
                </div>
            </div>
        </div>
        
        <div class="col-md-3">
            <div class="card stat-card text-white bg-info">
                <div class="card-body position-relative">
                    <i class="fas fa-users stat-icon"></i>
                    <h5 class="card-title">Usuarios</h5>
                    <p class="stat-number"><?php echo $stats['total_usuarios']; ?></p>
                </div>
            </div>
        </div>
    </div>
    
    <!-- Accesos rápidos -->
    <div class="row mb-4">
        <div class="col-12">
            <h3>Accesos Rápidos</h3>
            <div class="btn-group" role="group">
                <a href="tesis.php" class="btn btn-outline-primary">
                    <i class="fas fa-plus"></i> Nueva Tesis
                </a>
                <a href="usuarios.php" class="btn btn-outline-primary">
                    <i class="fas fa-user-plus"></i> Nuevo Usuario
                </a>
                <a href="categorias.php" class="btn btn-outline-primary">
                    <i class="fas fa-tag"></i> Nueva Categoría
                </a>
            </div>
        </div>
    </div>
    
    <!-- Actividad reciente -->
    <div class="row">
        <div class="col-12">
            <div class="card">
                <div class="card-header">
                    <h4 class="mb-0"><i class="fas fa-history"></i> Actividad Reciente</h4>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-hover">
                            <thead>
                                <tr>
                                    <th>Fecha</th>
                                    <th>Usuario</th>
                                    <th>Acción</th>
                                    <th>Tesis</th>
                                </tr>
                            </thead>
                            <tbody>
                                <?php foreach ($actividad_reciente as $actividad): ?>
                                <tr>
                                    <td><?php echo date('d/m/Y H:i', strtotime($actividad['fecha'])); ?></td>
                                    <td><?php echo htmlspecialchars($actividad['nombre']); ?></td>
                                    <td>
                                        <span class="badge bg-info"><?php echo htmlspecialchars($actividad['accion']); ?></span>
                                    </td>
                                    <td><?php echo htmlspecialchars($actividad['titulo']); ?></td>
                                </tr>
                                <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php require_once '../includes/footer.php'; ?>