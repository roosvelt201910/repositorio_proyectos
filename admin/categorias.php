<?php
$page_title = 'Categorías';
require_once '../includes/header.php';
requireAdmin(); // Solo administradores pueden acceder

// Procesar acciones (crear, actualizar, eliminar)
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';
    $nombre = cleanInput($_POST['nombre'] ?? '');
    $descripcion = cleanInput($_POST['descripcion'] ?? '');
    $estado = $_POST['estado'] ?? '1'; // Por defecto, activa
    $error = ''; // Variable para manejar errores

    // Validación de los campos
    if (empty($nombre)) {
        $error = 'El nombre de la categoría es obligatorio.';
    }

    // Verificar si el nombre de la categoría ya existe (solo en creación o actualización de nombre)
    if ($action === 'create') {
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM categorias WHERE nombre = ?");
        $stmt->execute([$nombre]);
        $count = $stmt->fetchColumn();

        if ($count > 0) {
            $error = 'Ya existe una categoría con ese nombre.';
        }
    } elseif ($action === 'update') {
        $id = $_POST['id'] ?? '';
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM categorias WHERE nombre = ? AND id != ?");
        $stmt->execute([$nombre, $id]);
        $count = $stmt->fetchColumn();

        if ($count > 0) {
            $error = 'Ya existe una categoría con ese nombre.';
        }
    }

    if (!$error) {
        try {
            if ($action === 'create') {
                // Insertar nueva categoría
                $stmt = $pdo->prepare("INSERT INTO categorias (nombre, descripcion, activa) VALUES (?, ?, ?)");
                $stmt->execute([$nombre, $descripcion, $estado]);

                logAction($pdo->lastInsertId(), $_SESSION['user_id'], 'CREAR', 'Categoría creada');
                echo '<script>
                    Swal.fire("Éxito", "Categoría creada correctamente", "success").then(() => {
                        window.location.reload();
                    });
                </script>';
            } elseif ($action === 'update') {
                // Actualizar categoría
                $id = $_POST['id'] ?? '';
                $stmt = $pdo->prepare("UPDATE categorias SET nombre = ?, descripcion = ?, activa = ? WHERE id = ?");
                $stmt->execute([$nombre, $descripcion, $estado, $id]);

                logAction($id, $_SESSION['user_id'], 'ACTUALIZAR', 'Categoría actualizada');
                echo '<script>
                    Swal.fire("Éxito", "Categoría actualizada correctamente", "success").then(() => {
                        window.location.reload();
                    });
                </script>';
            } elseif ($action === 'delete') {
                // Eliminar categoría
                $id = $_POST['id'] ?? '';

                if ($id) {
                    $stmt = $pdo->prepare("DELETE FROM categorias WHERE id = ?");
                    $stmt->execute([$id]);

                    logAction($id, $_SESSION['user_id'], 'ELIMINAR', 'Categoría eliminada');
                    echo '<script>
                        Swal.fire("Éxito", "Categoría eliminada correctamente", "success").then(() => {
                            window.location.reload();
                        });
                    </script>';
                }
            }
        } catch (PDOException $e) {
            $error = 'Error en la base de datos: ' . $e->getMessage();
            error_log("Error al procesar datos: " . $e->getMessage());
        }
    }

    if ($error) {
        echo '<script>Swal.fire("Error", "' . $error . '", "error");</script>';
    }
}

// Obtener categorías
$stmt = $pdo->prepare("SELECT * FROM categorias ORDER BY nombre");
$stmt->execute();
$categorias_list = $stmt->fetchAll();
?>

<!-- HTML para la gestión de categorías -->
<div class="container-fluid">
    <div class="row">
        <div class="col-12">
            <div class="d-flex justify-content-between align-items-center mb-4">
                <h1><i class="fas fa-tags"></i> Gestión de Categorías</h1>
                <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#categoriaModal">
                    <i class="fas fa-plus"></i> Nueva Categoría
                </button>
            </div>
            
            <!-- Tabla de categorías -->
            <div class="card">
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-striped">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Nombre</th>
                                    <th>Descripción</th>
                                    <th>Estado</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                <?php foreach ($categorias_list as $categoria): ?>
                                <tr>
                                    <td><?php echo $categoria['id']; ?></td>
                                    <td><?php echo htmlspecialchars($categoria['nombre']); ?></td>
                                    <td><?php echo htmlspecialchars($categoria['descripcion']); ?></td>
                                    <td>
                                        <span class="badge <?php echo $categoria['activa'] ? 'bg-success' : 'bg-danger'; ?>">
                                            <?php echo $categoria['activa'] ? 'Activa' : 'Inactiva'; ?>
                                        </span>
                                    </td>
                                    <td>
                                        <button class="btn btn-sm btn-info" onclick="editCategoria(<?php echo $categoria['id']; ?>)">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button class="btn btn-sm btn-danger" onclick="deleteCategoria(<?php echo $categoria['id']; ?>)">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </td>
                                </tr>
                                <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Modal de Categoría -->
<div class="modal fade" id="categoriaModal" tabindex="-1" aria-labelledby="categoriaModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="categoriaModalLabel">Crear / Editar Categoría</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <form id="categoriaForm" method="POST">
                <div class="modal-body">
                    <input type="hidden" name="action" id="action" value="create">
                    <input type="hidden" name="id" id="categoria_id">

                    <div class="mb-3">
                        <label for="nombre" class="form-label">Nombre *</label>
                        <input type="text" class="form-control" name="nombre" id="nombre" required>
                    </div>

                    <div class="mb-3">
                        <label for="descripcion" class="form-label">Descripción</label>
                        <textarea class="form-control" name="descripcion" id="descripcion" rows="3"></textarea>
                    </div>

                    <div class="mb-3">
                        <label for="estado" class="form-label">Estado</label>
                        <select class="form-select" name="estado" id="estado">
                            <option value="1">Activa</option>
                            <option value="0">Inactiva</option>
                        </select>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-primary">Guardar</button>
                </div>
            </form>
        </div>
    </div>
</div>

<script>
// Función para cargar los datos de la categoría en el modal de edición
function editCategoria(id) {
    fetch('get_categoria_data.php?id=' + id)
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire("Error", data.error, "error");
                return;
            }

            // Rellenar los campos del formulario con los datos obtenidos
            document.querySelector('input[name="action"]').value = 'update';
            document.querySelector('#categoria_id').value = data.id;
            document.querySelector('#nombre').value = data.nombre;
            document.querySelector('#descripcion').value = data.descripcion;
            document.querySelector('#estado').value = data.activa ? '1' : '0';

            // Mostrar el modal de edición
            var modal = new bootstrap.Modal(document.getElementById('categoriaModal'));
            modal.show();
        })
        .catch(error => {
            console.error('Error al obtener los datos de la categoría:', error);
            Swal.fire("Error", "Hubo un problema al cargar los datos de la categoría.", "error");
        });
}

// Función para eliminar categoría
function deleteCategoria(id) {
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
</script>

<?php require_once '../includes/footer.php'; ?>
