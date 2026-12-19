<?php

declare(strict_types=1);

require_once __DIR__ . '/../vendor/autoload.php';

use App\Services\ConfigService;
use App\Services\Database;

ConfigService::load();

$action = $argv[1] ?? 'status';

try {
    $pdo = Database::getConnection();
    echo "=======================================================\n";
    echo "  REPOSITORIO IES ALTO HUALLAGA - CLI DE BASE DE DATOS \n";
    echo "=======================================================\n";
    echo "Conectado a MySQL: " . $pdo->getAttribute(PDO::ATTR_SERVER_VERSION) . "\n\n";

    if ($action === 'migrate') {
        echo "Ejecutando migraciones...\n";
        $migrationFiles = glob(__DIR__ . '/migrations/*.sql');
        sort($migrationFiles);

        foreach ($migrationFiles as $file) {
            echo "-> Procesando: " . basename($file) . " ... ";
            $sql = file_get_contents($file);
            $pdo->exec($sql);
            echo "OK\n";
        }
        echo "\n¡Todas las tablas fueron migradas exitosamente!\n";
    } elseif ($action === 'seed') {
        echo "Ejecutando seeders...\n";
        $seederFiles = glob(__DIR__ . '/seeders/*.php');
        sort($seederFiles);

        foreach ($seederFiles as $file) {
            require_once $file;
            $baseName = basename($file, '.php');
            // Remove leading numbers like 01_
            $cleanName = preg_replace('/^\d+_/', '', $baseName);
            $class = 'Database\\Seeders\\' . $cleanName;
            if (class_exists($class)) {
                echo "-> Ejecutando: $class ... ";
                $seeder = new $class();
                $seeder->run($pdo);
                echo "OK\n";
            }
        }
        echo "\n¡Datos iniciales sembrados exitosamente!\n";
    } elseif ($action === 'status') {
        $stmt = $pdo->query("SHOW TABLES");
        $tables = $stmt->fetchAll(PDO::FETCH_COLUMN);
        echo "Total de tablas en repositorio_iah: " . count($tables) . "\n";
        foreach ($tables as $t) {
            echo "  - $t\n";
        }
    } else {
        echo "Acción no reconocida. Uso: php database/cli.php [migrate|seed|status]\n";
    }
} catch (Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
    echo $e->getTraceAsString() . "\n";
    exit(1);
}
