-- Crear base de datos
CREATE DATABASE IF NOT EXISTS repositorio_tesis;
USE repositorio_tesis;

-- Tabla de usuarios
CREATE TABLE usuarios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    rol ENUM('administrador', 'estudiante', 'profesor') DEFAULT 'estudiante',
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    activo BOOLEAN DEFAULT TRUE
);

-- Tabla de categorías
CREATE TABLE categorias (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    activa BOOLEAN DEFAULT TRUE
);

-- Tabla de tesis/proyectos
CREATE TABLE tesis (
    id INT PRIMARY KEY AUTO_INCREMENT,
    titulo VARCHAR(255) NOT NULL,
    descripcion TEXT NOT NULL,
    autor VARCHAR(150) NOT NULL,
    fecha_publicacion DATE NOT NULL,
    estado ENUM('pendiente', 'aprobado', 'rechazado') DEFAULT 'pendiente',
    archivo_nombre VARCHAR(255),
    archivo_ruta VARCHAR(500),
    categoria_id INT,
    usuario_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE SET NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_titulo (titulo),
    INDEX idx_autor (autor),
    INDEX idx_fecha (fecha_publicacion)
);

-- Tabla de historial de cambios
CREATE TABLE historial_cambios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    tesis_id INT,
    usuario_id INT,
    accion VARCHAR(50) NOT NULL,
    descripcion TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tesis_id) REFERENCES tesis(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);

-- Insertar datos de ejemplo
INSERT INTO usuarios (nombre, email, password, rol) VALUES
('Admin Sistema', 'admin@sistema.com', '$2y$10$YKnQ1M9/HxWZt7GvG5Ry8.wHqPkNzXRf/N3xKlLN4mYhZqNzP5Kxm', 'administrador'),
('Juan Pérez', 'juan@estudiante.com', '$2y$10$YKnQ1M9/HxWZt7GvG5Ry8.wHqPkNzXRf/N3xKlLN4mYhZqNzP5Kxm', 'estudiante'),
('Dra. María García', 'maria@profesor.com', '$2y$10$YKnQ1M9/HxWZt7GvG5Ry8.wHqPkNzXRf/N3xKlLN4mYhZqNzP5Kxm', 'profesor');

-- Password por defecto: admin123

INSERT INTO categorias (nombre, descripcion) VALUES
('Informática', 'Proyectos relacionados con ciencias de la computación y tecnología'),
('Ingeniería', 'Proyectos de diversas ramas de la ingeniería'),
('Ciencias Sociales', 'Investigaciones en psicología, sociología, antropología, etc.'),
('Ciencias Naturales', 'Proyectos de biología, química, física, etc.'),
('Administración', 'Proyectos de administración de empresas y negocios');

-- Vistas útiles
CREATE VIEW v_tesis_completa AS
SELECT 
    t.*,
    c.nombre as categoria_nombre,
    u.nombre as usuario_nombre,
    u.email as usuario_email
FROM tesis t
LEFT JOIN categorias c ON t.categoria_id = c.id
LEFT JOIN usuarios u ON t.usuario_id = u.id;