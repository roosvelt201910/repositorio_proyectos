<?php
require_once '../includes/config.php';  // O la ruta correcta para tu conexión a la base de datos

$id = $_GET['id'] ?? '';

if ($id) {
    $stmt = $pdo->prepare("SELECT * FROM tesis WHERE id = ?");
    $stmt->execute([$id]);
    $tesis = $stmt->fetch(PDO::FETCH_ASSOC);  // Fetch los datos

    if ($tesis) {
        echo json_encode($tesis);  // Devolver los datos como JSON
    } else {
        echo json_encode(['error' => 'Tesis no encontrada']);  // Error si no se encuentra
    }
} else {
    echo json_encode(['error' => 'ID no válido']);  // Error si el ID no es válido
}
?>
