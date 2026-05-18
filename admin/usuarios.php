<?php
$page_title = 'Gestión de Usuarios';
require_once '../includes/header.php';
requireAdmin();  // Solo los administradores pueden acceder a esta página

// Procesar acciones (crear, actualizar, eliminar)
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';
    $nombre = cleanInput($_POST['nombre'] ?? '');
    $email = cleanInput($_POST['email'] ?? '');
    $password = $_POST['password'] ?? '';
    $rol = $_POST['rol'] ?? 'estudiante';
    $activo = isset($_POST['activo']) ? 1 : 0; // Convertir el checkbox en 1 o 0
    $error = ''; // Variable para manejar errores

    if (empty($nombre) || empty($email)) {
        $error = 'Nombre y email son campos obligatorios.';
    }

    // Para crear usuario, la contraseña es obligatoria
    if ($action === 'create' && empty($password)) {
        $error = 'La contraseña es obligatoria para crear un usuario.';
    }

    if (!$error) {
        try {
            if ($action === 'create') {
                // Crear usuario
                $hashed_password = password_hash($password, PASSWORD_DEFAULT); // Hashear la contraseña

                $stmt = $pdo->prepare("
                    INSERT INTO usuarios (nombre, email, password, rol, activo)
                    VALUES (?, ?, ?, ?, ?)
                ");
                $stmt->execute([$nombre, $email, $hashed_password, $rol, $activo]);

                logAction($pdo->lastInsertId(), $_SESSION['user_id'], 'CREAR', 'Usuario creado');
                echo '<script>
                    Swal.fire("Éxito", "Usuario creado correctamente", "success").then(() => {
                        window.location.reload();
                    });
                </script>';
            } elseif ($action === 'update') {
                // Actualizar usuario
                $id = $_POST['id'] ?? '';
                
                if (!empty($password)) {
                    // Si se proporciona una nueva contraseña, actualizarla
                    $hashed_password = password_hash($password, PASSWORD_DEFAULT);
                    $stmt = $pdo->prepare("
                        UPDATE usuarios 
                        SET nombre = ?, email = ?, password = ?, rol = ?, activo = ?
                        WHERE id = ?
                    ");
                    $stmt->execute([$nombre, $email, $hashed_password, $rol, $activo, $id]);
                } else {
                    // Si no se proporciona contraseña, no actualizarla
                    $stmt = $pdo->prepare("
                        UPDATE usuarios 
                        SET nombre = ?, email = ?, rol = ?, activo = ?
                        WHERE id = ?
                    ");
                    $stmt->execute([$nombre, $email, $rol, $activo, $id]);
                }

                logAction($id, $_SESSION['user_id'], 'ACTUALIZAR', 'Usuario actualizado');
                echo '<script>
                    Swal.fire("Éxito", "Usuario actualizado correctamente", "success").then(() => {
                        window.location.reload();
                    });
                </script>';
            }
        } catch (PDOException $e) {
            // Capturar errores de la base de datos
            $error = 'Error al procesar la solicitud: ' . $e->getMessage();
            error_log("Error al crear o actualizar usuario: " . $e->getMessage());
        }
    }

    if ($error) {
        echo '<script>Swal.fire("Error", "' . $error . '", "error");</script>';
    }
}

// Eliminar usuario
if (isset($_POST['action']) && $_POST['action'] === 'delete') {
    $id = $_POST['id'] ?? '';
    if ($id) {
        try {
            $stmt = $pdo->prepare("DELETE FROM usuarios WHERE id = ?");
            $stmt->execute([$id]);

            logAction($id, $_SESSION['user_id'], 'ELIMINAR', 'Usuario eliminado');
            echo '<script>
                Swal.fire("Éxito", "Usuario eliminado correctamente", "success").then(() => {
                    window.location.reload();
                });
            </script>';
        } catch (PDOException $e) {
            // Capturar errores de la base de datos
            $error = 'Error al eliminar usuario: ' . $e->getMessage();
            error_log("Error al eliminar usuario: " . $e->getMessage());
            echo '<script>Swal.fire("Error", "' . $error . '", "error");</script>';
        }
    }
}

// Obtener usuarios con paginación
$page = $_GET['page'] ?? 1;
$limit = 10;
$offset = ($page - 1) * $limit;

$stmt = $pdo->prepare("
    SELECT * FROM usuarios 
    ORDER BY fecha_registro DESC
    LIMIT ? OFFSET ?
");
$stmt->execute([$limit, $offset]);
$usuarios_list = $stmt->fetchAll();

// Contar total
$total = $pdo->query("SELECT COUNT(*) FROM usuarios")->fetchColumn();
$total_pages = ceil($total / $limit);
?>

<div class="container-fluid">
    <div class="row">
        <div class="col-12">
            <div class="d-flex justify-content-between align-items-center mb-4">
                <h1><i class="fas fa-users"></i> Gestión de Usuarios</h1>
                <button class="btn btn-primary" onclick="newUsuario()">
                    <i class="fas fa-plus"></i> Nuevo Usuario
                </button>
            </div>
            
            <!-- Tabla de usuarios -->
            <div class="card">
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-striped">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Nombre</th>
                                    <th>Email</th>
                                    <th>Rol</th>
                                    <th>Estado</th>
                                    <th>Fecha Registro</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                <?php foreach ($usuarios_list as $usuario): ?>
                                <tr>
                                    <td><?php echo $usuario['id']; ?></td>
                                    <td><?php echo htmlspecialchars($usuario['nombre']); ?></td>
                                    <td><?php echo htmlspecialchars($usuario['email']); ?></td>
                                    <td><?php echo htmlspecialchars(ucfirst($usuario['rol'])); ?></td>
                                    <td>
                                        <span class="badge <?php echo $usuario['activo'] ? 'bg-success' : 'bg-danger'; ?>">
                                            <?php echo $usuario['activo'] ? 'Activo' : 'Inactivo'; ?>
                                        </span>
                                    </td>
                                    <td><?php echo date('d/m/Y H:i', strtotime($usuario['fecha_registro'])); ?></td>
                                    <td>
                                        <button class="btn btn-sm btn-info" onclick="editUsuario(<?php echo $usuario['id']; ?>)">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button class="btn btn-sm btn-danger" onclick="deleteUsuario(<?php echo $usuario['id']; ?>)">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </td>
                                </tr>
                                <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                    
                    <!-- Paginación -->
                    <?php if ($total_pages > 1): ?>
                    <nav>
                        <ul class="pagination justify-content-center">
                            <?php for ($i = 1; $i <= $total_pages; $i++): ?>
                                <li class="page-item <?php echo $i == $page ? 'active' : ''; ?>">
                                    <a class="page-link" href="?page=<?php echo $i; ?>"><?php echo $i; ?></a>
                                </li>
                            <?php endfor; ?>
                        </ul>
                    </nav>
                    <?php endif; ?>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Modal de Usuario -->
<div class="modal fade" id="usuarioModal" tabindex="-1">
    <div class="modal-dialog modal-lg">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalTitle">Nuevo Usuario</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" onclick="resetForm()"></button>
            </div>
            <form method="POST" id="usuarioForm">
                <div class="modal-body">
                    <input type="hidden" name="action" value="create" id="formAction">
                    <input type="hidden" name="id" id="usuario_id">

                    <div class="mb-3">
                        <label class="form-label">Nombre *</label>
                        <input type="text" class="form-control" name="nombre" id="usuario_nombre" required>
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Email *</label>
                        <input type="email" class="form-control" name="email" id="usuario_email" required>
                    </div>

                    <div class="mb-3">
                        <label class="form-label" id="passwordLabel">Contraseña *</label>
                        <input type="password" class="form-control" name="password" id="usuario_password" required>
                        <div class="form-text" id="passwordHelp" style="display: none;">
                            Deja vacío si no deseas cambiar la contraseña
                        </div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Rol *</label>
                        <select class="form-select" name="rol" id="usuario_rol" required>
                            <option value="estudiante">Estudiante</option>
                            <option value="profesor">Profesor</option>
                            <option value="administrador">Administrador</option>
                        </select>
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Estado *</label>
                        <div class="form-check">
                            <input class="form-check-input" type="checkbox" name="activo" id="usuario_activo" checked>
                            <label class="form-check-label">Activo</label>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal" onclick="resetForm()">Cancelar</button>
                    <button type="submit" class="btn btn-primary">Guardar</button>
                </div>
            </form>
        </div>
    </div>
</div>

<script>
let usuarioModal;

document.addEventListener('DOMContentLoaded', function() {
    usuarioModal = new bootstrap.Modal(document.getElementById('usuarioModal'));
    
    // Evento para resetear el formulario cuando se cierra el modal
    document.getElementById('usuarioModal').addEventListener('hidden.bs.modal', function () {
        resetForm();
    });
});

function newUsuario() {
    resetForm();
    document.getElementById('modalTitle').textContent = 'Nuevo Usuario';
    document.getElementById('formAction').value = 'create';
    document.getElementById('passwordLabel').textContent = 'Contraseña *';
    document.getElementById('usuario_password').required = true;
    document.getElementById('passwordHelp').style.display = 'none';
    usuarioModal.show();
}

function editUsuario(id) {
    resetForm();
    document.getElementById('modalTitle').textContent = 'Editar Usuario';
    document.getElementById('formAction').value = 'update';
    document.getElementById('usuario_id').value = id;
    document.getElementById('passwordLabel').textContent = 'Nueva Contraseña (opcional)';
    document.getElementById('usuario_password').required = false;
    document.getElementById('passwordHelp').style.display = 'block';
    
    // Mostrar indicador de carga
    Swal.fire({
        title: 'Cargando...',
        text: 'Obteniendo datos del usuario',
        allowOutsideClick: false,
        showConfirmButton: false,
        willOpen: () => {
            Swal.showLoading();
        }
    });
    
    // Obtener datos del usuario
    const url = 'get_user_ajax.php?id=' + encodeURIComponent(id);
    
    fetch(url)
        .then(response => {
            console.log('Response status:', response.status);
            console.log('Response headers:', response.headers.get('content-type'));
            
            if (!response.ok) {
                throw new Error('Error en la respuesta del servidor: ' + response.status);
            }
            
            const contentType = response.headers.get('content-type');
            if (!contentType || !contentType.includes('application/json')) {
                throw new Error('La respuesta no es JSON válido');
            }
            
            return response.json();
        })
        .then(data => {
            Swal.close(); // Cerrar el indicador de carga
            console.log('Datos recibidos:', data);
            
            if (!data.success) {
                Swal.fire("Error", data.error || "Error desconocido", "error");
                return;
            }
            
            const usuario = data.data;
            document.getElementById('usuario_nombre').value = usuario.nombre || '';
            document.getElementById('usuario_email').value = usuario.email || '';
            document.getElementById('usuario_rol').value = usuario.rol || 'estudiante';
            document.getElementById('usuario_activo').checked = usuario.activo == 1;
            
            usuarioModal.show();
        })
        .catch(error => {
            Swal.close(); // Cerrar el indicador de carga
            console.error('Error completo:', error);
            Swal.fire("Error", "Error al cargar los datos del usuario: " + error.message, "error");
        });
}

function deleteUsuario(id) {
    Swal.fire({
        title: '¿Está seguro?',
        text: "Esta acción no se puede deshacer",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    }).then((result) => {
        if (result.isConfirmed) {
            const form = document.createElement('form');
            form.method = 'POST';
            form.innerHTML = `
                <input type="hidden" name="action" value="delete">
                <input type="hidden" name="id" value="${id}">
            `;
            document.body.appendChild(form);
            form.submit();
        }
    });
}

function resetForm() {
    document.getElementById('usuarioForm').reset();
    document.getElementById('formAction').value = 'create';
    document.getElementById('usuario_id').value = '';
    document.getElementById('modalTitle').textContent = 'Nuevo Usuario';
    document.getElementById('passwordLabel').textContent = 'Contraseña *';
    document.getElementById('usuario_password').required = true;
    document.getElementById('passwordHelp').style.display = 'none';
    document.getElementById('usuario_activo').checked = true;
}
</script>

<?php require_once '../includes/footer.php'; ?>