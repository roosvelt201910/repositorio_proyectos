<?php
// Copiar este archivo como config.php y completar con los datos del servidor.

define('DB_HOST', 'localhost');
define('DB_USER', 'tu_usuario_mysql');
define('DB_PASS', 'tu_contraseña_mysql');
define('DB_NAME', 'tu_base_de_datos');

define('SITE_URL', 'https://respositorio.iespaltohuallaga.edu.pe');
define('SITE_NAME', 'Repositorio de Tesis y Proyectos del IESTP "Alto Huallaga"');
define('UPLOAD_DIR', __DIR__ . '/../uploads/');
define('MAX_FILE_SIZE', 10 * 1024 * 1024);

date_default_timezone_set('America/Lima');

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

try {
    $pdo = new PDO(
        "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4",
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        ]
    );
} catch (PDOException $e) {
    die("Error de conexión: " . $e->getMessage());
}

function cleanInput($data) {
    return htmlspecialchars(stripslashes(trim($data)));
}

function isLoggedIn() {
    return isset($_SESSION['user_id']);
}

function isAdmin() {
    return isset($_SESSION['user_rol']) && $_SESSION['user_rol'] === 'administrador';
}

function requireLogin() {
    if (!isLoggedIn()) {
        header('Location: ' . SITE_URL . '/login.php?error=not_logged_in');
        exit();
    }
}

function requireAdmin() {
    requireLogin();
    if (!isAdmin()) {
        header('Location: ' . SITE_URL . '/index.php?error=not_admin');
        exit();
    }
}

function uploadFile($file, $allowed_types = ['pdf', 'docx', 'doc']) {
    if ($file['error'] !== UPLOAD_ERR_OK) {
        return ['success' => false, 'message' => 'Error al subir el archivo'];
    }

    $file_ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $mime_type = mime_content_type($file['tmp_name']);

    if (!in_array($file_ext, $allowed_types) || !in_array($mime_type, ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])) {
        return ['success' => false, 'message' => 'Tipo de archivo no permitido'];
    }

    if ($file['size'] > MAX_FILE_SIZE) {
        return ['success' => false, 'message' => 'El archivo es demasiado grande'];
    }

    $file_name = uniqid('tesis_', true) . '.' . $file_ext;
    $file_path = UPLOAD_DIR . $file_name;

    if (!is_dir(UPLOAD_DIR)) {
        mkdir(UPLOAD_DIR, 0777, true);
    }

    if (move_uploaded_file($file['tmp_name'], $file_path)) {
        return ['success' => true, 'filename' => $file_name, 'path' => $file_path];
    }

    return ['success' => false, 'message' => 'Error al guardar el archivo'];
}

function logAction($tesis_id, $usuario_id, $accion, $descripcion = '') {
    global $pdo;

    $stmt = $pdo->prepare("
        INSERT INTO historial_cambios (tesis_id, usuario_id, accion, descripcion)
        VALUES (?, ?, ?, ?)
    ");

    $stmt->execute([$tesis_id, $usuario_id, $accion, $descripcion]);
}
