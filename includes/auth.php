<?php
require_once 'config.php';

// Función de login
function login($email, $password) {
    global $pdo;
    
    // Consulta preparada para verificar el email y que el usuario esté activo
    $stmt = $pdo->prepare("SELECT id, nombre, email, password, rol FROM usuarios WHERE email = ? AND activo = 1");
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    
    if ($user && password_verify($password, $user['password'])) {
        // Almacenar los datos del usuario en la sesión
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['user_nombre'] = $user['nombre'];
        $_SESSION['user_email'] = $user['email'];
        $_SESSION['user_rol'] = $user['rol'];
        return true;
    }
    
    return false;
}

// Función de registro
function register($nombre, $email, $password, $rol = 'estudiante') {
    global $pdo;
    
    // Verificar si el email ya está registrado
    $stmt = $pdo->prepare("SELECT id FROM usuarios WHERE email = ?");
    $stmt->execute([$email]);
    
    if ($stmt->fetch()) {
        return ['success' => false, 'message' => 'El email ya está registrado'];
    }
    
    // Crear el usuario con la contraseña hasheada
    $hashed_password = password_hash($password, PASSWORD_DEFAULT);
    
    // Consulta para insertar el nuevo usuario
    $stmt = $pdo->prepare("
        INSERT INTO usuarios (nombre, email, password, rol)
        VALUES (?, ?, ?, ?)
    ");
    
    try {
        $stmt->execute([$nombre, $email, $hashed_password, $rol]);
        return ['success' => true, 'message' => 'Usuario registrado exitosamente'];
    } catch (PDOException $e) {
        // Manejo de errores detallado
        return ['success' => false, 'message' => 'Error al registrar usuario: ' . $e->getMessage()];
    }
}

// Función de logout
function logout() {
    session_unset(); // Mejor usar session_unset() para limpiar la sesión antes de destruirla
    session_destroy();
    header('Location: ' . SITE_URL . '/login.php');
    exit();
}

// Obtener un usuario por ID
function getUserById($id) {
    global $pdo;
    
    $stmt = $pdo->prepare("SELECT id, nombre, email, rol FROM usuarios WHERE id = ?");
    $stmt->execute([$id]);
    return $stmt->fetch();
}

// Actualizar la contraseña del usuario
function updatePassword($user_id, $old_password, $new_password) {
    global $pdo;
    
    $user = getUserById($user_id);
    
    if (!$user) {
        return ['success' => false, 'message' => 'Usuario no encontrado'];
    }

    if (!password_verify($old_password, $user['password'])) {
        return ['success' => false, 'message' => 'Contraseña actual incorrecta'];
    }
    
    // Validación de la nueva contraseña (por ejemplo, longitud mínima)
    if (strlen($new_password) < 8) {
        return ['success' => false, 'message' => 'La nueva contraseña debe tener al menos 8 caracteres'];
    }

    // Hashear la nueva contraseña
    $hashed_password = password_hash($new_password, PASSWORD_DEFAULT);

    // Actualizar la contraseña en la base de datos
    $stmt = $pdo->prepare("UPDATE usuarios SET password = ? WHERE id = ?");
    $stmt->execute([$hashed_password, $user_id]);
    
    return ['success' => true, 'message' => 'Contraseña actualizada correctamente'];
}
?>
