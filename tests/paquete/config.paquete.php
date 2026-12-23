<?php

declare(strict_types=1);

// El script de prueba cambia __PUERTO__ por el puerto de la corrida.
return [
    'origenes' => [
        'https://localhost:__PUERTO__',
    ],
    'limite_por_hora' => 5,
    'sal_ip' => 'sal-de-pruebas-paquete-pharos-1234567890',
    'prefijo_radicado' => 'PH',
    'vigentes' => __DIR__ . '/vigentes.json',
    'base_datos' => [
        'host' => 'db',
        'puerto' => 3306,
        'nombre' => 'pharos',
        'usuario' => 'pharos_sitio',
        'contrasena' => 'clave_sitio_pruebas',
        'charset' => 'utf8mb4',
    ],
    'base_datos_admin' => [
        'host' => 'db',
        'puerto' => 3306,
        'nombre' => 'pharos',
        'usuario' => 'pharos_admin',
        'contrasena' => 'clave_admin_pruebas',
        'charset' => 'utf8mb4',
    ],
    'correo' => [
        'host' => 'correo',
        'puerto' => 1025,
        'seguridad' => 'ninguna',
        'usuario' => 'avisos@pharos.example',
        'contrasena' => 'cambia-esta-clave',
        'remitente' => 'avisos@pharos.example',
        'nombre_remitente' => 'Formulario Pharos Dev',
        'destinatarios' => ['contacto@pharos.example'],
        'segundos_espera' => 3,
    ],
];
