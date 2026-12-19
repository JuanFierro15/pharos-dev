<?php

declare(strict_types=1);

ini_set('display_errors', '0');

$controlador = require dirname(__DIR__, 2) . '/pharos-servidor/arranque.php';
$controlador->atender();
