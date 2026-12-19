-- =====================================================================
-- REPOSITORIO INSTITUCIONAL DE PROYECTOS DE INNOVACIÓN Y APLICACIÓN TECNOLÓGICA
-- IES ALTO HUALLAGA - TOCACHE, SAN MARTÍN, PERÚ
-- MIGRACIÓN PRINCIPAL DE TABLAS RELACIONALES (MySQL 8 / InnoDB / UTF8mb4)
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- 1. SEGURIDAD Y CONTROL DE ACCESO (RBAC)
-- ---------------------------------------------------------------------

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS auth_sessions;
DROP TABLE IF EXISTS user_roles;
DROP TABLE IF EXISTS role_permissions;
DROP TABLE IF EXISTS permissions;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(60) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    dni VARCHAR(20) NULL UNIQUE,
    student_code VARCHAR(30) NULL,
    phone VARCHAR(30) NULL,
    address VARCHAR(255) NULL,
    city VARCHAR(100) NULL DEFAULT 'Tocache',
    biography TEXT NULL,
    orcid VARCHAR(30) NULL,
    specialty VARCHAR(150) NULL,
    avatar VARCHAR(255) NULL,
    status ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
    email_verified_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_status (status),
    INDEX idx_users_email (email),
    INDEX idx_users_student_code (student_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE roles (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    slug VARCHAR(50) NOT NULL UNIQUE,
    description TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permissions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(80) NOT NULL UNIQUE,
    module VARCHAR(50) NOT NULL,
    description TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_perm_module (module)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE role_permissions (
    role_id INT UNSIGNED NOT NULL,
    permission_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
    CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_roles (
    user_id BIGINT UNSIGNED NOT NULL,
    role_id INT UNSIGNED NOT NULL,
    academic_program_id INT UNSIGNED NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_ur_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_ur_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_sessions (
    id VARCHAR(128) PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent TEXT NULL,
    payload LONGTEXT NULL,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sess_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_sess_user (user_id),
    INDEX idx_sess_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_reset_tokens (
    email VARCHAR(150) NOT NULL,
    token VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    PRIMARY KEY (email, token),
    INDEX idx_prt_token (token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id VARCHAR(60) NULL,
    old_values JSON NULL,
    new_values JSON NULL,
    ip_address VARCHAR(45) NULL,
    user_agent TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    INDEX idx_audit_action (action),
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. ORGANIZACIÓN ACADÉMICA (COMUNIDADES, COLECCIONES, PROGRAMAS)
-- ---------------------------------------------------------------------

DROP TABLE IF EXISTS project_types;
DROP TABLE IF EXISTS research_lines;
DROP TABLE IF EXISTS collections;
DROP TABLE IF EXISTS communities;
DROP TABLE IF EXISTS academic_periods;
DROP TABLE IF EXISTS academic_programs;

CREATE TABLE academic_programs (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NULL,
    logo_url VARCHAR(255) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_prog_slug (slug),
    INDEX idx_prog_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE academic_periods (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE, -- ej: 2026-I, 2026-II
    year INT NOT NULL,
    semester INT NOT NULL DEFAULT 1,
    start_date DATE NULL,
    end_date DATE NULL,
    is_current TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_period_year (year),
    INDEX idx_period_current (is_current)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE communities (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    academic_program_id INT UNSIGNED NULL,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    description TEXT NULL,
    banner_image VARCHAR(255) NULL,
    logo_image VARCHAR(255) NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_comm_prog FOREIGN KEY (academic_program_id) REFERENCES academic_programs (id) ON DELETE SET NULL,
    INDEX idx_comm_active (is_active),
    INDEX idx_comm_sort (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE collections (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    community_id INT UNSIGNED NOT NULL,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    description TEXT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_comm_slug (community_id, slug),
    CONSTRAINT fk_coll_comm FOREIGN KEY (community_id) REFERENCES communities (id) ON DELETE CASCADE,
    INDEX idx_coll_active (is_active),
    INDEX idx_coll_sort (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE research_lines (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    academic_program_id INT UNSIGNED NULL,
    code VARCHAR(30) NULL,
    name VARCHAR(180) NOT NULL,
    description TEXT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rl_prog FOREIGN KEY (academic_program_id) REFERENCES academic_programs (id) ON DELETE SET NULL,
    INDEX idx_rl_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_types (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    slug VARCHAR(80) NOT NULL UNIQUE,
    description TEXT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. PROYECTOS, AUTORES, ASESORES Y METADATOS
-- ---------------------------------------------------------------------

DROP TABLE IF EXISTS project_status_history;
DROP TABLE IF EXISTS project_metadata;
DROP TABLE IF EXISTS project_research_lines;
DROP TABLE IF EXISTS project_keywords;
DROP TABLE IF EXISTS project_advisors;
DROP TABLE IF EXISTS project_authors;
DROP TABLE IF EXISTS projects;

CREATE TABLE projects (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    uuid CHAR(36) NOT NULL UNIQUE,
    code VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(350) NOT NULL,
    alternative_title VARCHAR(350) NULL,
    abstract TEXT NOT NULL,
    abstract_en TEXT NULL,
    academic_program_id INT UNSIGNED NOT NULL,
    community_id INT UNSIGNED NOT NULL,
    collection_id INT UNSIGNED NOT NULL,
    project_type_id INT UNSIGNED NOT NULL,
    academic_period_id INT UNSIGNED NULL,
    academic_cycle VARCHAR(20) NULL, -- ej: V, VI
    execution_year INT NOT NULL,
    presentation_date DATE NULL,
    approval_date DATE NULL,
    publication_date DATE NULL,
    status ENUM(
        'draft',
        'submitted',
        'under_review',
        'observed',
        'corrected',
        'under_evaluation',
        'approved',
        'rejected',
        'scheduled_publication',
        'published',
        'embargoed',
        'withdrawn'
    ) NOT NULL DEFAULT 'draft',
    access_level ENUM('public', 'restricted', 'embargoed') NOT NULL DEFAULT 'public',
    embargo_lift_date DATE NULL,
    license_type VARCHAR(100) NOT NULL DEFAULT 'CC BY 4.0',
    usage_terms TEXT NULL,
    problem_statement TEXT NULL,
    justification TEXT NULL,
    general_objective TEXT NULL,
    specific_objectives TEXT NULL,
    methodology TEXT NULL,
    solution_description TEXT NULL,
    technologies_used TEXT NULL,
    results TEXT NULL,
    institutional_impact TEXT NULL,
    social_impact TEXT NULL,
    beneficiaries TEXT NULL,
    conclusions TEXT NULL,
    recommendations TEXT NULL,
    video_url VARCHAR(255) NULL,
    demo_url VARCHAR(255) NULL,
    repository_url VARCHAR(255) NULL,
    views_count INT UNSIGNED NOT NULL DEFAULT 0,
    downloads_count INT UNSIGNED NOT NULL DEFAULT 0,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_proj_prog FOREIGN KEY (academic_program_id) REFERENCES academic_programs (id),
    CONSTRAINT fk_proj_comm FOREIGN KEY (community_id) REFERENCES communities (id),
    CONSTRAINT fk_proj_coll FOREIGN KEY (collection_id) REFERENCES collections (id),
    CONSTRAINT fk_proj_type FOREIGN KEY (project_type_id) REFERENCES project_types (id),
    CONSTRAINT fk_proj_period FOREIGN KEY (academic_period_id) REFERENCES academic_periods (id) ON DELETE SET NULL,
    CONSTRAINT fk_proj_user FOREIGN KEY (created_by) REFERENCES users (id),
    INDEX idx_proj_status (status),
    INDEX idx_proj_access (access_level),
    INDEX idx_proj_year (execution_year),
    INDEX idx_proj_pub_date (publication_date),
    INDEX idx_proj_views (views_count),
    INDEX idx_proj_downloads (downloads_count),
    FULLTEXT INDEX ft_proj_search (title, alternative_title, abstract, technologies_used, methodology, results)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_authors (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    is_main TINYINT(1) NOT NULL DEFAULT 0,
    full_name VARCHAR(180) NOT NULL,
    dni VARCHAR(20) NULL,
    student_code VARCHAR(30) NULL,
    email VARCHAR(150) NULL,
    institution VARCHAR(150) NOT NULL DEFAULT 'IES Alto Huallaga',
    order_num INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pa_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_pa_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    INDEX idx_pa_fullname (full_name),
    INDEX idx_pa_student_code (student_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_advisors (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    advisor_type ENUM('main', 'co_advisor') NOT NULL DEFAULT 'main',
    full_name VARCHAR(180) NOT NULL,
    dni VARCHAR(20) NULL,
    email VARCHAR(150) NULL,
    institution VARCHAR(150) NOT NULL DEFAULT 'IES Alto Huallaga',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pad_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_pad_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    INDEX idx_pad_name (full_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_keywords (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    keyword VARCHAR(100) NOT NULL,
    language VARCHAR(10) NOT NULL DEFAULT 'es',
    CONSTRAINT fk_pk_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    INDEX idx_pk_kw (keyword)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_research_lines (
    project_id BIGINT UNSIGNED NOT NULL,
    research_line_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (project_id, research_line_id),
    CONSTRAINT fk_prl_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_prl_line FOREIGN KEY (research_line_id) REFERENCES research_lines (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_metadata (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    schema_element VARCHAR(50) NOT NULL, -- ej: dc.title, dc.creator, dc.subject, dc.description
    qualifier VARCHAR(50) NULL,
    value LONGTEXT NOT NULL,
    language VARCHAR(10) NULL DEFAULT 'es',
    CONSTRAINT fk_pm_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    INDEX idx_pm_element (schema_element),
    INDEX idx_pm_proj_elem (project_id, schema_element)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_status_history (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    previous_status VARCHAR(50) NULL,
    new_status VARCHAR(50) NOT NULL,
    comments TEXT NULL,
    evidence_file VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_psh_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_psh_user FOREIGN KEY (user_id) REFERENCES users (id),
    INDEX idx_psh_proj_date (project_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. DOCUMENTOS Y GESTIÓN DE ARCHIVOS
-- ---------------------------------------------------------------------

DROP TABLE IF EXISTS publication_authorizations;
DROP TABLE IF EXISTS file_access_policies;
DROP TABLE IF EXISTS file_versions;
DROP TABLE IF EXISTS project_files;

CREATE TABLE project_files (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    uuid CHAR(36) NOT NULL UNIQUE,
    project_id BIGINT UNSIGNED NOT NULL,
    file_category ENUM(
        'final_report',
        'project_proposal',
        'annex',
        'photo',
        'user_manual',
        'technical_manual',
        'evidence',
        'approval_act',
        'resolution',
        'other'
    ) NOT NULL DEFAULT 'final_report',
    original_name VARCHAR(255) NOT NULL,
    stored_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size BIGINT UNSIGNED NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_hash VARCHAR(64) NOT NULL, -- SHA-256
    access_level ENUM('public', 'restricted', 'embargoed') NOT NULL DEFAULT 'public',
    current_version INT NOT NULL DEFAULT 1,
    is_published TINYINT(1) NOT NULL DEFAULT 1,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_pf_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_pf_user FOREIGN KEY (created_by) REFERENCES users (id),
    INDEX idx_pf_category (file_category),
    INDEX idx_pf_access (access_level),
    INDEX idx_pf_published (is_published)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE file_versions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED NOT NULL,
    version_number INT NOT NULL,
    stored_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size BIGINT UNSIGNED NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_hash VARCHAR(64) NOT NULL,
    change_summary TEXT NULL,
    uploaded_by BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_fv_file FOREIGN KEY (file_id) REFERENCES project_files (id) ON DELETE CASCADE,
    CONSTRAINT fk_fv_user FOREIGN KEY (uploaded_by) REFERENCES users (id),
    INDEX idx_fv_file_v (file_id, version_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE file_access_policies (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED NOT NULL,
    policy_type ENUM('open', 'authenticated', 'restricted', 'embargoed') NOT NULL DEFAULT 'open',
    allowed_role VARCHAR(50) NULL,
    embargo_lift_date DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_fap_file FOREIGN KEY (file_id) REFERENCES project_files (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE publication_authorizations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL UNIQUE,
    authorized_by BIGINT UNSIGNED NOT NULL,
    authorization_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    license_agreed TINYINT(1) NOT NULL DEFAULT 1,
    authors_declaration TINYINT(1) NOT NULL DEFAULT 1,
    third_party_rights_ok TINYINT(1) NOT NULL DEFAULT 1,
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pauth_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_pauth_user FOREIGN KEY (authorized_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. EVALUACIÓN ACADÉMICA, RÚBRICAS Y OBSERVACIONES
-- ---------------------------------------------------------------------

DROP TABLE IF EXISTS observation_responses;
DROP TABLE IF EXISTS project_observations;
DROP TABLE IF EXISTS evaluation_scores;
DROP TABLE IF EXISTS evaluations;
DROP TABLE IF EXISTS evaluation_criteria;
DROP TABLE IF EXISTS evaluation_rubrics;
DROP TABLE IF EXISTS evaluation_assignments;

CREATE TABLE evaluation_assignments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    evaluator_id BIGINT UNSIGNED NOT NULL,
    jury_role VARCHAR(100) NOT NULL DEFAULT 'Evaluador Colegiado',
    assigned_by BIGINT UNSIGNED NOT NULL,
    status ENUM('pending', 'in_progress', 'completed', 'declined') NOT NULL DEFAULT 'pending',
    due_date DATE NULL,
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_ea_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_ea_eval FOREIGN KEY (evaluator_id) REFERENCES users (id),
    CONSTRAINT fk_ea_by FOREIGN KEY (assigned_by) REFERENCES users (id),
    UNIQUE KEY uq_ea_project_evaluator (project_id, evaluator_id),
    INDEX idx_ea_status (status),
    INDEX idx_ea_eval_status (evaluator_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE evaluation_rubrics (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    academic_program_id INT UNSIGNED NULL,
    project_type_id INT UNSIGNED NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NULL,
    max_score DECIMAL(5,2) NOT NULL DEFAULT 20.00,
    passing_score DECIMAL(5,2) NOT NULL DEFAULT 13.00,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_er_prog FOREIGN KEY (academic_program_id) REFERENCES academic_programs (id) ON DELETE SET NULL,
    CONSTRAINT fk_er_type FOREIGN KEY (project_type_id) REFERENCES project_types (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE evaluation_criteria (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    rubric_id INT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NULL,
    max_points DECIMAL(5,2) NOT NULL DEFAULT 4.00,
    weight_percentage DECIMAL(5,2) NOT NULL DEFAULT 20.00,
    order_num INT NOT NULL DEFAULT 1,
    achievement_levels JSON NULL, -- [{level: 'Excelente', points: 4}, ...]
    CONSTRAINT fk_ec_rubric FOREIGN KEY (rubric_id) REFERENCES evaluation_rubrics (id) ON DELETE CASCADE,
    INDEX idx_ec_order (rubric_id, order_num)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE evaluations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    assignment_id BIGINT UNSIGNED NOT NULL UNIQUE,
    project_id BIGINT UNSIGNED NOT NULL,
    evaluator_id BIGINT UNSIGNED NOT NULL,
    rubric_id INT UNSIGNED NOT NULL,
    total_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    result ENUM('approved', 'observed', 'rejected') NOT NULL,
    general_comments TEXT NULL,
    recommendation TEXT NULL,
    evaluated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ev_assign FOREIGN KEY (assignment_id) REFERENCES evaluation_assignments (id) ON DELETE CASCADE,
    CONSTRAINT fk_ev_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_ev_user FOREIGN KEY (evaluator_id) REFERENCES users (id),
    CONSTRAINT fk_ev_rubric FOREIGN KEY (rubric_id) REFERENCES evaluation_rubrics (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE evaluation_scores (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    evaluation_id BIGINT UNSIGNED NOT NULL,
    criterion_id INT UNSIGNED NOT NULL,
    score DECIMAL(5,2) NOT NULL,
    comments TEXT NULL,
    CONSTRAINT fk_es_eval FOREIGN KEY (evaluation_id) REFERENCES evaluations (id) ON DELETE CASCADE,
    CONSTRAINT fk_es_crit FOREIGN KEY (criterion_id) REFERENCES evaluation_criteria (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_observations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    evaluator_id BIGINT UNSIGNED NOT NULL,
    stage ENUM('document_review', 'academic_evaluation') NOT NULL DEFAULT 'document_review',
    title VARCHAR(200) NOT NULL,
    observation_text TEXT NOT NULL,
    status ENUM('pending', 'subsanated', 'approved') NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_po_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_po_eval FOREIGN KEY (evaluator_id) REFERENCES users (id),
    INDEX idx_po_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE observation_responses (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    observation_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    response_text TEXT NOT NULL,
    attachment_file_id BIGINT UNSIGNED NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_or_obs FOREIGN KEY (observation_id) REFERENCES project_observations (id) ON DELETE CASCADE,
    CONSTRAINT fk_or_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_or_file FOREIGN KEY (attachment_file_id) REFERENCES project_files (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. REPOSITORIO PÚBLICO, CITAS, MÉTRICAS E IDENTIFICADORES
-- ---------------------------------------------------------------------

DROP TABLE IF EXISTS citation_exports;
DROP TABLE IF EXISTS file_downloads;
DROP TABLE IF EXISTS project_views;
DROP TABLE IF EXISTS persistent_identifiers;

CREATE TABLE persistent_identifiers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    identifier_type VARCHAR(30) NOT NULL DEFAULT 'handle', -- handle, uri, internal
    identifier_value VARCHAR(150) NOT NULL UNIQUE,
    target_url VARCHAR(350) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pi_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    INDEX idx_pi_val (identifier_value)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_views (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    ip_hash VARCHAR(64) NOT NULL,
    user_agent VARCHAR(255) NULL,
    view_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pv_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    INDEX idx_pv_proj_date (project_id, view_date),
    INDEX idx_pv_unique_view (project_id, ip_hash, view_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE file_downloads (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file_id BIGINT UNSIGNED NOT NULL,
    project_id BIGINT UNSIGNED NOT NULL,
    ip_hash VARCHAR(64) NOT NULL,
    user_agent VARCHAR(255) NULL,
    download_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_fd_file FOREIGN KEY (file_id) REFERENCES project_files (id) ON DELETE CASCADE,
    CONSTRAINT fk_fd_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    INDEX idx_fd_file_date (file_id, download_date),
    INDEX idx_fd_proj_date (project_id, download_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE citation_exports (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT UNSIGNED NOT NULL,
    format VARCHAR(20) NOT NULL, -- apa7, bibtex, ris
    ip_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ce_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    INDEX idx_ce_format (format)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 7. SISTEMA, NOTIFICACIONES, CONFIGURACIÓN, BACKUPS E INTEGRACIÓN
-- ---------------------------------------------------------------------

DROP TABLE IF EXISTS integration_logs;
DROP TABLE IF EXISTS backup_records;
DROP TABLE IF EXISTS system_settings;
DROP TABLE IF EXISTS notification_preferences;
DROP TABLE IF EXISTS notifications;

CREATE TABLE notifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('info', 'warning', 'success', 'action_required') NOT NULL DEFAULT 'info',
    related_entity_type VARCHAR(60) NULL,
    related_entity_id VARCHAR(60) NULL,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    read_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_notif_user_read (user_id, is_read),
    INDEX idx_notif_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notification_preferences (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL UNIQUE,
    email_on_submission TINYINT(1) NOT NULL DEFAULT 1,
    email_on_observation TINYINT(1) NOT NULL DEFAULT 1,
    email_on_approval TINYINT(1) NOT NULL DEFAULT 1,
    email_on_publish TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT fk_np_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE system_settings (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value LONGTEXT NULL,
    setting_group VARCHAR(50) NOT NULL DEFAULT 'general',
    description VARCHAR(255) NULL,
    is_public TINYINT(1) NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ss_group (setting_group),
    INDEX idx_ss_public (is_public)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE backup_records (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    filepath VARCHAR(500) NOT NULL,
    file_size BIGINT UNSIGNED NOT NULL,
    backup_type ENUM('full', 'database', 'files') NOT NULL DEFAULT 'database',
    status ENUM('success', 'failed') NOT NULL DEFAULT 'success',
    created_by BIGINT UNSIGNED NULL,
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_br_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE integration_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    system_name VARCHAR(50) NOT NULL, -- EVA, OAI-PMH, SMTP, API
    endpoint VARCHAR(255) NOT NULL,
    request_payload JSON NULL,
    response_payload JSON NULL,
    status_code INT NULL,
    status ENUM('success', 'error') NOT NULL DEFAULT 'success',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_il_system (system_name),
    INDEX idx_il_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
