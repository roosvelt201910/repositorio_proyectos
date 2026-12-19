<?php

declare(strict_types=1);

return [
    'name' => 'Instituto de Educación Superior Público "Alto Huallaga"',
    'short_name' => 'IES Alto Huallaga',
    'location' => 'Tocache, San Martín, Perú',
    'repository_title' => 'Repositorio Institucional de Proyectos de Innovación y Aplicación Tecnológica',
    'colors' => [
        'primary' => '#123B6D',    // Azul institucional
        'dark' => '#092744',       // Azul oscuro
        'garnet' => '#841F3D',     // Granate
        'white' => '#FFFFFF',      // Blanco
        'light_gray' => '#F4F6F9', // Gris claro
        'approved' => '#198754',   // Verde de estado aprobado
    ],
    'contact' => [
        'email' => 'repositorio@iesaltohuallaga.edu.pe',
        'phone' => '+51 42 519230',
        'address' => 'Av. Fernando Belaúnde Terry Km 1.5, Tocache, Perú',
        'website' => 'https://iesaltohuallaga.edu.pe',
    ],
    'handle_prefix' => env('HANDLE_PREFIX', 'IAH'),
    'persistent_uri_base' => env('PERSISTENT_URI_BASE', 'http://localhost:8888/repositorio/public/handle/IAH'),
    'default_license' => 'CC BY 4.0',
    'max_file_size_mb' => (int)env('MAX_FILE_SIZE_MB', 50),
    'allowed_extensions' => explode(',', env('ALLOWED_EXTENSIONS', 'pdf,doc,docx,zip,rar,png,jpg,jpeg')),
];
