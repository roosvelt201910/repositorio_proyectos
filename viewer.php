<?php
require_once 'includes/config.php';

$id = $_GET['id'] ?? 0;

$stmt = $pdo->prepare("SELECT archivo_nombre FROM tesis WHERE id = ? AND estado = 'aprobado'");
$stmt->execute([$id]);
$tesis = $stmt->fetch();

if (!$tesis) {
    http_response_code(404);
    exit('Tesis no encontrada');
}

$file_path = 'uploads/' . $tesis['archivo_nombre'];

if (!file_exists($file_path)) {
    http_response_code(404);
    exit('Archivo no disponible');
}

$ext = strtolower(pathinfo($file_path, PATHINFO_EXTENSION));

if ($ext === 'pdf') {
    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . basename($file_path) . '"');
    header('Content-Length: ' . filesize($file_path));
    readfile($file_path);
    exit;
} else {
    http_response_code(415);
    echo 'Tipo de archivo no soportado en visor.';
}
?>

