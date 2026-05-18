<?php
require_once '../includes/config.php'; 

$id = $_GET['id'] ?? '';

if ($id) {
    $stmt = $pdo->prepare("SELECT * FROM categorias WHERE id = ?");
    $stmt->execute([$id]);
    $categoria = $stmt->fetch();

    if ($categoria) {
        echo json_encode($categoria);
    } else {
        echo json_encode(['error' => 'Categoría no encontrada']);
    }
} else {
    echo json_encode(['error' => 'ID no proporcionado']);
}
?>
