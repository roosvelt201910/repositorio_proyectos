<?php
$page_title = 'Registrarse';
require_once 'includes/header.php';
require_once 'includes/auth.php';

if (isLoggedIn()) {
    header('Location: ' . SITE_URL);
    exit();
}

$error = '';
$success = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $nombre = cleanInput($_POST['nombre'] ?? '');
    $email = cleanInput($_POST['email'] ?? '');
    $password = $_POST['password'] ?? '';
    $confirm_password = $_POST['confirm_password'] ?? '';
    $rol = cleanInput($_POST['rol'] ?? 'estudiante');

    if (empty($nombre) || empty($email) || empty($password) || empty($confirm_password)) {
        $error = 'Por favor complete todos los campos';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $error = 'Email inválido';
    } elseif (strlen($password) < 6) {
        $error = 'La contraseña debe tener al menos 6 caracteres';
    } elseif ($password !== $confirm_password) {
        $error = 'Las contraseñas no coinciden';
    } else {
        $result = register($nombre, $email, $password, $rol);
        if ($result['success']) {
            $success = $result['message'];
            $_POST = [];
        } else {
            $error = $result['message'];
        }
    }
}
?>

<!-- Contenido del formulario -->
<div class="container mt-5 mb-5">
    <div class="row justify-content-center">
        <div class="col-md-6 col-lg-5">
            <div class="card shadow rounded">
                <div class="card-body p-5">
                    <h2 class="text-center mb-4"><i class="fas fa-user-plus"></i> Registrarse</h2>

                    <?php if ($error): ?>
                        <div class="alert alert-danger">
                            <i class="fas fa-exclamation-circle"></i> <?= $error ?>
                        </div>
                    <?php endif; ?>

                    <?php if ($success): ?>
                        <div class="alert alert-success">
                            <i class="fas fa-check-circle"></i> <?= $success ?>
                            <br><a href="login.php">Ir a iniciar sesión</a>
                        </div>
                    <?php endif; ?>

                    <form method="POST" action="" id="formRegistro">
                        <!-- Nombre -->
                        <div class="mb-3">
                            <label for="nombre" class="form-label">Nombre Completo</label>
                            <div class="input-group">
                                <span class="input-group-text"><i class="fas fa-user"></i></span>
                                <input type="text" class="form-control" id="nombre" name="nombre"
                                       value="<?= htmlspecialchars($_POST['nombre'] ?? '') ?>" required>
                            </div>
                        </div>

                        <!-- Email -->
                        <div class="mb-3">
                            <label for="email" class="form-label">Correo Electrónico</label>
                            <div class="input-group">
                                <span class="input-group-text"><i class="fas fa-envelope"></i></span>
                                <input type="email" class="form-control" id="email" name="email"
                                       value="<?= htmlspecialchars($_POST['email'] ?? '') ?>" required>
                            </div>
                        </div>

                        <!-- Rol -->
                        <div class="mb-3">
                            <label for="rol" class="form-label">Tipo de Usuario</label>
                            <select class="form-select" id="rol" name="rol">
                                <option value="estudiante" <?= ($_POST['rol'] ?? '') === 'estudiante' ? 'selected' : '' ?>>
                                    Estudiante
                                </option>
                                <option value="profesor" <?= ($_POST['rol'] ?? '') === 'profesor' ? 'selected' : '' ?>>
                                    Profesor
                                </option>
                            </select>
                        </div>

                        <!-- Contraseña -->
                        <div class="mb-3">
                            <label for="password" class="form-label">Contraseña</label>
                            <div class="input-group">
                                <span class="input-group-text"><i class="fas fa-lock"></i></span>
                                <input type="password" class="form-control" id="password" name="password" required minlength="6">
                                <button class="btn btn-outline-secondary" type="button" id="togglePassword1" tabindex="-1">
                                    <i class="fas fa-eye" id="iconoPassword1"></i>
                                </button>
                            </div>
                            <small id="fuerzaContrasena" class="form-text mt-1"></small>
                        </div>

                        <!-- Confirmar contraseña -->
                        <div class="mb-3">
                            <label for="confirm_password" class="form-label">Confirmar Contraseña</label>
                            <div class="input-group">
                                <span class="input-group-text"><i class="fas fa-lock"></i></span>
                                <input type="password" class="form-control" id="confirm_password" name="confirm_password" required minlength="6">
                                <button class="btn btn-outline-secondary" type="button" id="togglePassword2" tabindex="-1">
                                    <i class="fas fa-eye" id="iconoPassword2"></i>
                                </button>
                            </div>
                        </div>

                        <!-- Feedback -->
                        <div id="feedback" class="form-text text-danger mb-3"></div>

                        <!-- Botón -->
                        <div class="d-grid">
                            <button type="submit" class="btn btn-primary" id="btnRegistrar" disabled>
                                <i class="fas fa-user-plus me-1"></i> Registrarse
                            </button>
                        </div>
                    </form>

                    <hr class="my-4">

                    <p class="text-center mb-0">
                        ¿Ya tienes cuenta? <a href="login.php">Inicia sesión aquí</a>
                    </p>
                </div>
            </div>
        </div>
    </div>
</div>

<?php require_once 'includes/footer.php'; ?>

<!-- ✅ Script de validación + visibilidad de contraseñas -->
<script>
function validarRegistro() {
    const nombre = document.getElementById("nombre");
    const email = document.getElementById("email");
    const password = document.getElementById("password");
    const confirm = document.getElementById("confirm_password");
    const feedback = document.getElementById("feedback");
    const fuerza = document.getElementById("fuerzaContrasena");
    const boton = document.getElementById("btnRegistrar");

    let valido = true;
    let mensaje = "";

    if (nombre.value.trim().length < 3) {
        mensaje = "El nombre debe tener al menos 3 caracteres.";
        valido = false;
    }

    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regexCorreo.test(email.value)) {
        mensaje = "El correo electrónico no es válido.";
        valido = false;
    }

    if (password.value.length < 6) {
        mensaje = "La contraseña debe tener al menos 6 caracteres.";
        valido = false;
    }

    if (password.value !== confirm.value) {
        mensaje = "Las contraseñas no coinciden.";
        valido = false;
    }

    // Fuerza de contraseña
    let fuerzaTexto = "Fuerza: Débil", color = "red";
    if (password.value.length >= 8 && /[A-Z]/.test(password.value) && /[0-9]/.test(password.value) && /[^A-Za-z0-9]/.test(password.value)) {
        fuerzaTexto = "Fuerza: Fuerte"; color = "green";
    } else if (password.value.length >= 6) {
        fuerzaTexto = "Fuerza: Media"; color = "orange";
    }
    fuerza.textContent = fuerzaTexto;
    fuerza.style.color = color;

    feedback.textContent = mensaje;
    boton.disabled = !valido;
}

// Mostrar/ocultar contraseñas
function togglePassword(idInput, idIcono) {
    const input = document.getElementById(idInput);
    const icono = document.getElementById(idIcono);
    const tipo = input.type === "password" ? "text" : "password";
    input.type = tipo;
    icono.classList.toggle("fa-eye");
    icono.classList.toggle("fa-eye-slash");
}

document.addEventListener('DOMContentLoaded', () => {
    ["nombre", "email", "password", "confirm_password"].forEach(id => {
        document.getElementById(id).addEventListener("input", validarRegistro);
    });

    document.getElementById("togglePassword1").addEventListener("click", () => togglePassword("password", "iconoPassword1"));
    document.getElementById("togglePassword2").addEventListener("click", () => togglePassword("confirm_password", "iconoPassword2"));
});
</script>
