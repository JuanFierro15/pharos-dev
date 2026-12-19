<?php

declare(strict_types=1);

namespace Pharos\Pruebas;

use DateTimeImmutable;
use PDO;
use Pharos\Formulario\Conexion;
use Pharos\Formulario\Notificador;
use Pharos\Formulario\Reloj;
use Pharos\Formulario\SolicitudGuardada;
use RuntimeException;

final class Soporte
{
    public const URL = 'http://localhost/api/solicitud.php';

    /**
     * @return array<string, mixed>
     */
    public static function config(): array
    {
        return require '/home/pharos/pharos-servidor/config.php';
    }

    /**
     * @return array<string, mixed>
     */
    public static function vigentes(): array
    {
        $ruta = __DIR__ . '/fixtures/vigentes.json';
        $contenido = file_get_contents($ruta);
        if ($contenido === false) {
            throw new RuntimeException("No se pudo leer {$ruta}");
        }

        return json_decode($contenido, true, 512, JSON_THROW_ON_ERROR);
    }

    public static function pdoAdmin(): PDO
    {
        $config = self::config();

        return Conexion::crear($config['base_datos_admin']);
    }

    public static function pdoSitio(): PDO
    {
        $config = self::config();

        return Conexion::crear($config['base_datos']);
    }

    public static function limpiarBase(): void
    {
        $pdo = self::pdoAdmin();
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        $pdo->exec('TRUNCATE TABLE consentimientos');
        $pdo->exec('TRUNCATE TABLE solicitudes');
        $pdo->exec('TRUNCATE TABLE limite_envios');
        $pdo->exec('TRUNCATE TABLE consecutivos');
        $pdo->exec('TRUNCATE TABLE eventos_titular');
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
    }

    /**
     * @return array<string, mixed>
     */
    public static function payload(): array
    {
        $vigentes = self::vigentes();

        return [
            'nombre' => 'Ana Pérez',
            'telefono' => '310 774 0572',
            'servicio' => 'agora',
            'mensaje' => 'Quiero una página para mi tienda.',
            'casillas' => [
                'terminos' => true,
                'datos' => true,
                'publicidad' => false,
            ],
            'documentos' => [
                'terminos' => $vigentes['documentos']['terminos']['version'],
                'datos-personales' => $vigentes['documentos']['datos-personales']['version'],
            ],
            'textos' => [
                'terminos' => $vigentes['casillas']['terminos'],
                'datos' => $vigentes['casillas']['datos'],
                'publicidad' => $vigentes['casillas']['publicidad'],
            ],
            'pagina' => 'https://pharos.example/#contacto',
            'sitio_web' => '',
        ];
    }

    /**
     * @param array<string, mixed>|string|null $cuerpo
     * @param list<string> $cabeceras
     * @return array{status: int, cabeceras: array<string, string>, cuerpo: string, json: mixed}
     */
    public static function peticion(string $metodo, array|string|null $cuerpo = null, array $cabeceras = []): array
    {
        $ch = curl_init(self::URL);
        $opciones = [
            CURLOPT_CUSTOMREQUEST => $metodo,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HEADER => true,
            CURLOPT_HTTPHEADER => self::armarCabeceras($cabeceras),
        ];
        if ($cuerpo !== null) {
            $opciones[CURLOPT_POSTFIELDS] = is_array($cuerpo)
                ? json_encode($cuerpo, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)
                : $cuerpo;
        }
        curl_setopt_array($ch, $opciones);
        $contenido = curl_exec($ch);
        if ($contenido === false) {
            $error = curl_error($ch);
            curl_close($ch);
            throw new RuntimeException("Error de curl: {$error}");
        }
        $tamanoCabecera = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
        curl_close($ch);

        return self::parsear((string) $contenido, $tamanoCabecera);
    }

    /**
     * @param list<array<string, mixed>|string> $cuerpos
     * @param list<string> $cabeceras
     * @return list<array{status: int, cabeceras: array<string, string>, cuerpo: string, json: mixed}>
     */
    public static function peticionesSimultaneas(array $cuerpos, array $cabeceras = []): array
    {
        $multi = curl_multi_init();
        $manejadores = [];
        foreach ($cuerpos as $cuerpo) {
            $ch = curl_init(self::URL);
            curl_setopt_array($ch, [
                CURLOPT_CUSTOMREQUEST => 'POST',
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_HEADER => true,
                CURLOPT_HTTPHEADER => self::armarCabeceras($cabeceras),
                CURLOPT_POSTFIELDS => is_array($cuerpo)
                    ? json_encode($cuerpo, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)
                    : $cuerpo,
            ]);
            curl_multi_add_handle($multi, $ch);
            $manejadores[] = $ch;
        }
        do {
            $estado = curl_multi_exec($multi, $activos);
            if ($activos > 0) {
                curl_multi_select($multi, 1.0);
            }
        } while ($activos > 0 && $estado === CURLM_OK);

        $respuestas = [];
        foreach ($manejadores as $ch) {
            $contenido = curl_multi_getcontent($ch);
            $tamanoCabecera = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
            $respuestas[] = self::parsear((string) $contenido, $tamanoCabecera);
            curl_multi_remove_handle($multi, $ch);
            curl_close($ch);
        }
        curl_multi_close($multi);

        return $respuestas;
    }

    /**
     * @param list<string> $cabeceras
     * @return list<string>
     */
    private static function armarCabeceras(array $cabeceras): array
    {
        $tieneTipo = false;
        foreach ($cabeceras as $cabecera) {
            if (stripos($cabecera, 'Content-Type:') === 0) {
                $tieneTipo = true;
            }
        }
        $resultado = $tieneTipo ? $cabeceras : array_merge(['Content-Type: application/json'], $cabeceras);
        $resultado[] = 'Expect:';

        return $resultado;
    }

    /**
     * @return array{status: int, cabeceras: array<string, string>, cuerpo: string, json: mixed}
     */
    private static function parsear(string $contenido, int $tamanoCabecera): array
    {
        $cabeceraBruta = substr($contenido, 0, $tamanoCabecera);
        $cuerpo = substr($contenido, $tamanoCabecera);
        $lineas = preg_split('/\r\n|\n|\r/', trim($cabeceraBruta)) ?: [];
        $estado = 0;
        $cabeceras = [];
        foreach ($lineas as $linea) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $linea, $coincidencia) === 1) {
                $estado = (int) $coincidencia[1];
                $cabeceras = [];
                continue;
            }
            $posicion = strpos($linea, ':');
            if ($posicion === false) {
                continue;
            }
            $nombre = strtolower(trim(substr($linea, 0, $posicion)));
            $valor = trim(substr($linea, $posicion + 1));
            $cabeceras[$nombre] = $valor;
        }

        return [
            'status' => $estado,
            'cabeceras' => $cabeceras,
            'cuerpo' => $cuerpo,
            'json' => json_decode($cuerpo, true),
        ];
    }
}

final class RelojFijo implements Reloj
{
    public function __construct(private DateTimeImmutable $momento)
    {
    }

    public function ahora(): DateTimeImmutable
    {
        return $this->momento;
    }

    public function fijar(DateTimeImmutable $momento): void
    {
        $this->momento = $momento;
    }

    public static function utc(string $fecha): DateTimeImmutable
    {
        return new DateTimeImmutable($fecha, new \DateTimeZone('UTC'));
    }
}

final class NotificadorRegistro implements Notificador
{
    /** @var list<SolicitudGuardada> */
    public array $recibidas = [];

    public function notificar(SolicitudGuardada $solicitud): void
    {
        $this->recibidas[] = $solicitud;
    }
}

final class NotificadorQueFalla implements Notificador
{
    public function notificar(SolicitudGuardada $solicitud): void
    {
        throw new RuntimeException(
            'fallo de aviso para Ana Pérez al 3107740572: Quiero una página para mi tienda.',
        );
    }
}
