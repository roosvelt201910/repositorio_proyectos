<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

require_once 'includes/config.php';
require_once 'includes/auth.php';

if (!isset($_SESSION['user_id'])) {
    header('Location: login.php');
    exit();
}

$usuario_id = $_SESSION['user_id'];
$mensaje = "";
$tipo_mensaje = "";

// Obtener contraseña actual desde base de datos
$stmt = $pdo->prepare("SELECT password FROM usuarios WHERE id = ?");
$stmt->execute([$usuario_id]);
$usuario = $stmt->fetch(PDO::FETCH_ASSOC);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $contrasena_actual = $_POST['contrasena_actual'] ?? '';
    $nueva_contrasena = $_POST['nueva_contrasena'] ?? '';
    $confirmar_contrasena = $_POST['confirmar_contrasena'] ?? '';

    if (empty($contrasena_actual) || empty($nueva_contrasena) || empty($confirmar_contrasena)) {
        $mensaje = "Todos los campos son obligatorios.";
        $tipo_mensaje = "warning";
    } elseif (!password_verify($contrasena_actual, $usuario['password'])) {
        $mensaje = "La contraseña actual es incorrecta.";
        $tipo_mensaje = "danger";
    } elseif (strlen($nueva_contrasena) < 8) {
        $mensaje = "La nueva contraseña debe tener al menos 8 caracteres.";
        $tipo_mensaje = "warning";
    } elseif ($nueva_contrasena !== $confirmar_contrasena) {
        $mensaje = "Las nuevas contraseñas no coinciden.";
        $tipo_mensaje = "warning";
    } else {
        $hash = password_hash($nueva_contrasena, PASSWORD_DEFAULT);
        $update = $pdo->prepare("UPDATE usuarios SET password = ? WHERE id = ?");
        if ($update->execute([$hash, $usuario_id])) {
            $mensaje = "Contraseña actualizada correctamente.";
            $tipo_mensaje = "success";
        } else {
            $mensaje = "Hubo un error al actualizar la contraseña.";
            $tipo_mensaje = "danger";
        }
    }
}

include 'includes/header.php';
?>

<div class="container mt-5 mb-5">
    <div class="row justify-content-center">
        <div class="col-md-8">
            <div class="card shadow rounded">
                <div class="card-header bg-dark text-white">
                    <h4 class="mb-0">Cambiar Contraseña</h4>
                </div>
                <div class="card-body">

                    <?php if ($mensaje): ?>
                        <div class="alert alert-<?= $tipo_mensaje ?>"><?= htmlspecialchars($mensaje) ?></div>
                    <?php endif; ?>

                    <form method="POST" action="cambiar_contrasena.php" id="formCambiarContrasena" oninput="validarFormulario()">
                        <div class="mb-3">
                            <label for="contrasena_actual" class="form-label">Contraseña Actual</label>
                            <input type="password" id="contrasena_actual" name="contrasena_actual" class="form-control" required>
                        </div>

                        <div class="mb-3">
                            <label for="nueva_contrasena" class="form-label">Nueva Contraseña</label>
                            <input type="password" id="nueva_contrasena" name="nueva_contrasena" class="form-control" minlength="8" required>
                            <small id="fuerzaContrasena" class="form-text"></small>
                        </div>

                        <div class="mb-3">
                            <label for="confirmar_contrasena" class="form-label">Confirmar Nueva Contraseña</label>
                            <input type="password" id="confirmar_contrasena" name="confirmar_contrasena" class="form-control" minlength="8" required>
                        </div>

                        <div id="feedback" class="form-text text-danger mb-3"></div>

                        <div class="d-flex justify-content-between">
                            <a href="perfil.php" class="btn btn-secondary">Cancelar</a>
                            <button type="submit" class="btn btn-primary" id="btnCambiar" disabled>Actualizar Contraseña</button>
                        </div>
                    </form>

                </div>
            </div>
        </div>
    </div>
</div>

<?php include 'includes/footer.php'; ?>

<script>
function validarFormulario() {
    const actual = document.getElementById("contrasena_actual");
    const nueva = document.getElementById("nueva_contrasena");
    const confirmar = document.getElementById("confirmar_contrasena");
    const feedback = document.getElementById("feedback");
    const fuerza = document.getElementById("fuerzaContrasena");
    const btn = document.getElementById("btnCambiar");

    let mensaje = "";
    let puedeEnviar = true;

    const valor = nueva.value;

    // Validar longitud mínima
    if (valor.length < 8) {
        mensaje = "La nueva contraseña debe tener al menos 8 caracteres.";
        puedeEnviar = false;
    }

    // Validar coincidencia
    if (valor !== confirmar.value) {
        mensaje = "Las nuevas contraseñas no coinciden.";
        puedeEnviar = false;
    }

    // Validar que contraseña actual no esté vacía
    if (actual.value.trim() === "") {
        mensaje = "Debes ingresar tu contraseña actual.";
        puedeEnviar = false;
    }

    // Indicador de fuerza de contraseña
    let nivel = "Débil", color = "red";
    if (valor.length >= 8 && /[A-Z]/.test(valor) && /[0-9]/.test(valor) && /[^A-Za-z0-9]/.test(valor)) {
        nivel = "Fuerte"; color = "green";
    } else if (valor.length >= 8) {
        nivel = "Media"; color = "orange";
    }
    fuerza.textContent = "Fuerza: " + nivel;
    fuerza.style.color = color;

    // Mostrar mensaje y controlar botón
    feedback.textContent = mensaje;
    btn.disabled = !puedeEnviar;
}
</script>
