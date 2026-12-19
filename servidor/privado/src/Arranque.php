<?php

declare(strict_types=1);

namespace Pharos\Formulario;

final class Arranque
{
    /**
     * @param array<string, mixed> $config
     */
    public static function crearControlador(array $config, Reloj $reloj): ControladorSolicitud
    {
        if (array_key_exists('correo', $config)) {
            $notificador = new NotificadorCorreo((array) $config['correo']);
        } else {
            $notificador = new NotificadorNulo();
        }

        return new ControladorSolicitud($config, $reloj, $notificador);
    }
}
