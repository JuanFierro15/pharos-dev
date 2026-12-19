<?php

declare(strict_types=1);

use Pharos\Formulario\ControladorSolicitud;
use Pharos\Formulario\NotificadorNulo;
use Pharos\Formulario\RelojSistema;

require __DIR__ . '/vendor/autoload.php';

$config = require __DIR__ . '/config.php';

return new ControladorSolicitud($config, new RelojSistema(), new NotificadorNulo());
