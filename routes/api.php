<?php

declare(strict_types=1);

use App\Controllers\AuthController;
use App\Controllers\CommunityController;
use App\Controllers\DashboardController;
use App\Controllers\FileController;
use App\Controllers\NotificationController;
use App\Controllers\OaiPmhController;
use App\Controllers\ProjectController;
use App\Controllers\ReportController;
use App\Controllers\SettingController;
use App\Controllers\UserController;
use App\Middleware\AuthMiddleware;
use App\Middleware\OptionalAuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Services\Router;

/** @var Router $router */

$router->group(['prefix' => 'api/v1', 'middleware' => [RateLimitMiddleware::class]], function (Router $api) {

    // -------------------------------------------------------------
    // AUTENTICACIÓN
    // -------------------------------------------------------------
    $api->post('/auth/login', [AuthController::class, 'login']);
    $api->post('/auth/logout', [AuthController::class, 'logout'], [AuthMiddleware::class]);
    $api->get('/auth/me', [AuthController::class, 'me'], [AuthMiddleware::class]);
    $api->put('/auth/profile', [AuthController::class, 'updateProfile'], [AuthMiddleware::class]);
    $api->post('/auth/profile', [AuthController::class, 'updateProfile'], [AuthMiddleware::class]);
    $api->post('/auth/change-password', [AuthController::class, 'changePassword'], [AuthMiddleware::class]);

    // -------------------------------------------------------------
    // PROYECTOS Y BÚSQUEDA ACADÉMICA
    // -------------------------------------------------------------
    $api->get('/projects', [ProjectController::class, 'index'], [OptionalAuthMiddleware::class]);
    $api->get('/projects/my-projects', [ProjectController::class, 'myProjects'], [AuthMiddleware::class]);
    $api->get('/projects/{id}', [ProjectController::class, 'show'], [OptionalAuthMiddleware::class]);
    $api->get('/projects/{id}/cover', [ProjectController::class, 'cover']);
    $api->post('/projects', [ProjectController::class, 'store'], [AuthMiddleware::class]);
    $api->put('/projects/{id}', [ProjectController::class, 'update'], [AuthMiddleware::class]);
    $api->post('/projects/{id}/submit', [ProjectController::class, 'submit'], [AuthMiddleware::class]);
    $api->post('/projects/{id}/review', [ProjectController::class, 'review'], [AuthMiddleware::class]);
    $api->post('/projects/{id}/evaluate', [ProjectController::class, 'evaluate'], [AuthMiddleware::class]);
    $api->post('/projects/{id}/publish', [ProjectController::class, 'publish'], [AuthMiddleware::class]);
    $api->post('/observations/{id}/respond', [ProjectController::class, 'respondObservation'], [AuthMiddleware::class]);
    $api->get('/projects/{id}/evaluators', [ProjectController::class, 'getProjectEvaluators'], [AuthMiddleware::class]);
    $api->post('/projects/{id}/assign-evaluators', [ProjectController::class, 'assignEvaluators'], [AuthMiddleware::class]);
    $api->delete('/projects/{id}/evaluators/{assignmentId}', [ProjectController::class, 'removeEvaluator'], [AuthMiddleware::class]);
    $api->get('/evaluators', [ProjectController::class, 'getAvailableEvaluators'], [AuthMiddleware::class]);

    // -------------------------------------------------------------
    // COMUNIDADES, COLECCIONES Y PARÁMETROS
    // -------------------------------------------------------------
    $api->get('/communities', [CommunityController::class, 'index']);
    $api->get('/communities/{slug}', [CommunityController::class, 'show']);
    $api->post('/communities', [CommunityController::class, 'storeCommunity'], [AuthMiddleware::class]);
    $api->post('/collections', [CommunityController::class, 'storeCollection'], [AuthMiddleware::class]);
    $api->get('/academic-programs', [CommunityController::class, 'programs']);
    $api->get('/academic-programs/all', [CommunityController::class, 'allPrograms'], [AuthMiddleware::class]);
    $api->post('/academic-programs', [CommunityController::class, 'storeProgram'], [AuthMiddleware::class]);
    $api->put('/academic-programs/{id}', [CommunityController::class, 'updateProgram'], [AuthMiddleware::class]);
    $api->post('/academic-programs/upload-logo', [CommunityController::class, 'uploadProgramLogo'], [AuthMiddleware::class]);
    $api->post('/academic-programs/{id}/logo', [CommunityController::class, 'uploadProgramLogo'], [AuthMiddleware::class]);
    $api->get('/project-types', [CommunityController::class, 'types']);
    $api->get('/academic-periods', [CommunityController::class, 'periods']);
    $api->get('/rubrics', [CommunityController::class, 'rubrics']);

    // -------------------------------------------------------------
    // GESTIÓN DE USUARIOS Y ROLES (SUPERADMIN / ADMIN)
    // -------------------------------------------------------------
    $api->get('/users', [UserController::class, 'index'], [AuthMiddleware::class]);
    $api->post('/users', [UserController::class, 'store'], [AuthMiddleware::class]);
    $api->put('/users/{id}', [UserController::class, 'update'], [AuthMiddleware::class]);
    $api->post('/users/{id}/toggle-status', [UserController::class, 'toggleStatus'], [AuthMiddleware::class]);
    $api->post('/users/{id}/reset-password', [UserController::class, 'resetPassword'], [AuthMiddleware::class]);
    $api->get('/roles', [UserController::class, 'roles'], [AuthMiddleware::class]);

    // -------------------------------------------------------------
    // GESTIÓN DOCUMENTAL (CARGA, DESCARGA, VISUALIZACIÓN)
    // -------------------------------------------------------------
    $api->post('/files/upload', [FileController::class, 'upload'], [AuthMiddleware::class]);
    $api->get('/files/{id}/download', [FileController::class, 'download'], [OptionalAuthMiddleware::class]);
    $api->get('/files/{id}/view', [FileController::class, 'view'], [OptionalAuthMiddleware::class]);

    // -------------------------------------------------------------
    // DASHBOARDS Y ESTADÍSTICAS
    // -------------------------------------------------------------
    $api->get('/dashboard/public', [DashboardController::class, 'publicStats']);
    $api->get('/dashboard/admin', [DashboardController::class, 'adminStats'], [AuthMiddleware::class]);
    $api->get('/dashboard/student', [DashboardController::class, 'studentStats'], [AuthMiddleware::class]);
    $api->get('/dashboard/evaluator', [DashboardController::class, 'evaluatorStats'], [AuthMiddleware::class]);

    // -------------------------------------------------------------
    // REPORTES Y EXPORTACIONES
    // -------------------------------------------------------------
    $api->get('/reports/export-projects', [ReportController::class, 'exportProjects'], [AuthMiddleware::class]);

    // -------------------------------------------------------------
    // NOTIFICACIONES
    // -------------------------------------------------------------
    $api->get('/notifications', [NotificationController::class, 'index'], [AuthMiddleware::class]);
    $api->post('/notifications/{id}/read', [NotificationController::class, 'markAsRead'], [AuthMiddleware::class]);
    $api->post('/notifications/read-all', [NotificationController::class, 'markAllAsRead'], [AuthMiddleware::class]);

    // -------------------------------------------------------------
    // CONFIGURACIÓN INSTITUCIONAL
    // -------------------------------------------------------------
    $api->get('/settings/public', [SettingController::class, 'publicSettings']);
    $api->get('/settings', [SettingController::class, 'index'], [AuthMiddleware::class]);
    $api->put('/settings', [SettingController::class, 'update'], [AuthMiddleware::class]);
    $api->post('/settings/logo', [SettingController::class, 'uploadLogo'], [AuthMiddleware::class]);
    $api->post('/settings/hero-image', [SettingController::class, 'uploadHeroImage'], [AuthMiddleware::class]);
    $api->post('/settings/document', [SettingController::class, 'uploadDocument'], [AuthMiddleware::class]);

    // -------------------------------------------------------------
    // INTEROPERABILIDAD OAI-PMH 2.0
    // -------------------------------------------------------------
    $api->get('/oai', [OaiPmhController::class, 'handle']);
});
