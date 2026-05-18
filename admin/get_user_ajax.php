<?php
// get_user_ajax.php
// Endpoint AJAX para obtener datos de usuario

// Evitar cualquier output antes del JSON
ob_start();

try {
    // Incluir solo lo necesario para la conexión a la base de datos
    require_once '../includes/config.php';
    
    // Verificar que sea una petición AJAX (opcional)
    if (!isset($_SERVER['HTTP_X_REQUESTED_WITH']) && 
        (!isset($_GET['id']) || empty($_GET['id']))) {
        throw new Exception('Petición inválida');
    }
    
    // Limpiar cualquier output buffer
    ob_clean();
    
    // Establecer header JSON
    header('Content-Type: application/json; charset=utf-8');
    
    $id = intval($_GET['id'] ?? 0);
    
    if ($id <= 0) {
        echo json_encode([
            'success' => false,
            'error' => 'ID de usuario inválido'
        ]);
        exit;
    }
    
    // Verificar conexión a la base de datos
    if (!isset($pdo)) {
        throw new Exception('Error de conexión a la base de datos');
    }
    
    $stmt = $pdo->prepare("SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?");
    $stmt->execute([$id]);
    $usuario = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($usuario) {
        echo json_encode([
            'success' => true,
            'data' => $usuario
        ]);
    } else {
        echo json_encode([
            'success' => false,
            'error' => 'Usuario no encontrado'
        ]);
    }
    
} catch (PDOException $e) {
    // Limpiar output buffer
    ob_clean();
    header('Content-Type: application/json; charset=utf-8');
    
    echo json_encode([
        'success' => false,
        'error' => 'Error de base de datos: ' . $e->getMessage()
    ]);
    
} catch (Exception $e) {
    // Limpiar output buffer
    ob_clean();
    header('Content-Type: application/json; charset=utf-8');
    
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}

// Finalizar output buffer
ob_end_flush();
?>