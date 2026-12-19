<?php

declare(strict_types=1);

// Copia este archivo como config.php en el servidor y cambia los valores.
// Este archivo de ejemplo no tiene claves reales.

return [
    'origenes' => [
        'https://pharos.example',
    ],
    'limite_por_hora' => 5,
    'sal_ip' => 'cambia-esta-sal-por-una-cadena-larga-y-aleatoria',
    'vigentes' => __DIR__ . '/vigentes.json',
    'base_datos' => [
        'host' => 'localhost',
        'puerto' => 3306,
        'nombre' => 'pharos',
        'usuario' => 'pharos_sitio',
        'contrasena' => 'cambia-esta-clave-del-usuario-del-sitio',
        'charset' => 'utf8mb4',
    ],
    'base_datos_admin' => [
        'host' => 'localhost',
        'puerto' => 3306,
        'nombre' => 'pharos',
        'usuario' => 'pharos_admin',
        'contrasena' => 'cambia-esta-clave-del-usuario-admin',
        'charset' => 'utf8mb4',
    ],
];
