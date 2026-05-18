<?php
require_once 'includes/config.php';
requireLogin();

$id = $_GET['id'] ?? 0;

// Obtener información del archivo
$stmt = $pdo->prepare("
    SELECT archivo_nombre, archivo_ruta 
    FROM tesis 
    WHERE id = ? AND estado = 'aprobado'
");
$stmt->execute([$id]);
$tesis = $stmt->fetch();

if (!$tesis || !$tesis['archivo_ruta'] || !file_exists($tesis['archivo_ruta'])) {
    header('Location: ' . SITE_URL);
    exit();
}

// Registrar la descarga
logAction($id, $_SESSION['user_id'], 'DESCARGAR', 'Archivo descargado');

// Enviar el archivo
header('Content-Type: application/octet-stream');
header('Content-Disposition: attachment; filename="' . $tesis['archivo_nombre'] . '"');
header('Content-Length: ' . filesize($tesis['archivo_ruta']));
readfile($tesis['archivo_ruta']);
exit();
?>