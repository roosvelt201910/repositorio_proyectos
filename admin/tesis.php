<?php
$page_title = 'Tesis';
require_once '../includes/header.php';
requireAdmin(); // Solo administradores pueden acceder

// Procesar acciones (crear, actualizar, eliminar)
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';
    $titulo = cleanInput($_POST['titulo'] ?? '');
    $descripcion = cleanInput($_POST['descripcion'] ?? '');
    $autor = cleanInput($_POST['autor'] ?? '');
    $fecha_publicacion = $_POST['fecha_publicacion'] ?? '';
    $categoria_id = $_POST['categoria_id'] ?? '';
    $estado = $_POST['estado'] ?? 'pendiente';
    $error = ''; // Variable para manejar errores

    // Validación de los campos
    if (empty($titulo) || empty($descripcion) || empty($autor) || empty($fecha_publicacion) || empty($categoria_id)) {
        $error = 'Todos los campos obligatorios deben ser completados.';
    }

    if (!$error) {
        try {
            if ($action === 'create') {
                // Manejar archivo
                if (isset($_FILES['archivo']) && $_FILES['archivo']['error'] === UPLOAD_ERR_OK) {
                    // Asegurarse de que el directorio de subida existe
                    $upload_dir = __DIR__ . '/../uploads/';
                    if (!is_dir($upload_dir)) {
                        mkdir($upload_dir, 0777, true); // Crear el directorio si no existe
                    }

                    // Validar el archivo (extensión, tamaño)
                    $file_ext = strtolower(pathinfo($_FILES['archivo']['name'], PATHINFO_EXTENSION));
                    $allowed_ext = ['pdf', 'docx', 'doc'];
                    if (!in_array($file_ext, $allowed_ext)) {
                        $error = 'Solo se permiten archivos PDF, DOCX o DOC.';
                    }

                    if ($_FILES['archivo']['size'] > 10 * 1024 * 1024) { // 10MB
                        $error = 'El archivo es demasiado grande.';
                    }

                    if (!$error) {
                        // Crear un nombre único para el archivo
                        $file_name = uniqid() . '.' . $file_ext;
                        $file_path = $upload_dir . $file_name;

                        // Mover el archivo al directorio de subida
                        if (move_uploaded_file($_FILES['archivo']['tmp_name'], $file_path)) {
                            // Insertar datos en la base de datos
                            $stmt = $pdo->prepare("
                                INSERT INTO tesis (titulo, descripcion, autor, fecha_publicacion, categoria_id, estado, archivo_nombre, archivo_ruta, usuario_id)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                            ");
                            $stmt->execute([
                                $titulo, $descripcion, $autor, $fecha_publicacion,
                                $categoria_id, $estado, $file_name,
                                $file_path, $_SESSION['user_id']
                            ]);

                            $tesis_id = $pdo->lastInsertId(); // Obtener el ID de la última tesis insertada
                            logAction($tesis_id, $_SESSION['user_id'], 'CREAR', 'Tesis creada');
                            echo '<script>
                                Swal.fire("Éxito", "Tesis creada correctamente", "success").then(() => {
                                    window.location.reload();
                                });
                            </script>';
                        } else {
                            $error = 'Error al mover el archivo al servidor.';
                        }
                    }
                } else {
                    $error = 'No se ha subido un archivo válido.';
                }
            } elseif ($action === 'update') {
                // Actualizar tesis
                $id = $_POST['id'] ?? '';
                $stmt = $pdo->prepare("
                    UPDATE tesis 
                    SET titulo = ?, descripcion = ?, autor = ?, fecha_publicacion = ?, categoria_id = ?, estado = ?
                    WHERE id = ?
                ");
                $stmt->execute([$titulo, $descripcion, $autor, $fecha_publicacion, $categoria_id, $estado, $id]);

                logAction($id, $_SESSION['user_id'], 'ACTUALIZAR', 'Tesis actualizada');
                echo '<script>
                    Swal.fire("Éxito", "Tesis actualizada correctamente", "success").then(() => {
                        window.location.reload();
                    });
                </script>';
            } elseif ($action === 'delete') {
                // Eliminar tesis
                $id = $_POST['id'] ?? '';
                
                // Obtener archivo para eliminarlo
                $stmt = $pdo->prepare("SELECT archivo_ruta FROM tesis WHERE id = ?");
                $stmt->execute([$id]);
                $tesis = $stmt->fetch();
                
                if ($tesis && $tesis['archivo_ruta'] && file_exists($tesis['archivo_ruta'])) {
                    unlink($tesis['archivo_ruta']); // Eliminar el archivo
                }
                
                // Eliminar la tesis de la base de datos
                $stmt = $pdo->prepare("DELETE FROM tesis WHERE id = ?");
                $stmt->execute([$id]);

                logAction($id, $_SESSION['user_id'], 'ELIMINAR', 'Tesis eliminada');
                echo '<script>
                    Swal.fire("Éxito", "Tesis eliminada correctamente", "success").then(() => {
                        window.location.reload();
                    });
                </script>';
            }
        } catch (PDOException $e) {
            // Capturar errores de la base de datos
            $error = 'Error en la base de datos: ' . $e->getMessage();
            error_log("Error al insertar datos: " . $e->getMessage());
        }
    }

    if ($error) {
        echo '<script>Swal.fire("Error", "' . $error . '", "error");</script>';
    }
}

// Obtener tesis con paginación
$page = $_GET['page'] ?? 1;
$limit = 10;
$offset = ($page - 1) * $limit;

$stmt = $pdo->prepare("
    SELECT t.*, c.nombre as categoria_nombre, u.nombre as usuario_nombre
    FROM tesis t
    LEFT JOIN categorias c ON t.categoria_id = c.id
    LEFT JOIN usuarios u ON t.usuario_id = u.id
    ORDER BY t.fecha_creacion DESC
    LIMIT ? OFFSET ?
");
$stmt->execute([$limit, $offset]);
$tesis_list = $stmt->fetchAll();

// Contar total
$total = $pdo->query("SELECT COUNT(*) FROM tesis")->fetchColumn();
$total_pages = ceil($total / $limit);

// Obtener categorías para el formulario
$categorias = $pdo->query("SELECT * FROM categorias WHERE activa = 1 ORDER BY nombre")->fetchAll();
?>

<!-- HTML para la tabla de tesis y modal para crear/editar -->
<div class="container-fluid">
    <div class="row">
        <div class="col-12">
            <div class="d-flex justify-content-between align-items-center mb-4">
                <h1><i class="fas fa-file-alt"></i> Gestión de Tesis</h1>
                <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#tesisModal">
                    <i class="fas fa-plus"></i> Nueva Tesis
                </button>
            </div>
            
            <!-- Tabla de tesis -->
            <div class="card">
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-striped">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Título</th>
                                    <th>Autor</th>
                                    <th>Categoría</th>
                                    <th>Estado</th>
                                    <th>Fecha</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                <?php foreach ($tesis_list as $tesis): ?>
                                <tr>
                                    <td><?php echo $tesis['id']; ?></td>
                                    <td><?php echo htmlspecialchars($tesis['titulo']); ?></td>
                                    <td><?php echo htmlspecialchars($tesis['autor']); ?></td>
                                    <td><span class="badge bg-info"><?php echo htmlspecialchars($tesis['categoria_nombre']); ?></span></td>
                                    <td>
                                        <?php
                                        $badge_class = [
                                            'pendiente' => 'warning',
                                            'aprobado' => 'success',
                                            'rechazado' => 'danger'
                                        ][$tesis['estado']] ?? 'secondary';
                                        ?>
                                        <span class="badge bg-<?php echo $badge_class; ?>">
                                            <?php echo ucfirst($tesis['estado']); ?>
                                        </span>
                                    </td>
                                    <td><?php echo date('d/m/Y', strtotime($tesis['fecha_publicacion'])); ?></td>
                                    <td>
                                        <button class="btn btn-sm btn-info" onclick="editTesis(<?php echo $tesis['id']; ?>)">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button class="btn btn-sm btn-danger" onclick="deleteTesis(<?php echo $tesis['id']; ?>)">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                        <?php if ($tesis['archivo_nombre']): ?>
                                            <a href="<?php echo SITE_URL; ?>/download.php?id=<?php echo $tesis['id']; ?>" 
                                               class="btn btn-sm btn-success">
                                                <i class="fas fa-download"></i>
                                            </a>
                                        <?php endif; ?>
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

<!-- Modal de Tesis -->
<div class="modal fade" id="tesisModal" tabindex="-1" aria-labelledby="tesisModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="tesisModalLabel">Crear / Editar Tesis</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <form id="tesisForm" method="POST" enctype="multipart/form-data">
                <div class="modal-body">
                    <input type="hidden" name="action" id="action" value="create">
                    <input type="hidden" name="id" id="tesis_id">

                    <div class="mb-3">
                        <label for="titulo" class="form-label">Título *</label>
                        <input type="text" class="form-control" name="titulo" id="titulo" required>
                    </div>

                    <div class="mb-3">
                        <label for="descripcion" class="form-label">Descripción *</label>
                        <textarea class="form-control" name="descripcion" id="descripcion" rows="3" required></textarea>
                    </div>

                    <div class="row">
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label for="autor" class="form-label">Autor *</label>
                                <input type="text" class="form-control" name="autor" id="autor" required>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label for="fecha_publicacion" class="form-label">Fecha de Publicación *</label>
                                <input type="date" class="form-control" name="fecha_publicacion" id="fecha_publicacion" required>
                            </div>
                        </div>
                    </div>

                    <div class="row">
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label for="categoria_id" class="form-label">Categoría *</label>
                                <select class="form-select" name="categoria_id" id="categoria_id" required>
                                    <option value="">Seleccione...</option>
                                    <?php foreach ($categorias as $cat): ?>
                                        <option value="<?php echo $cat['id']; ?>">
                                            <?php echo htmlspecialchars($cat['nombre']); ?>
                                        </option>
                                    <?php endforeach; ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label for="estado" class="form-label">Estado</label>
                                <select class="form-select" name="estado" id="estado">
                                    <option value="pendiente">Pendiente</option>
                                    <option value="aprobado">Aprobado</option>
                                    <option value="rechazado">Rechazado</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div class="mb-3" id="archivo_group">
                        <label for="archivo" class="form-label">Archivo (PDF, DOCX) *</label>
                        <div id="file-drop-area" class="border p-3" style="border-radius: 5px; border-color: #ccc;">
                            <i class="fas fa-cloud-upload-alt fa-2x text-primary"></i>
                            <br>
                            <input type="file" class="form-control" name="archivo" id="archivo" accept=".pdf,.docx,.doc" style="display:none;">
                            <span id="file-drop-text">Arrastra y suelta un archivo aquí o selecciona uno.</span>
                        </div>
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
// Función para cargar los datos de la tesis en el modal de edición
function editTesis(id) {
    fetch('get_tesis_data.php?id=' + id)
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire("Error", data.error, "error");
                return;
            }

            // Rellenar los campos del formulario con los datos obtenidos
            document.querySelector('input[name="action"]').value = 'update';
            document.querySelector('#tesis_id').value = data.id;
            document.querySelector('#titulo').value = data.titulo;
            document.querySelector('#descripcion').value = data.descripcion;
            document.querySelector('#autor').value = data.autor;
            document.querySelector('#fecha_publicacion').value = data.fecha_publicacion;
            document.querySelector('#categoria_id').value = data.categoria_id;
            document.querySelector('#estado').value = data.estado;

            // Mostrar el modal de edición
            var modal = new bootstrap.Modal(document.getElementById('tesisModal'));
            modal.show();
        })
        .catch(error => {
            console.error('Error al obtener los datos de la tesis:', error);
            Swal.fire("Error", "Hubo un problema al cargar los datos de la tesis.", "error");
        });
}

// Función para eliminar tesis
function deleteTesis(id) {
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

// Configurar el área de arrastrar y soltar
const dropArea = document.getElementById('file-drop-area');
const fileInput = document.getElementById('archivo');
const fileDropText = document.getElementById('file-drop-text');

// Prevenir los eventos predeterminados para evitar que el archivo se abra en una nueva ventana
dropArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropArea.classList.add('bg-light');
});

dropArea.addEventListener('dragleave', () => {
    dropArea.classList.remove('bg-light');
});

dropArea.addEventListener('drop', (e) => {
    e.preventDefault();
    dropArea.classList.remove('bg-light');
    const file = e.dataTransfer.files[0];
    if (file) {
        fileInput.files = e.dataTransfer.files;
        fileDropText.textContent = `Archivo seleccionado: ${file.name}`;
    }
});

// Hacer clic en el área de arrastre para abrir el selector de archivos
dropArea.addEventListener('click', () => {
    fileInput.click();
});

// Hacer que el input de archivo sea visible si se selecciona un archivo
fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (file) {
        fileDropText.textContent = `Archivo seleccionado: ${file.name}`;
    }
});
</script>

<?php require_once '../includes/footer.php'; ?>
