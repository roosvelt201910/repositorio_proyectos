<?php

declare(strict_types=1);

namespace App\Controllers;

use App\DTO\Request;
use App\Services\DublinCoreService;

class OaiPmhController
{
    public function handle(Request $request): void
    {
        $verb = (string)$request->query('verb', 'Identify');
        $xml = DublinCoreService::generateOaiPmhXml($verb, $request->allQuery());

        header('Content-Type: text/xml; charset=UTF-8');
        echo $xml;
        exit;
    }
}
