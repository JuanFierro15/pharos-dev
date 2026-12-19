<?php

declare(strict_types=1);

namespace Pharos\Formulario;

use JsonException;
use RuntimeException;
use stdClass;
use Throwable;

final class ControladorSolicitud
{
    /**
     * @param array<string, mixed> $config
     */
    public function __construct(
        private readonly array $config,
        private readonly Reloj $reloj,
        private readonly Notificador $notificador,
    ) {
    }

    public function atender(): void
    {
        $cuerpo = file_get_contents('php://input');
        if ($cuerpo === false) {
            $cuerpo = '';
        }
        $this->emitir($this->manejar($_SERVER, $cuerpo));
    }

    /**
     * @param array<string, mixed> $servidor
     */
    public function manejar(array $servidor, string $cuerpo): Respuesta
    {
        try {
            $metodo = $servidor['REQUEST_METHOD'] ?? '';
            if ($metodo !== 'POST') {
                return new Respuesta(405, ['error' => 'metodo'], ['Allow' => 'POST']);
            }

            if (array_key_exists('HTTP_ORIGIN', $servidor)) {
                $origen = $servidor['HTTP_ORIGIN'];
                if (!is_string($origen) || !in_array($origen, $this->config['origenes'], true)) {
                    return new Respuesta(403, ['error' => 'origen']);
                }
            }

            $tipo = $servidor['CONTENT_TYPE'] ?? $servidor['HTTP_CONTENT_TYPE'] ?? '';
            $partes = explode(';', is_string($tipo) ? $tipo : '');
            if (strtolower(trim($partes[0])) !== 'application/json') {
                return new Respuesta(415, ['error' => 'tipo']);
            }

            if (strlen($cuerpo) > 16384) {
                return new Respuesta(413, ['error' => 'tamano']);
            }

            try {
                $decodificado = json_decode($cuerpo, false, 512, JSON_THROW_ON_ERROR);
            } catch (JsonException $excepcion) {
                return new Respuesta(400, ['error' => 'json']);
            }
            if (!$decodificado instanceof stdClass) {
                return new Respuesta(400, ['error' => 'json']);
            }
            $datos = json_decode($cuerpo, true);
            if (!is_array($datos)) {
                return new Respuesta(400, ['error' => 'json']);
            }

            $pdo = Conexion::crear($this->config['base_datos']);
            $vigentes = $this->leerVigentes();
            $procesador = new ProcesadorSolicitud(
                $pdo,
                $this->config,
                $vigentes,
                $this->reloj,
                $this->notificador,
            );
            $ip = is_string($servidor['REMOTE_ADDR'] ?? null) ? $servidor['REMOTE_ADDR'] : '';
            $agente = is_string($servidor['HTTP_USER_AGENT'] ?? null)
                ? $servidor['HTTP_USER_AGENT']
                : '';

            return $procesador->procesar($datos, $ip, $agente);
        } catch (Throwable $excepcion) {
            error_log('solicitud: error interno');

            return new Respuesta(500, ['error' => 'interno']);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function leerVigentes(): array
    {
        $ruta = (string) ($this->config['vigentes'] ?? '');
        $contenido = $ruta !== '' ? file_get_contents($ruta) : false;
        if ($contenido === false) {
            throw new RuntimeException('No se pudo leer vigentes.json');
        }
        $vigentes = json_decode($contenido, true, 512, JSON_THROW_ON_ERROR);
        if (
            !is_array($vigentes)
            || !isset($vigentes['documentos'], $vigentes['casillas'])
            || !is_array($vigentes['documentos'])
            || !is_array($vigentes['casillas'])
        ) {
            throw new RuntimeException('vigentes.json no tiene la forma esperada');
        }

        return $vigentes;
    }

    private function emitir(Respuesta $respuesta): void
    {
        http_response_code($respuesta->estado);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        foreach ($respuesta->cabeceras as $nombre => $valor) {
            header($nombre . ': ' . $valor);
        }
        echo json_encode(
            $respuesta->cuerpo,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
        );
    }
}
