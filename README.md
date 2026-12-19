# REPOSITORIO INSTITUCIONAL DE PROYECTOS DE INNOVACIÓN Y APLICACIÓN TECNOLÓGICA
## INSTITUTO DE EDUCACIÓN SUPERIOR PÚBLICO "ALTO HUALLAGA" (TOCACHE, SAN MARTÍN, PERÚ)

Plataforma institucional completa para el registro, administración, evaluación por rúbricas, aprobación académica, preservación digital y difusión en acceso abierto de proyectos de innovación tecnológica, investigación aplicada y desarrollo tecnológico del **IES Público "Alto Huallaga"**.

Inspirado funcionalmente en repositorios académicos universitarios profesionales (DSpace, Repositorio UTP, CONCYTEC ALICIA), con arquitectura desacoplada de metadatos interoperables basada en **Dublin Core** y el protocolo **OAI-PMH 2.0**.

---

## 1. STACK TECNOLÓGICO Y ARQUITECTURA

### Backend (PHP 8.3+ & MySQL 8)
- **Lenguaje:** PHP 8.3.30 (compatible con PHP 8.2 y 8.4).
- **Arquitectura:** MVC desacoplado con capas de **Servicios (Services)**, **Repositorios (Repositories)**, **Controladores (Controllers)**, **Modelos y DTOs**.
- **Autoloading:** Estándar **PSR-4** vía Composer (`App\\` -> `app/`).
- **Base de Datos:** MySQL 8.0 (InnoDB, `utf8mb4_unicode_ci`, claves foráneas, restricciones de integridad referencial e índices optimizados).
- **Capa de Datos:** **PDO** con sentencias preparadas contra SQL Injection y transacciones ACID.
- **Autenticación & Seguridad:** Hashing con **Argon2id**, tokens **JWT** (JSON Web Tokens) con firma HMAC-SHA256, sesiones en base de datos (`auth_sessions`), control de acceso granular **RBAC** (Role-Based Access Control) y registros de auditoría (`audit_logs`).
- **Gestión Documental:** Almacenamiento seguro fuera del web root (`storage/private/documents/`), verificación real de tipos MIME mediante `finfo`, detección de extensiones peligrosas, nombres internos con UUID v4 y sumas de verificación criptográfica **SHA-256**.

### Frontend (Vue 3 Composition API & Bootstrap 5)
- **Framework:** Vue.js 3.4+ con Composition API.
- **Enrutamiento:** Vue Router 4 (HTML5 Hash history para compatibilidad universal en Apache/cPanel sin reconfiguración del servidor web).
- **Cliente HTTP:** Axios 1.6+ con interceptores para inyección automática de Bearer Tokens y manejo de expiración de sesión.
- **Diseño & Estilos:** Bootstrap 5.3 + Bootstrap Icons + CSS3 institucional con variables temáticas (`--iah-primary: #123B6D`, `--iah-dark: #092744`, `--iah-garnet: #841F3D`, etc.).
- **Visualización de Datos:** Chart.js 4.4 para gráficos interactivos en el dashboard administrativo (evolución mensual, distribución por programa).
- **Notificaciones & Alertas:** SweetAlert2 para confirmaciones de estados, rúbricas y advertencias.
- **Visor de Documentos:** Visor embebido para expedientes PDF oficiales con controles de descarga autorizada.

---

## 2. ESTRUCTURA DEL PROYECTO

```text
repositorio/
├── app/
│   ├── Controllers/             # Controladores REST API y Web
│   │   ├── AuthController.php
│   │   ├── CommunityController.php
│   │   ├── DashboardController.php
│   │   ├── FileController.php
│   │   ├── NotificationController.php
│   │   ├── OaiPmhController.php
│   │   ├── ProjectController.php
│   │   ├── ReportController.php
│   │   └── SettingController.php
│   ├── DTO/                     # Objetos de Transferencia de Datos
│   │   ├── Request.php
│   │   └── Response.php
│   ├── Middleware/              # Pipeline de filtros HTTP
│   │   ├── AuthMiddleware.php
│   │   ├── OptionalAuthMiddleware.php
│   │   └── RateLimitMiddleware.php
│   ├── Repositories/            # Consultas a base de datos
│   │   ├── CommunityRepository.php
│   │   ├── ProjectRepository.php
│   │   └── ReportRepository.php
│   └── Services/                # Lógica de negocio pura
│       ├── AuditService.php
│       ├── AuthService.php
│       ├── CitationService.php
│       ├── ConfigService.php
│       ├── Database.php
│       ├── DublinCoreService.php
│       ├── Router.php
│       ├── StateMachineService.php
│       └── StorageService.php
├── bootstrap/                   # Inicializadores y helpers
│   └── helpers.php
├── config/                      # Archivos de configuración
│   ├── app.php
│   ├── database.php
│   └── institution.php
├── database/                    # Migraciones y seeders
│   ├── cli.php                  # CLI de gestión de base de datos
│   ├── migrations/
│   │   └── 001_create_all_tables.sql
│   └── seeders/
│       ├── 01_RolesAndPermissionsSeeder.php
│       ├── 02_AcademicProgramsAndCommunitiesSeeder.php
│       ├── 03_SystemSettingsAndRubricsSeeder.php
│       └── 04_ProjectsAndFilesSeeder.php
├── public/                      # Web root público
│   ├── assets/
│   │   └── js/                  # SPA Frontend Vue 3
│   │       ├── api.js
│   │       ├── app.js
│   │       └── views/
│   ├── index.php                # Front Controller
│   └── .htaccess                # Mod_rewrite y cabeceras de seguridad
├── routes/                      # Enrutamiento centralizado
│   ├── api.php
│   └── web.php
├── storage/                     # Almacenamiento protegido
│   ├── cache/
│   ├── logs/
│   └── private/documents/       # Expedientes e informes PDF privados
├── tests/                       # Suite de pruebas automatizadas
│   └── run_tests.php
├── .env.example
├── composer.json
└── README.md
```

---

## 3. MODELO DE DATOS (41 TABLAS RELACIONALES)

1. **Seguridad y RBAC:**
   `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `auth_sessions`, `password_reset_tokens`, `audit_logs`.
2. **Organización Académica:**
   `academic_programs`, `academic_periods`, `communities`, `collections`, `research_lines`, `project_types`.
3. **Proyectos y Metadatos:**
   `projects`, `project_authors`, `project_advisors`, `project_keywords`, `project_research_lines`, `project_metadata`, `project_status_history`.
4. **Documentos y Versionado:**
   `project_files`, `file_versions`, `file_access_policies`, `publication_authorizations`.
5. **Evaluación Académica:**
   `evaluation_assignments`, `evaluation_rubrics`, `evaluation_criteria`, `evaluations`, `evaluation_scores`, `project_observations`, `observation_responses`.
6. **Métricas y Repositorio:**
   `persistent_identifiers`, `project_views`, `file_downloads`, `citation_exports`.
7. **Sistema e Integraciones:**
   `notifications`, `notification_preferences`, `system_settings`, `backup_records`, `integration_logs`.

---

## 4. COMUNIDADES Y COLECCIONES INICIALES

### 4.1 Arquitectura de Plataformas y Servicios de Tecnologías de Información (APSTI)
- Desarrollo de Software
- Aplicaciones Web
- Aplicaciones Móviles
- Redes y Telecomunicaciones
- Ciberseguridad
- Inteligencia Artificial
- Infraestructura Tecnológica
- Automatización de Procesos
- Innovación Tecnológica

### 4.2 Farmacia Técnica
- Innovación Farmacéutica
- Gestión de Establecimientos Farmacéuticos
- Salud Comunitaria
- Control de Calidad
- Proyectos de Investigación Aplicada

### 4.3 Producción Agropecuaria
- Innovación Agrícola
- Producción Pecuaria
- Tecnologías Agropecuarias
- Sostenibilidad Ambiental
- Emprendimientos Agroindustriales

### 4.4 Asistencia Administrativa
- Innovación Administrativa
- Gestión Documental
- Transformación Digital
- Gestión Empresarial
- Emprendimiento
- Mejora de Procesos

---

## 5. MÁQUINA DE ESTADOS Y FLUJO DE EVALUACIÓN

```mermaid
stateDiagram-v2
    [*] --> Borrador: Estudiante crea proyecto
    Borrador --> Enviado: Envío formal
    Enviado --> En_Revision_Documental: Coordinador recibe
    En_Revision_Documental --> Observado: Faltan requisitos
    Observado --> Subsanado: Estudiante responde
    Subsanado --> En_Revision_Documental: Nueva validación
    En_Revision_Documental --> En_Evaluacion_Academica: Requisitos Conformes
    En_Evaluacion_Academica --> Aprobado: Jurado califica (≥ 13.0)
    En_Evaluacion_Academica --> Observado: Jurado observa expediente
    En_Evaluacion_Academica --> Rechazado: Jurado rechaza (< 13.0)
    Aprobado --> Publicado: Administrador verifica y difunde
    Publicado --> Embargado: Reserva temporal
    Embargado --> Publicado: Levantamiento de embargo
    Publicado --> Retirado: Procedimiento administrativo
```

---

## 6. CREDENCIALES DE ACCESO INICIALES

El seeder inicial genera usuarios pre-configurados para evaluar todos los roles del sistema:

| Rol | Correo Electrónico | Contraseña |
| :--- | :--- | :--- |
| **Super Administrador** | `admin@iesaltohuallaga.edu.pe` | `Admin2026!` |
| **Admin del Repositorio** | `repo.admin@iesaltohuallaga.edu.pe` | `RepoAdmin2026!` |
| **Coordinador Académico (APSTI)** | `coordinador.apsti@iesaltohuallaga.edu.pe` | `Coord2026!` |
| **Docente Asesor** | `asesor.sistemas@iesaltohuallaga.edu.pe` | `Asesor2026!` |
| **Jurado Evaluador** | `jurado.docente@iesaltohuallaga.edu.pe` | `Jurado2026!` |
| **Estudiante / Autor (APSTI)** | `estudiante1@iesaltohuallaga.edu.pe` | `Estudiante2026!` |
| **Estudiante / Autor (Agro)** | `estudiante2@iesaltohuallaga.edu.pe` | `Estudiante2026!` |

> *Nota:* En la pantalla de inicio de sesión (`/#/login`), se incluye un panel de botones rápidos para cargar directamente las credenciales de prueba con un solo clic.

### 6.1 Módulos de Gestión SuperAdmin en el Panel de Control
El panel administrativo (`/#/admin/dashboard`) integra pestañas dedicadas de gestión integral:
1. **Monitoreo y Proyectos:** KPIs analíticos en tiempo real, gráficas dinámicas de registro mensual y proyectos por programa, y bandeja de dictamen documental (observar, subsanar, autorizar publicación).
2. **Gestión de Usuarios:** Creación de usuarios con hash criptográfico Argon2id, asignación de roles RBAC, filtrado en tiempo real, restablecimiento seguro de contraseñas y activación/desactivación de cuentas.
3. **Roles y Permisos:** Matriz de los 7 roles institucionales con desglose de permisos y conteo de usuarios vinculados.
4. **Programas de Estudio:** Mantenimiento de carreras profesionales técnicas del instituto (código, denominación oficial, proyectos y estado activo/inactivo).
5. **Comunidades y Colecciones:** Creación y asociación jerárquica de comunidades institucionales y colecciones temáticas según estándares internacionales.
6. **Configuración Institucional:** Ajuste de identidad visual, prefijo Handle y parámetros de interoperabilidad OAI-PMH.

---

## 7. GUÍA DE INSTALACIÓN Y DESPLIEGUE

### A. Entorno Local MAMP (macOS)
1. Iniciar Apache y MySQL 8 en MAMP (puertos por defecto: Apache `8888`, MySQL `8889` o socket `/Applications/MAMP/tmp/mysql/mysql.sock`).
2. Clonar o ubicar el repositorio en: `/Applications/MAMP/htdocs/repositorio`.
3. Copiar el archivo de configuración:
   ```bash
   cp .env.example .env
   ```
4. Generar el autoloader PSR-4 con Composer:
   ```bash
   composer dump-autoload
   ```
5. Ejecutar migraciones y datos semilla en la base de datos:
   ```bash
   php database/cli.php migrate
   php database/cli.php seed
   ```
6. Abrir en el navegador:
   `http://localhost:8888/repositorio/public/`

---

### B. Despliegue en Hosting cPanel
1. **Subir archivos:** Subir el código fuente a una carpeta fuera de `public_html` (ej: `/home/usuario/repositorio_app`), y copiar el contenido de `public/` dentro de `public_html` (o configurar un subdominio que apunte a `public/`).
2. **Crear Base de Datos:** En cPanel -> Bases de datos MySQL -> Crear `usuario_repositorio` y asignar usuario con privilegios completos.
3. **Configurar .env:**
   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_DATABASE=usuario_repositorio
   DB_USERNAME=usuario_db
   DB_PASSWORD=ContraseñaSegura!
   APP_URL=https://repositorio.iesaltohuallaga.edu.pe
   ```
4. **Importar Tablas:** Ejecutar vía Terminal de cPanel `php database/cli.php migrate && php database/cli.php seed`, o importar el script `database/migrations/001_create_all_tables.sql` desde phpMyAdmin.
5. **Permisos de Almacenamiento:**
   Asegurar permisos `775` en la carpeta `storage/private/documents`, `storage/logs` y `storage/cache`.

---

### C. Despliegue en Servidor VPS (Ubuntu 22.04 / 24.04 LTS + Nginx o Apache)
1. Instalar dependencias del sistema:
   ```bash
   sudo apt update && sudo apt install -y php8.3-fpm php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl php8.3-gd mysql-server nginx composer
   ```
2. Clonar en `/var/www/repositorio-alto-huallaga`.
3. Otorgar permisos al usuario del servidor web (`www-data`):
   ```bash
   sudo chown -R www-data:www-data /var/www/repositorio-alto-huallaga/storage
   sudo chmod -R 775 /var/www/repositorio-alto-huallaga/storage
   ```
4. Configurar bloque Nginx con soporte de rewrite y buffers para streams:
   ```nginx
   server {
       listen 80;
       server_name repositorio.iesaltohuallaga.edu.pe;
       root /var/www/repositorio-alto-huallaga/public;
       index index.php;

       location / {
           try_files $uri $uri/ /index.php?$query_string;
       }

       location ~ \.php$ {
           include snippets/fastcgi-php.conf;
           fastcgi_pass unix:/var/run/php/php8.3-fpm.sock;
       }
   }
   ```
5. Emitir certificado SSL gratuito con Let's Encrypt:
   ```bash
   sudo certbot --nginx -d repositorio.iesaltohuallaga.edu.pe
   ```

---

## 8. EJECUCIÓN DE PRUEBAS AUTOMATIZADAS

El sistema cuenta con una suite integral de 28 pruebas unitarias y de integración que validan:
- Conexión real a MySQL 8.
- Autenticación y generación de JWT.
- Control RBAC de permisos.
- Jerarquía de comunidades y colecciones.
- Búsqueda simple y avanzada.
- Formatos de citación APA 7, BibTeX y RIS.
- Reglas y transiciones de la máquina de estados.
- Registro de proyectos y autores.
- Extracción de metadatos Dublin Core y OAI-PMH 2.0.
- Cálculo de KPIs y métricas en tiempo real.

Para ejecutar las pruebas:
```bash
php tests/run_tests.php
```

---

## 9. CUMPLIMIENTO LEGAL Y DE PRIVACIDAD

El Repositorio Institucional del IES Alto Huallaga implementa de forma nativa los principios de la **Ley N.° 29733, Ley de Protección de Datos Personales del Perú**:
- Los números de DNI, correos electrónicos privados y datos de contacto de estudiantes y docentes se almacenan cifrados y **nunca se exponen en las vistas públicas ni en los metadatos de exportación pública**.
- Los documentos son sometidos a políticas de acceso (`public`, `restricted`, `embargoed`). Los archivos con acceso restringido exigen autenticación y autorización previa mediante middleware en el backend.
- Los metadatos interoperables se generan en estricto apego a las directivas del Sistema Nacional de Información de Educación Superior y CONCYTEC.

---
© 2026 **Instituto de Educación Superior Público "Alto Huallaga"** — Tocache, San Martín, Perú.
