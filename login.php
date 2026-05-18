<?php
$page_title = 'Iniciar Sesión';
require_once 'includes/header.php';
require_once 'includes/auth.php';

// Redirigir si ya está logueado
if (isLoggedIn()) {
    header('Location: ' . SITE_URL);
    exit();
}

$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = cleanInput($_POST['email'] ?? '');
    $password = $_POST['password'] ?? '';

    if (empty($email) || empty($password)) {
        $error = 'Por favor complete todos los campos.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $error = 'Ingrese un correo electrónico válido.';
    } else {
        if (login($email, $password)) {
            header('Location: ' . SITE_URL);
            exit();
        } else {
            $error = 'Email o contraseña incorrectos.';
        }
    }
}
?>

<div class="container mt-5 mb-5">
    <div class="row justify-content-center">
        <div class="col-md-6 col-lg-5">
            <div class="card shadow">
                <div class="card-body p-5">
                    <h2 class="text-center mb-4">Iniciar Sesión</h2>

                    <!-- Mensaje de error del servidor -->
                    <?php if ($error): ?>
                        <div class="alert alert-danger">
                            <i class="fas fa-exclamation-circle"></i> <?= htmlspecialchars($error) ?>
                        </div>
                    <?php endif; ?>

                    <!-- Formulario de inicio de sesión -->
                    <form method="POST" action="" id="formLogin" novalidate>
                        <div class="mb-3">
                            <label for="email" class="form-label">Correo Electrónico</label>
                            <div class="input-group">
                                <span class="input-group-text"><i class="fas fa-envelope"></i></span>
                                <input type="email" class="form-control" id="email" name="email"
                                       value="<?= htmlspecialchars($_POST['email'] ?? '') ?>" required>
                            </div>
                        </div>

                        <div class="mb-3">
                            <label for="password" class="form-label">Contraseña</label>
                            <div class="input-group">
                                <span class="input-group-text"><i class="fas fa-lock"></i></span>
                                <input type="password" class="form-control" id="password" name="password" required>
                                <button class="btn btn-outline-secondary" type="button" id="togglePassword" tabindex="-1">
                                    <i class="fas fa-eye" id="iconoPassword"></i>
                                </button>
                            </div>
                        </div>

                        <div id="feedback" class="form-text text-danger mb-3"></div>

                        <div class="d-grid">
                            <button type="submit" class="btn btn-primary" id="btnLogin" disabled>
                                <i class="fas fa-sign-in-alt"></i> Iniciar Sesión
                            </button>
                        </div>
                    </form>

                    <hr class="my-4">

                    <p class="text-center mb-0">
                        ¿No tienes cuenta? <a href="register.php">Regístrate aquí</a>
                    </p>

                    <!-- Credenciales de prueba -->
                    <div class="alert alert-info mt-4">
                        <small>
                            <strong>Credenciales de muestra:</strong><br>
                            Admin: admin@tuemail.com / admin123<br>
                            Estudiante: juan@estudiante.com / admin123
                        </small>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php require_once 'includes/footer.php'; ?>

<!-- ✅ Script de validación en tiempo real y mostrar/ocultar contraseña -->
<script>
function validarLogin() {
    const email = document.getElementById("email");
    const password = document.getElementById("password");
    const feedback = document.getElementById("feedback");
    const boton = document.getElementById("btnLogin");

    let valido = true;
    let mensaje = "";

    // Validar email
    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regexCorreo.test(email.value)) {
        mensaje = "El correo electrónico no es válido.";
        valido = false;
    }

    // Validar contraseña
    if (password.value.trim() === "") {
        mensaje = "Debe ingresar su contraseña.";
        valido = false;
    }

    feedback.textContent = mensaje;
    boton.disabled = !valido;
}

// Activar validación en vivo
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById("email").addEventListener("input", validarLogin);
    document.getElementById("password").addEventListener("input", validarLogin);

    document.getElementById('togglePassword').addEventListener('click', () => {
        const passwordInput = document.getElementById('password');
        const icon = document.getElementById('iconoPassword');

        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            icon.classList.replace('fa-eye', 'fa-eye-slash');
        } else {
            passwordInput.type = 'password';
            icon.classList.replace('fa-eye-slash', 'fa-eye');
        }
    });
});
</script>
