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

// Obtener los datos actuales del usuario
$query = $pdo->prepare("SELECT nombre, email FROM usuarios WHERE id = ?");
$query->execute([$usuario_id]);
$usuario = $query->fetch(PDO::FETCH_ASSOC);

$mensaje = "";
$tipo_mensaje = "info";

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $nombre = trim($_POST['nombre']);
    $email = trim($_POST['email']);

    if (!empty($nombre) && !empty($email)) {
        $verifica = $pdo->prepare("SELECT id FROM usuarios WHERE email = ? AND id != ?");
        $verifica->execute([$email, $usuario_id]);

        if ($verifica->fetch()) {
            $mensaje = "El correo ya está en uso por otro usuario.";
            $tipo_mensaje = "danger";
        } else {
            $update = $pdo->prepare("UPDATE usuarios SET nombre = ?, email = ? WHERE id = ?");
            if ($update->execute([$nombre, $email, $usuario_id])) {
                $mensaje = "Perfil actualizado correctamente.";
                $tipo_mensaje = "success";
                $usuario['nombre'] = $nombre;
                $usuario['email'] = $email;
            } else {
                $mensaje = "Error al actualizar el perfil.";
                $tipo_mensaje = "danger";
            }
        }
    } else {
        $mensaje = "Todos los campos son obligatorios.";
        $tipo_mensaje = "warning";
    }
}

include 'includes/header.php';
?>

<div class="container mt-5 mb-5">
    <div class="row justify-content-center">
        <div class="col-md-8">

            <div class="card shadow rounded">
                <div class="card-header bg-warning text-dark">
                    <h4 class="mb-0">Editar Perfil</h4>
                </div>
                <div class="card-body">

                    <?php if ($mensaje): ?>
                        <div class="alert alert-<?= $tipo_mensaje ?>"><?= htmlspecialchars($mensaje) ?></div>
                    <?php endif; ?>

                    <form method="POST" action="editar_perfil.php">
                        <div class="mb-3">
                            <label for="nombre" class="form-label"><strong>Nombre</strong></label>
                            <input type="text" id="nombre" name="nombre" class="form-control" 
                                   value="<?= htmlspecialchars($usuario['nombre']) ?>" required>
                        </div>

                        <div class="mb-3">
                            <label for="email" class="form-label"><strong>Email</strong></label>
                            <input type="email" id="email" name="email" class="form-control" 
                                   value="<?= htmlspecialchars($usuario['email']) ?>" required>
                        </div>

                        <div class="d-flex justify-content-between">
                            <a href="perfil.php" class="btn btn-secondary">Cancelar</a>
                            <button type="submit" class="btn btn-success">Guardar Cambios</button>
                        </div>
                    </form>

                </div>
            </div>

        </div>
    </div>
</div>

<?php include 'includes/footer.php'; ?>
