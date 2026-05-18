<?php


require_once 'includes/config.php';
require_once 'includes/auth.php';

if (!isset($_SESSION['user_id'])) {
    header('Location: login.php');
    exit();
}

$usuario_id = $_SESSION['user_id'];

$query = $pdo->prepare("SELECT nombre, email, rol, fecha_registro, activo FROM usuarios WHERE id = ?");
$query->execute([$usuario_id]);
$usuario = $query->fetch(PDO::FETCH_ASSOC);

include 'includes/header.php';
?>

<div class="container mt-5 mb-5">
    <div class="row justify-content-center">
        <div class="col-md-8">

            <div class="card shadow rounded">
                <div class="card-header bg-primary text-white">
                    <h4 class="mb-0">Mi Perfil</h4>
                </div>
                <div class="card-body">

                    <div class="mb-3">
                        <strong>Nombre:</strong>
                        <p class="form-control-plaintext"><?= htmlspecialchars($usuario['nombre']) ?></p>
                    </div>

                    <div class="mb-3">
                        <strong>Email:</strong>
                        <p class="form-control-plaintext"><?= htmlspecialchars($usuario['email']) ?></p>
                    </div>

                    <div class="mb-3">
                        <strong>Rol:</strong>
                        <span class="badge bg-info text-dark"><?= htmlspecialchars(ucfirst($usuario['rol'])) ?></span>
                    </div>

                    <div class="mb-3">
                        <strong>Estado:</strong>
                        <span class="badge <?= $usuario['activo'] ? 'bg-success' : 'bg-danger' ?>">
                            <?= $usuario['activo'] ? 'Activo' : 'Inactivo' ?>
                        </span>
                    </div>

                    <div class="mb-3">
                        <strong>Fecha de Registro:</strong>
                        <p class="form-control-plaintext"><?= htmlspecialchars($usuario['fecha_registro']) ?></p>
                    </div>

                    <div class="d-flex gap-2 justify-content-end">
    <a href="editar_perfil.php" class="btn btn-outline-primary">Editar Perfil</a>
    <a href="cambiar_contrasena.php" class="btn btn-outline-danger">Cambiar Contraseña</a>
</div>

                </div>
            </div>

        </div>
    </div>
</div>

<?php include 'includes/footer.php'; ?>
