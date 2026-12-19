<?php

declare(strict_types=1);

use App\DTO\Request;
use App\DTO\Response;
use App\Repositories\ProjectRepository;
use App\Services\Router;

/** @var Router $router */

// Persistent Handle Resolution: /handle/IAH/{year}/{code}
$router->get('/handle/IAH/{year}/{code}', function (Request $req) {
    $year = (string)$req->routeParam('year');
    $code = (string)$req->routeParam('code');
    $handle = "IAH/$year/$code";

    $project = ProjectRepository::findByHandle($handle);
    if ($project) {
        // Redirect to project detail view in frontend
        header("Location: /repositorio/public/#/proyecto/{$project['id']}");
        exit;
    }

    Response::notFound("Identificador institucional '$handle' no encontrado.");
});
