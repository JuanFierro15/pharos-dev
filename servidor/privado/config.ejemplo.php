<?php

declare(strict_types=1);

// Copia este archivo como config.php en el servidor y cambia los valores.
// Este archivo de ejemplo no tiene claves reales.

return [
    // Sin barra final: 'https://pharos.example', no 'https://pharos.example/'.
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
    'correo' => [
        'host' => 'mail.pharos.example',
        'puerto' => 465,
        'seguridad' => 'smtps',        // 'smtps' (465), 'starttls' (587) o 'ninguna' (solo pruebas)
        'usuario' => 'avisos@pharos.example',
        'contrasena' => 'cambia-esta-clave',
        'remitente' => 'avisos@pharos.example',
        'nombre_remitente' => 'Formulario Pharos Dev',
        'destinatarios' => ['contacto@pharos.example'],
        'segundos_espera' => 10,
    ],
];
