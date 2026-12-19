<?php

declare(strict_types=1);

require_once __DIR__ . '/../vendor/autoload.php';

use App\DTO\Request;
use App\DTO\Response;
use App\Services\ConfigService;
use App\Services\Router;
use App\Repositories\ProjectRepository;

ConfigService::load();
$request = Request::capture();

$uri = $request->getUri();

// If it's an API route or handle route, dispatch router
if (str_starts_with($uri, '/api') || str_starts_with($uri, '/handle')) {
    $router = new Router();
    require_once base_path('routes/web.php');
    require_once base_path('routes/api.php');
    $router->dispatch($request);
    exit;
}

// Otherwise, serve the rich institutional SPA front-end application
$settingsStmt = \App\Services\Database::getConnection()->query("SELECT setting_key, setting_value FROM system_settings WHERE is_public = 1");
$settings = $settingsStmt->fetchAll(PDO::FETCH_KEY_PAIR);

$appName = $settings['repository_title'] ?? 'Repositorio Institucional de Proyectos de Innovación y Aplicación Tecnológica';
$instName = $settings['institution_name'] ?? 'Instituto de Educación Superior Público "Alto Huallaga"';
$colorPrimary = $settings['color_primary'] ?? '#123B6D';
$colorDark = $settings['color_dark'] ?? '#092744';
$colorGarnet = $settings['color_garnet'] ?? '#841F3D';
$colorLightGray = $settings['color_light_gray'] ?? '#F4F6F9';
$colorApproved = $settings['color_approved'] ?? '#198754';
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= htmlspecialchars($appName) ?> — <?= htmlspecialchars($instName) ?></title>
    <meta name="description" content="Plataforma académica oficial para registrar, evaluar, aprobar, preservar y consultar proyectos de innovación tecnológica e investigación aplicada del IES Alto Huallaga, Tocache, San Martín, Perú.">
    
    <!-- Open Graph / SEO -->
    <meta property="og:type" content="website">
    <meta property="og:title" content="<?= htmlspecialchars($appName) ?>">
    <meta property="og:description" content="Repositorio institucional oficial de proyectos de innovación y aplicación tecnológica del IES Alto Huallaga - Tocache.">
    <meta property="og:locale" content="es_PE">

    <!-- Google Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet">

    <!-- Bootstrap 5 CSS & Bootstrap Icons -->
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
    
    <!-- SweetAlert2 CSS -->
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/sweetalert2@11.10.8/dist/sweetalert2.min.css">

    <!-- Custom Theme Variables -->
    <style>
        :root {
            --iah-primary: <?= htmlspecialchars($colorPrimary) ?>;
            --iah-dark: <?= htmlspecialchars($colorDark) ?>;
            --iah-garnet: <?= htmlspecialchars($colorGarnet) ?>;
            --iah-light-gray: <?= htmlspecialchars($colorLightGray) ?>;
            --iah-approved: <?= htmlspecialchars($colorApproved) ?>;
            --iah-font-heading: 'Outfit', sans-serif;
            --iah-font-body: 'Inter', sans-serif;
        }

        body {
            font-family: var(--iah-font-body);
            background-color: var(--iah-light-gray);
            color: #212529;
            min-height: 100vh;
            display: flex;
            flex-direction: column;
        }

        h1, h2, h3, h4, h5, h6, .brand-font {
            font-family: var(--iah-font-heading);
            font-weight: 700;
        }

        /* Institutional Brand Logo */
        .brand-logo-img {
            height: 52px;
            max-height: 56px;
            width: auto;
            max-width: 290px;
            object-fit: contain;
            display: inline-block;
            vertical-align: middle;
            transition: opacity 0.2s ease;
        }
        @media (max-width: 991.98px) {
            .brand-logo-img {
                height: 44px;
                max-width: 220px;
            }
        }
        @media (max-width: 575.98px) {
            .brand-logo-img {
                height: 38px;
                max-width: 180px;
            }
        }

        .top-normative-link {
            transition: all 0.2s ease-in-out;
            padding: 3px 8px;
            border-radius: 6px;
        }
        .top-normative-link:hover {
            background: rgba(255, 255, 255, 0.15);
            color: #fff !important;
            transform: translateY(-1px);
        }

        /* Modern Navigation Menu Styles */
        .nav-link-modern {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            padding: 0.48rem 0.85rem;
            font-size: 0.88rem;
            font-weight: 550;
            color: #334155 !important;
            border-radius: 9px;
            white-space: nowrap;
            text-decoration: none;
            transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
            position: relative;
        }

        .nav-link-modern i {
            font-size: 1rem;
            transition: transform 0.2s ease;
        }

        .nav-link-modern:hover {
            background-color: rgba(18, 59, 109, 0.06);
            color: var(--iah-primary) !important;
            transform: translateY(-1px);
        }

        .nav-link-modern:hover i {
            transform: scale(1.1);
        }

        .nav-link-modern.router-link-active,
        .nav-link-modern.active {
            background-color: rgba(18, 59, 109, 0.09);
            color: var(--iah-primary) !important;
            font-weight: 650;
        }

        /* Distinct CTA Pill for Registrar Proyecto */
        .nav-cta-pill {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            padding: 0.46rem 0.95rem;
            font-size: 0.88rem;
            font-weight: 600;
            white-space: nowrap;
            text-decoration: none;
            border-radius: 9px;
            background: rgba(25, 135, 84, 0.08);
            color: #198754 !important;
            border: 1px solid rgba(25, 135, 84, 0.25);
            transition: all 0.2s ease-in-out;
        }

        .nav-cta-pill:hover {
            background: #198754;
            color: #ffffff !important;
            border-color: #198754;
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(25, 135, 84, 0.22);
        }

        .nav-cta-pill.router-link-active {
            background: #198754;
            color: #ffffff !important;
            border-color: #198754;
            box-shadow: 0 2px 8px rgba(25, 135, 84, 0.25);
        }

        /* Modern Role Workspace Pills */
        .nav-workspace-pill {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            padding: 0.42rem 0.85rem;
            font-size: 0.86rem;
            font-weight: 550;
            white-space: nowrap;
            text-decoration: none;
            border-radius: 9px;
            border: 1px solid transparent;
            transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .nav-workspace-pill:hover {
            transform: translateY(-1px);
        }

        .nav-workspace-pill.admin-pill {
            background-color: rgba(18, 59, 109, 0.06);
            border-color: rgba(18, 59, 109, 0.18);
            color: var(--iah-primary) !important;
        }
        .nav-workspace-pill.admin-pill:hover,
        .nav-workspace-pill.admin-pill.router-link-active,
        .nav-workspace-pill.admin-pill.active {
            background-color: var(--iah-primary);
            border-color: var(--iah-primary);
            color: #ffffff !important;
            font-weight: 600;
            box-shadow: 0 3px 8px rgba(18, 59, 109, 0.22);
        }

        .nav-workspace-pill.evaluator-pill {
            background-color: rgba(132, 31, 61, 0.06);
            border-color: rgba(132, 31, 61, 0.18);
            color: var(--iah-garnet) !important;
        }
        .nav-workspace-pill.evaluator-pill:hover,
        .nav-workspace-pill.evaluator-pill.router-link-active {
            background-color: var(--iah-garnet);
            border-color: var(--iah-garnet);
            color: #ffffff !important;
            font-weight: 600;
            box-shadow: 0 3px 8px rgba(132, 31, 61, 0.22);
        }

        .nav-workspace-pill.student-pill {
            background-color: rgba(25, 135, 84, 0.06);
            border-color: rgba(25, 135, 84, 0.18);
            color: #198754 !important;
        }
        .nav-workspace-pill.student-pill:hover,
        .nav-workspace-pill.student-pill.router-link-active {
            background-color: #198754;
            border-color: #198754;
            color: #ffffff !important;
            font-weight: 600;
            box-shadow: 0 3px 8px rgba(25, 135, 84, 0.22);
        }

        @media (min-width: 992px) {
            .border-start-lg {
                border-left: 1px solid rgba(0, 0, 0, 0.12) !important;
            }
        }

        /* Modern Dropdown Menus */
        .dropdown-menu-modern {
            border: 1px solid rgba(0, 0, 0, 0.08) !important;
            border-radius: 14px !important;
            box-shadow: 0 16px 36px rgba(18, 59, 109, 0.12), 0 4px 12px rgba(0, 0, 0, 0.05) !important;
            padding: 0.5rem !important;
            min-width: 270px;
            animation: fadeInMenu 0.18s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes fadeInMenu {
            from { opacity: 0; transform: translateY(6px); }
            to { opacity: 1; transform: translateY(0); }
        }

        .dropdown-item-modern {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 0.55rem 0.8rem;
            border-radius: 9px;
            text-decoration: none;
            transition: all 0.15s ease;
            color: #334155;
        }

        .dropdown-item-modern:hover {
            background-color: #f8fafc;
            color: var(--iah-primary);
            transform: translateX(2px);
        }

        .dropdown-item-modern .menu-icon-box {
            width: 32px;
            height: 32px;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            font-size: 1rem;
        }

        /* User Profile Pill */
        .user-profile-pill {
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
            padding: 0.32rem 0.8rem 0.32rem 0.4rem;
            border-radius: 30px;
            background: #ffffff;
            border: 1px solid rgba(0, 0, 0, 0.12);
            transition: all 0.2s ease;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
        }

        .user-profile-pill:hover {
            border-color: rgba(18, 59, 109, 0.3);
            background: #f8fafc;
            box-shadow: 0 3px 8px rgba(18, 59, 109, 0.08);
            transform: translateY(-1px);
        }

        .user-avatar-circle {
            width: 28px;
            height: 28px;
            border-radius: 50%;
            background: linear-gradient(135deg, var(--iah-primary), var(--iah-dark));
            color: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 700;
            font-size: 0.8rem;
            box-shadow: 0 2px 4px rgba(18, 59, 109, 0.25);
        }

        .bg-iah-primary { background-color: var(--iah-primary) !important; color: #fff; }
        .bg-iah-dark { background-color: var(--iah-dark) !important; color: #fff; }
        .bg-iah-garnet { background-color: var(--iah-garnet) !important; color: #fff; }
        .text-iah-primary { color: var(--iah-primary) !important; }
        .text-iah-dark { color: var(--iah-dark) !important; }
        .text-iah-garnet { color: var(--iah-garnet) !important; }
        
        .btn-iah-primary {
            background-color: var(--iah-primary);
            color: #fff;
            border-color: var(--iah-primary);
            font-weight: 600;
            transition: all 0.2s ease-in-out;
        }
        .btn-iah-primary:hover {
            background-color: var(--iah-dark);
            border-color: var(--iah-dark);
            color: #fff;
            transform: translateY(-1px);
        }

        .btn-iah-garnet {
            background-color: var(--iah-garnet);
            color: #fff;
            border-color: var(--iah-garnet);
            font-weight: 600;
        }
        .btn-iah-garnet:hover {
            background-color: #6a1831;
            color: #fff;
        }

        .card-academic {
            border: 1px solid rgba(0,0,0,0.08);
            border-radius: 12px;
            transition: transform 0.25s ease, box-shadow 0.25s ease;
            background: #fff;
        }
        .card-academic:hover {
            transform: translateY(-4px);
            box-shadow: 0 12px 24px rgba(18, 59, 109, 0.12);
        }
        .community-logo-container {
            transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.25s ease, box-shadow 0.25s ease;
        }
        .card-academic:hover .community-logo-container {
            transform: scale(1.06);
            border-color: rgba(18, 59, 109, 0.28) !important;
            box-shadow: 0 4px 12px rgba(18, 59, 109, 0.1) !important;
        }

        /* Publicaciones recientes */
        .publication-grid {
            --min-card: 20rem;
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--min-card)), 1fr));
            gap: 1.5rem;
        }
        /* Cuatro publicaciones forman dos filas completas en pantallas amplias. */
        .publication-grid:has(> :nth-child(4):last-child) {
            --min-card: max(20rem, 40%);
        }
        .publication-card {
            position: relative;
            display: grid;
            grid-row: span 4;
            grid-template-rows: auto 1fr auto auto;
            grid-template-rows: subgrid;
            row-gap: 1rem;
            min-inline-size: 0;
            padding: clamp(1rem, 2vw, 1.5rem);
            border: 1px solid #dce5f0;
            border-radius: 1.125rem;
            background: #fff;
            color: #495e75;
            box-shadow: 0 4px 14px rgba(9, 39, 68, .05);
            overflow-wrap: anywhere;
        }
        .publication-meta, .publication-card footer {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: .625rem 1rem;
            font-size: .8125rem;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
        }
        .publication-meta > span, .publication-card footer > span {
            display: inline-flex;
            align-items: center;
            gap: .4rem;
        }
        .publication-program {
            padding: .4rem .7rem;
            border-radius: .625rem;
            letter-spacing: .04em;
            font-weight: 700;
            color: #16498a;
            background: #eaf2ff;
        }
        .publication-program[data-program="AGRO"] { color: #25643b; background: #e6f5ea; }
        .publication-program[data-program="FAR"] { color: #693996; background: #f3edff; }
        .publication-program[data-program="ADM"] { color: #893c23; background: #fff0e6; }
        .publication-program svg, .publication-authors svg, .publication-card footer svg {
            font-size: 1rem;
        }
        .publication-access {
            margin-inline-start: auto;
            padding: .3rem .625rem;
            border-radius: 2rem;
            font-size: .75rem;
        }
        .publication-card h3 {
            margin: 1rem 0 0;
            font-size: 1.1875rem;
            line-height: 1.35;
            text-wrap: pretty;
        }
        .publication-card h3 a {
            color: #102f50;
            text-decoration: none;
        }
        .publication-card p { margin: 0; }
        .publication-summary {
            align-self: start;
            display: -webkit-box;
            -webkit-box-orient: vertical;
            -webkit-line-clamp: 3;
            line-clamp: 3;
            overflow: clip;
            font-size: .9375rem;
            line-height: 1.6;
        }
        .publication-authors {
            display: flex;
            align-items: flex-start;
            gap: .5rem;
            font-size: .875rem;
            font-weight: 500;
            color: #304963;
        }
        .publication-authors svg { margin-block-start: .1rem; }
        .publication-card footer {
            padding-block-start: 1rem;
            border-block-start: 1px solid #e4ebf3;
        }
        .publication-action {
            margin-inline-start: auto;
            border-radius: .625rem;
            padding: .55rem .95rem;
            color: #fff;
            background: #143e70;
        }
        .publication-card:is(:hover, :focus-within) {
            border-color: #87aad0;
            box-shadow: 0 10px 28px rgba(9, 39, 68, .12);
        }
        .publication-card:is(:hover, :focus-within) .publication-action { background: #095db3; }
        .publication-card:focus-within {
            outline: 3px solid #095db3;
            outline-offset: 3px;
        }
        @media (prefers-reduced-motion: no-preference) {
            .publication-card { transition: box-shadow .2s, border-color .2s; }
            .publication-action { transition: background-color .2s; }
        }

        .badge-status {
            padding: 6px 12px;
            border-radius: 30px;
            font-weight: 600;
            font-size: 0.8rem;
        }

        /* Glassmorphism elements */
        .glass-card {
            background: rgba(255, 255, 255, 0.92);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.4);
        }

        /* Hero Search Bar */
        .hero-search-wrapper {
            background: linear-gradient(135deg, var(--iah-primary) 0%, var(--iah-dark) 100%);
            color: #fff;
            padding: 60px 0 70px 0;
            position: relative;
            overflow: hidden;
            background-size: cover;
            background-position: center;
        }
        .hero-search-wrapper::before {
            content: "";
            position: absolute;
            top: -50%;
            right: -20%;
            width: 600px;
            height: 600px;
            background: radial-gradient(circle, rgba(132, 31, 61, 0.25) 0%, rgba(255,255,255,0) 70%);
            border-radius: 50%;
            z-index: 1;
            pointer-events: none;
        }

        .hero-overlay-layer {
            position: absolute;
            inset: 0;
            background: rgba(9, 39, 68, 0.65);
            z-index: 1;
            transition: background 0.3s ease;
        }

        .topic-slider {
            color: white;
            font-size: .875rem;
            text-align: start;
        }
        .topic-toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: .4rem;
            margin-bottom: .375rem;
            text-shadow: 0 1px 4px #092744;
        }
        .topic-toolbar > span svg { color: #ffda75; }
        .topic-range {
            font-size: .8rem;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
            margin-right: .25rem;
        }
        .topic-track {
            display: flex;
            gap: .5rem;
            position: relative;
            list-style: none;
            margin: 0;
            padding: .25rem 0;
            overflow-x: auto;
            overscroll-behavior-x: contain;
            scroll-snap-type: x mandatory;
            scrollbar-width: none;
            touch-action: manipulation;
        }
        .topic-track::-webkit-scrollbar { display: none; }
        .topic-track li {
            flex: none;
            max-width: 100%;
            scroll-snap-align: start;
        }
        .topic-track a, .topic-toolbar button {
            display: flex;
            align-items: center;
            justify-content: center;
            border: 1px solid rgba(255,255,255,.65);
            border-radius: 2rem;
            background: rgba(7,33,59,.78);
            color: white;
            font-weight: 500;
            text-decoration: none;
            touch-action: manipulation;
        }
        .topic-track a {
            min-height: 2.5rem;
            padding: .45rem 1rem;
            text-align: center;
            overflow-wrap: anywhere;
        }
        .topic-toolbar button {
            width: 2.375rem;
            height: 2.375rem;
            padding: 0;
            font-size: 1rem;
        }
        .topic-back { transform: rotate(180deg); }
        .topic-slider :is(a, button):is(:hover, :focus-visible, :active) {
            color: #092744;
            background: white;
            border-color: white;
        }
        .topic-slider :is(a, button):focus-visible {
            outline: 3px solid #975000;
            outline-offset: -4px;
        }
        @media (prefers-reduced-motion: no-preference) {
            .topic-track { scroll-behavior: smooth; }
            .topic-slider :is(a, button) { transition: background-color .16s, color .16s; }
        }
        @media (max-width: 359px) {
            .topic-range { display: none; }
        }

        .hero-embed-wrapper {
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            border: 1px solid rgba(255, 255, 255, 0.25);
            border-radius: 16px;
            padding: 8px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
            overflow: hidden;
            position: relative;
        }

        .hero-embed-iframe {
            width: 100%;
            height: 330px;
            border-radius: 10px;
            border: none;
            display: block;
            background: #000;
        }

        @media (max-width: 991px) {
            .hero-embed-iframe {
                height: 250px;
            }
        }

        .hero-play-btn {
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
            background: rgba(255, 255, 255, 0.15);
            backdrop-filter: blur(6px);
            border: 1px solid rgba(255, 255, 255, 0.35);
            color: #ffffff;
            font-weight: 600;
            padding: 0.45rem 1.15rem;
            border-radius: 30px;
            text-decoration: none;
            transition: all 0.25s ease;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
        }

        .hero-play-btn:hover {
            background: #ffffff;
            color: var(--iah-primary) !important;
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
        }

        .stat-counter-box {
            background: rgba(255, 255, 255, 0.12);
            backdrop-filter: blur(6px);
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 12px;
            padding: 20px;
            text-align: center;
            color: #fff;
        }

        /* Sidebar Styling */
        .admin-sidebar {
            width: 270px;
            min-height: calc(100vh - 65px);
            background: #ffffff;
            border-right: 1px solid #e2e8f0;
        }
        .admin-nav-item {
            display: flex;
            align-items: center;
            padding: 12px 20px;
            color: #4a5568;
            font-weight: 500;
            text-decoration: none;
            border-left: 4px solid transparent;
            transition: all 0.2s;
        }
        .admin-nav-item:hover, .admin-nav-item.active {
            background-color: #f0f4f8;
            color: var(--iah-primary);
            border-left-color: var(--iah-primary);
        }

        /* PDF Viewer Container */
        .pdf-viewer-frame {
            width: 100%;
            height: 650px;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            background: #525659;
        }

        /* CORE Academic Paper Record Style */
        .core-record-wrap {
            background: #ffffff;
            border-radius: 12px;
            border: 1px solid rgba(0, 0, 0, 0.08);
            box-shadow: 0 2px 16px rgba(0, 0, 0, 0.04);
            padding: 2.25rem;
        }

        .core-paper-card {
            width: 100%;
            max-width: 230px;
            aspect-ratio: 1 / 1.38;
            background: #ffffff;
            border: 1px solid #cbd5e1;
            border-radius: 4px;
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.1), 0 1px 3px rgba(0, 0, 0, 0.06);
            position: relative;
            cursor: pointer;
            overflow: hidden;
            transition: all 0.25s ease;
            user-select: none;
            display: flex;
            flex-direction: column;
        }

        .core-paper-card:hover {
            transform: translateY(-3px);
            box-shadow: 0 12px 28px rgba(18, 59, 109, 0.16), 0 3px 8px rgba(0, 0, 0, 0.08);
            border-color: #94a3b8;
        }

        .core-paper-card .paper-banner {
            height: 32px;
            background: linear-gradient(135deg, #123B6D, #092744);
            padding: 4px 8px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            color: #ffffff;
            font-size: 0.65rem;
            font-weight: 700;
            letter-spacing: 0.5px;
            border-bottom: 2px solid #841F3D;
        }

        .core-paper-card .paper-real-cover-container {
            width: 100%;
            height: calc(100% - 32px);
            background: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            position: relative;
        }

        .core-paper-card .paper-real-cover-img {
            width: 100%;
            height: 100%;
            object-fit: contain;
            object-position: top center;
            display: block;
            background: #ffffff;
            transition: transform 0.35s ease;
        }

        .core-paper-card:hover .paper-real-cover-img {
            transform: scale(1.04);
        }

        .core-paper-card .paper-body {
            padding: 10px;
            background: #ffffff;
            font-size: 0.62rem;
            color: #334155;
            flex-grow: 1;
            overflow: hidden;
            display: flex;
            flex-direction: column;
            gap: 5px;
        }

        .core-paper-card .paper-mock-line {
            height: 4px;
            background: #e2e8f0;
            border-radius: 2px;
        }

        .core-paper-card .paper-mock-title {
            font-weight: 700;
            font-size: 0.64rem;
            color: #0f172a;
            line-height: 1.25;
            display: -webkit-box;
            -webkit-line-clamp: 3;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }

        .core-paper-card .paper-overlay {
            position: absolute;
            inset: 0;
            background: rgba(18, 59, 109, 0.88);
            color: #ffffff;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            opacity: 0;
            transition: opacity 0.2s ease;
            gap: 6px;
            padding: 12px;
            text-align: center;
        }

        .core-paper-card:hover .paper-overlay {
            opacity: 1;
        }

        .core-map-container {
            width: 100%;
            max-width: 220px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            overflow: hidden;
            position: relative;
        }

        .core-map-container img {
            display: block;
            width: 100%;
            height: auto;
            aspect-ratio: 720 / 760;
        }

        .core-map-pin {
            position: absolute;
            top: 48%;
            left: 49%;
            transform: translate(-50%, -50%);
            display: flex;
            flex-direction: column;
            align-items: center;
        }

        .core-map-dot {
            width: 16px;
            height: 16px;
            background-color: #198754;
            border: 3px solid #ffffff;
            border-radius: 50%;
            box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.2);
            animation: pulseCoreDot 1.8s infinite;
        }

        @keyframes pulseCoreDot {
            0% { box-shadow: 0 0 0 0 rgba(25, 135, 84, 0.7); }
            70% { box-shadow: 0 0 0 10px rgba(25, 135, 84, 0); }
            100% { box-shadow: 0 0 0 0 rgba(25, 135, 84, 0); }
        }

        .core-btn-pdf {
            background-color: #c05621;
            color: #ffffff !important;
            font-weight: 600;
            border-radius: 5px;
            padding: 0.52rem 1.15rem;
            border: none;
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            font-size: 0.95rem;
            transition: all 0.2s ease;
            box-shadow: 0 2px 5px rgba(192, 86, 33, 0.25);
        }

        .core-btn-pdf:hover {
            background-color: #9c4215;
            color: #ffffff !important;
            transform: translateY(-1px);
            box-shadow: 0 4px 10px rgba(192, 86, 33, 0.35);
        }

        .core-btn-cite {
            background-color: #ffffff;
            color: #1e293b !important;
            font-weight: 600;
            border-radius: 5px;
            padding: 0.52rem 1.1rem;
            border: 1px solid #cbd5e1;
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            font-size: 0.95rem;
            transition: all 0.2s ease;
        }

        .core-btn-cite:hover {
            background-color: #f8fafc;
            border-color: #94a3b8;
        }

        .core-title {
            font-size: 2.25rem;
            font-weight: 750;
            color: #0f172a;
            line-height: 1.22;
            letter-spacing: -0.02em;
        }

        .core-author-line {
            font-size: 1.05rem;
            color: #475569;
        }

        .core-abstract-heading {
            font-size: 1.55rem;
            font-weight: 700;
            color: #0f172a;
            margin-top: 1.75rem;
            margin-bottom: 0.85rem;
            letter-spacing: -0.01em;
        }

        .core-abstract-text {
            font-size: 1rem;
            line-height: 1.75;
            color: #334155;
            text-align: justify;
        }

        .core-meta-list {
            margin-top: 1.5rem;
            font-size: 0.93rem;
            line-height: 1.6;
        }

        .core-meta-item {
            margin-bottom: 0.45rem;
            color: #334155;
        }

        .core-meta-item strong {
            color: #0f172a;
            font-weight: 700;
        }

        /* Stepper in Wizard */
        .wizard-step {
            display: flex;
            align-items: center;
            cursor: pointer;
        }
        .wizard-step-circle {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            background: #e2e8f0;
            color: #4a5568;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 700;
            margin-right: 12px;
            transition: all 0.3s;
        }
        .wizard-step.active .wizard-step-circle {
            background: var(--iah-primary);
            color: #fff;
            box-shadow: 0 0 0 4px rgba(18, 59, 109, 0.2);
        }
        .wizard-step.completed .wizard-step-circle {
            background: var(--iah-approved);
            color: #fff;
        }

        /* Transitions */
        .fade-enter-active, .fade-leave-active {
            transition: opacity 0.2s ease;
        }
        .fade-enter-from, .fade-leave-to {
            opacity: 0;
        }
    </style>
</head>
<body>
    <div id="app"></div>

    <!-- External Libs: Vue 3, Vue Router, Pinia, Axios, Chart.js, SweetAlert2 -->
    <script src="https://cdn.jsdelivr.net/npm/vue@3.4.21/dist/vue.global.prod.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/vue-router@4.3.0/dist/vue-router.global.prod.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.8/dist/axios.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.2/dist/chart.umd.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11.10.8/dist/sweetalert2.all.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>

    <!-- Application Script -->
    <script type="module" src="assets/js/app.js?v=<?= time() ?>"></script>
</body>
</html>
