<?php

declare(strict_types=1);

namespace App\Services;

class DublinCoreService
{
    public static function extractMetadata(array $project, array $authors, array $advisors, array $keywords, ?array $file): array
    {
        $meta = [];

        // Title
        $meta[] = ['element' => 'dc.title', 'qualifier' => null, 'value' => $project['title'], 'language' => 'es'];
        if (!empty($project['alternative_title'])) {
            $meta[] = ['element' => 'dc.title', 'qualifier' => 'alternative', 'value' => $project['alternative_title'], 'language' => 'en'];
        }

        // Creators (Authors)
        foreach ($authors as $a) {
            $meta[] = ['element' => 'dc.creator', 'qualifier' => null, 'value' => $a['full_name'], 'language' => null];
        }

        // Contributors (Advisors)
        foreach ($advisors as $adv) {
            $meta[] = ['element' => 'dc.contributor', 'qualifier' => 'advisor', 'value' => $adv['full_name'], 'language' => null];
        }

        // Subjects (Keywords)
        foreach ($keywords as $kw) {
            $meta[] = ['element' => 'dc.subject', 'qualifier' => null, 'value' => $kw['keyword'], 'language' => $kw['language'] ?? 'es'];
        }

        // Description (Abstract)
        $meta[] = ['element' => 'dc.description', 'qualifier' => 'abstract', 'value' => $project['abstract'], 'language' => 'es'];
        if (!empty($project['abstract_en'])) {
            $meta[] = ['element' => 'dc.description', 'qualifier' => 'abstract', 'value' => $project['abstract_en'], 'language' => 'en'];
        }

        // Publisher
        $meta[] = ['element' => 'dc.publisher', 'qualifier' => null, 'value' => 'Instituto de Educación Superior Público "Alto Huallaga"', 'language' => 'es'];

        // Date
        if (!empty($project['publication_date'])) {
            $meta[] = ['element' => 'dc.date', 'qualifier' => 'issued', 'value' => $project['publication_date'], 'language' => null];
        }
        $meta[] = ['element' => 'dc.date', 'qualifier' => 'created', 'value' => (string)($project['execution_year'] ?? date('Y')), 'language' => null];

        // Type & Format
        $meta[] = ['element' => 'dc.type', 'qualifier' => null, 'value' => $project['project_type_name'] ?? 'info:eu-repo/semantics/bachelorThesis', 'language' => 'es'];
        $meta[] = ['element' => 'dc.format', 'qualifier' => 'mimetype', 'value' => $file['mime_type'] ?? 'application/pdf', 'language' => null];

        // Identifier
        if (!empty($project['persistent_uri'])) {
            $meta[] = ['element' => 'dc.identifier', 'qualifier' => 'uri', 'value' => $project['persistent_uri'], 'language' => null];
        }
        $meta[] = ['element' => 'dc.identifier', 'qualifier' => 'institutional', 'value' => $project['code'], 'language' => null];

        // Language & Rights
        $meta[] = ['element' => 'dc.language', 'qualifier' => 'iso', 'value' => 'spa', 'language' => null];
        $meta[] = ['element' => 'dc.rights', 'qualifier' => null, 'value' => $project['license_type'] ?? 'CC BY 4.0', 'language' => null];
        $meta[] = ['element' => 'dc.coverage', 'qualifier' => 'spatial', 'value' => 'Tocache, San Martín, Perú', 'language' => 'es'];

        return $meta;
    }

    public static function generateHtmlMetaTags(array $project, array $authors, ?array $mainFile): array
    {
        $tags = [];
        $tags[] = ['name' => 'citation_title', 'content' => $project['title']];
        foreach ($authors as $a) {
            $tags[] = ['name' => 'citation_author', 'content' => $a['full_name']];
        }
        if (!empty($project['publication_date'])) {
            $tags[] = ['name' => 'citation_publication_date', 'content' => date('Y/m/d', strtotime($project['publication_date']))];
        }
        $tags[] = ['name' => 'citation_technical_report_institution', 'content' => 'Instituto de Educación Superior Público "Alto Huallaga"'];
        $tags[] = ['name' => 'citation_language', 'content' => 'es'];

        if ($mainFile && !empty($mainFile['id'])) {
            $pdfUrl = ConfigService::get('app.url') . "/api/v1/files/{$mainFile['id']}/download";
            $tags[] = ['name' => 'citation_pdf_url', 'content' => $pdfUrl];
        }

        return $tags;
    }

    public static function generateOaiPmhXml(string $verb, array $params = []): string
    {
        $responseDate = gmdate('Y-m-d\TH:i:s\Z');
        $baseUrl = ConfigService::get('app.url') . '/api/v1/oai';

        $xml = new \SimpleXMLElement('<?xml version="1.0" encoding="UTF-8"?><OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.openarchives.org/OAI/2.0/ http://www.openarchives.org/OAI/2.0/OAI-PMH.xsd"/>');
        $xml->addChild('responseDate', $responseDate);
        $requestNode = $xml->addChild('request', htmlspecialchars($baseUrl));
        $requestNode->addAttribute('verb', $verb);

        if ($verb === 'Identify') {
            $idNode = $xml->addChild('Identify');
            $idNode->addChild('repositoryName', 'Repositorio Institucional de Innovación y Aplicación Tecnológica - IES Alto Huallaga');
            $idNode->addChild('baseURL', $baseUrl);
            $idNode->addChild('protocolVersion', '2.0');
            $idNode->addChild('adminEmail', ConfigService::get('institution.contact.email', 'repositorio@iesaltohuallaga.edu.pe'));
            $idNode->addChild('earliestDatestamp', '2024-01-01T00:00:00Z');
            $idNode->addChild('deletedRecord', 'persistent');
            $idNode->addChild('granularity', 'YYYY-MM-DDThh:mm:ssZ');
        } elseif ($verb === 'ListMetadataFormats') {
            $formats = $xml->addChild('ListMetadataFormats');
            $format = $formats->addChild('metadataFormat');
            $format->addChild('metadataPrefix', 'oai_dc');
            $format->addChild('schema', 'http://www.openarchives.org/OAI/2.0/oai_dc.xsd');
            $format->addChild('metadataNamespace', 'http://www.openarchives.org/OAI/2.0/oai_dc/');
        } elseif ($verb === 'ListSets') {
            $setsNode = $xml->addChild('ListSets');
            $pdo = Database::getConnection();
            $comms = $pdo->query("SELECT name, slug FROM communities WHERE is_active = 1 ORDER BY name ASC")->fetchAll(\PDO::FETCH_ASSOC);
            foreach ($comms as $c) {
                $set = $setsNode->addChild('set');
                $set->addChild('setSpec', 'community:' . htmlspecialchars($c['slug']));
                $set->addChild('setName', htmlspecialchars('Comunidad: ' . $c['name']));
            }
            $colls = $pdo->query("SELECT name, slug FROM collections WHERE is_active = 1 ORDER BY name ASC")->fetchAll(\PDO::FETCH_ASSOC);
            foreach ($colls as $cl) {
                $set = $setsNode->addChild('set');
                $set->addChild('setSpec', 'collection:' . htmlspecialchars($cl['slug']));
                $set->addChild('setName', htmlspecialchars('Colección: ' . $cl['name']));
            }
        } elseif ($verb === 'ListIdentifiers') {
            $metadataPrefix = $params['metadataPrefix'] ?? 'oai_dc';
            if ($metadataPrefix !== 'oai_dc') {
                $err = $xml->addChild('error', 'El formato solicitado no es soportado por este servidor. Use metadataPrefix=oai_dc.');
                $err->addAttribute('code', 'cannotDisseminateFormat');
            } else {
                $projects = \App\Repositories\ProjectRepository::search([], 1, 100, 'recent', true);
                $listNode = $xml->addChild('ListIdentifiers');
                foreach ($projects['items'] as $p) {
                    $header = $listNode->addChild('header');
                    $header->addChild('identifier', 'oai:iesaltohuallaga.edu.pe:' . $p['id']);
                    $header->addChild('datestamp', gmdate('Y-m-d\TH:i:s\Z', strtotime($p['publication_date'] ?? $p['created_at'] ?? 'now')));
                    if (!empty($p['community_slug'])) {
                        $header->addChild('setSpec', 'community:' . $p['community_slug']);
                    }
                    if (!empty($p['collection_slug'])) {
                        $header->addChild('setSpec', 'collection:' . $p['collection_slug']);
                    }
                }
            }
        } elseif ($verb === 'ListRecords') {
            $metadataPrefix = $params['metadataPrefix'] ?? 'oai_dc';
            if ($metadataPrefix !== 'oai_dc') {
                $err = $xml->addChild('error', 'El formato solicitado no es soportado por este servidor. Use metadataPrefix=oai_dc.');
                $err->addAttribute('code', 'cannotDisseminateFormat');
            } else {
                $projects = \App\Repositories\ProjectRepository::search([], 1, 100, 'recent', true);
                $listNode = $xml->addChild('ListRecords');
                foreach ($projects['items'] as $p) {
                    self::appendOaiRecord($listNode, $p);
                }
            }
        } elseif ($verb === 'GetRecord') {
            $identifier = $params['identifier'] ?? '';
            $id = 0;
            if (preg_match('/(\d+)$/', $identifier, $matches)) {
                $id = (int)$matches[1];
            }
            $project = null;
            if ($id > 0) {
                $found = \App\Repositories\ProjectRepository::findById($id, true);
                if ($found && $found['status'] === 'published') {
                    $project = $found;
                }
            }

            if (!$project) {
                $err = $xml->addChild('error', 'El registro solicitado no existe o no se encuentra publicado en el repositorio.');
                $err->addAttribute('code', 'idDoesNotExist');
            } else {
                $getNode = $xml->addChild('GetRecord');
                self::appendOaiRecord($getNode, $project);
            }
        } else {
            $err = $xml->addChild('error', "El verbo '{$verb}' no es válido según la especificación OAI-PMH 2.0.");
            $err->addAttribute('code', 'badVerb');
        }

        $rawXml = $xml->asXML() ?: '';
        if (!empty($rawXml)) {
            $stylesheetUrl = '/repositorio/public/assets/oai2.xsl';
            $rawXml = str_replace(
                '<?xml version="1.0" encoding="UTF-8"?>',
                '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<?xml-stylesheet type="text/xsl" href="' . $stylesheetUrl . '"?>',
                $rawXml
            );
        }

        return $rawXml;
    }

    private static function appendOaiRecord(\SimpleXMLElement $parent, array $project): void
    {
        $record = $parent->addChild('record');
        $header = $record->addChild('header');
        $header->addChild('identifier', 'oai:iesaltohuallaga.edu.pe:' . $project['id']);
        $header->addChild('datestamp', gmdate('Y-m-d\TH:i:s\Z', strtotime($project['publication_date'] ?? $project['created_at'] ?? 'now')));
        if (!empty($project['community_slug'])) {
            $header->addChild('setSpec', 'community:' . $project['community_slug']);
        }
        if (!empty($project['collection_slug'])) {
            $header->addChild('setSpec', 'collection:' . $project['collection_slug']);
        }

        $metadata = $record->addChild('metadata');
        $dc = $metadata->addChild('oai_dc:dc', null, 'http://www.openarchives.org/OAI/2.0/oai_dc/');
        $dc->addAttribute('xmlns:dc', 'http://purl.org/dc/elements/1.1/', 'http://www.w3.org/2000/xmlns/');

        // dc:title
        $dc->addChild('dc:title', htmlspecialchars($project['title']), 'http://purl.org/dc/elements/1.1/');
        if (!empty($project['alternative_title'])) {
            $dc->addChild('dc:title', htmlspecialchars($project['alternative_title']), 'http://purl.org/dc/elements/1.1/');
        }

        // dc:creator
        $authors = $project['authors'] ?? [];
        foreach ($authors as $auth) {
            $name = is_array($auth) ? ($auth['full_name'] ?? '') : (string)$auth;
            if ($name !== '') {
                $dc->addChild('dc:creator', htmlspecialchars($name), 'http://purl.org/dc/elements/1.1/');
            }
        }

        // dc:contributor (advisors)
        $advisors = $project['advisors'] ?? [];
        foreach ($advisors as $adv) {
            $name = is_array($adv) ? ($adv['full_name'] ?? '') : (string)$adv;
            if ($name !== '') {
                $dc->addChild('dc:contributor', htmlspecialchars($name), 'http://purl.org/dc/elements/1.1/');
            }
        }

        // dc:subject
        $keywords = $project['keywords'] ?? [];
        foreach ($keywords as $kw) {
            $word = is_array($kw) ? ($kw['keyword'] ?? '') : (string)$kw;
            if ($word !== '') {
                $dc->addChild('dc:subject', htmlspecialchars($word), 'http://purl.org/dc/elements/1.1/');
            }
        }

        // dc:description
        if (!empty($project['abstract'])) {
            $dc->addChild('dc:description', htmlspecialchars($project['abstract']), 'http://purl.org/dc/elements/1.1/');
        }

        // dc:publisher
        $dc->addChild('dc:publisher', 'Instituto de Educación Superior Tecnológico Público "Alto Huallaga"', 'http://purl.org/dc/elements/1.1/');

        // dc:date
        $year = !empty($project['execution_year']) ? (string)$project['execution_year'] : date('Y');
        $dc->addChild('dc:date', $year, 'http://purl.org/dc/elements/1.1/');

        // dc:type
        $dc->addChild('dc:type', 'info:eu-repo/semantics/bachelorThesis', 'http://purl.org/dc/elements/1.1/');
        $dc->addChild('dc:type', htmlspecialchars($project['project_type_name'] ?? 'Proyecto de Aplicación Tecnológica'), 'http://purl.org/dc/elements/1.1/');

        // dc:format
        $dc->addChild('dc:format', 'application/pdf', 'http://purl.org/dc/elements/1.1/');

        // dc:identifier
        $handle = $project['handle_url'] ?? (!empty($project['handle_identifier']) ? 'http://localhost:8888/repositorio/public/handle/' . $project['handle_identifier'] : null);
        if ($handle) {
            $dc->addChild('dc:identifier', htmlspecialchars($handle), 'http://purl.org/dc/elements/1.1/');
        }
        $dc->addChild('dc:identifier', 'oai:iesaltohuallaga.edu.pe:' . $project['id'], 'http://purl.org/dc/elements/1.1/');

        // dc:language
        $dc->addChild('dc:language', 'spa', 'http://purl.org/dc/elements/1.1/');

        // dc:rights
        $dc->addChild('dc:rights', 'info:eu-repo/semantics/openAccess', 'http://purl.org/dc/elements/1.1/');
        $license = $project['license_type'] ?? 'Creative Commons Atribución 4.0 Internacional (CC BY 4.0)';
        $dc->addChild('dc:rights', htmlspecialchars($license), 'http://purl.org/dc/elements/1.1/');
    }
}
