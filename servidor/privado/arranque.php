<?php

declare(strict_types=1);

use Pharos\Formulario\Arranque;
use Pharos\Formulario\RelojSistema;

require __DIR__ . '/vendor/autoload.php';

$config = require __DIR__ . '/config.php';

return Arranque::crearControlador($config, new RelojSistema());
