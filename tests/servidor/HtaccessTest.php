<?php

declare(strict_types=1);

namespace Pharos\Pruebas;

use PHPUnit\Framework\TestCase;

/**
 * Sirve public/.htaccess con Apache, dentro de una carpeta temporal del
 * contenedor, como quedará en el hosting.
 */
final class HtaccessTest extends TestCase
{
    private const ORIGEN = '/repo/public/.htaccess';

    private const LEGALES = '/repo/src/content/legal';

    private const ENCABEZADOS = [
        'x-content-type-options' => 'nosniff',
        'referrer-policy' => 'strict-origin-when-cross-origin',
        'permissions-policy' => 'camera=(), microphone=(), geolocation=()',
        'x-frame-options' => 'DENY',
        'strict-transport-security' => 'max-age=31536000',
        'content-security-policy' => "default-src 'self'; object-src 'none'; "
            . "script-src 'self' https://static.cloudflareinsights.com; "
            . "connect-src 'self' https://cloudflareinsights.com; img-src 'self' data:; "
            . "style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; "
            . "base-uri 'self'; form-action 'self'",
    ];

    private string $nombre;

    private string $raiz;

    protected function setUp(): void
    {
        $this->nombre = 'prueba-' . bin2hex(random_bytes(6));
        $this->raiz = '/home/pharos/public_html/' . $this->nombre;
        mkdir($this->raiz, 0755, true);
        copy(self::ORIGEN, $this->raiz . '/.htaccess');
    }

    protected function tearDown(): void
    {
        exec('rm -rf ' . escapeshellarg($this->raiz));
    }

    public function testLosDocumentosLegalesLleganEnUtf8YConLosMismosBytes(): void
    {
        $rutas = glob(self::LEGALES . '/*/v*.md') ?: [];
        $this->assertNotEmpty($rutas);
        foreach ($rutas as $ruta) {
            $relativa = substr($ruta, strlen(self::LEGALES) + 1);
            @mkdir($this->raiz . '/' . dirname($relativa), 0755, true);
            copy($ruta, $this->raiz . '/' . $relativa);

            $respuesta = $this->pedir($relativa);

            $this->assertSame(200, $respuesta['status'], $relativa);
            $this->assertSame('text/markdown; charset=utf-8', $respuesta['cabeceras']['content-type'] ?? null, $relativa);
            $this->assertSame(hash_file('sha256', $ruta), hash('sha256', $respuesta['cuerpo']), $relativa);
            $this->assertEncabezados($respuesta['cabeceras'], $relativa);
        }
    }

    public function testLosDemasArchivosConservanSuTipoYSusEncabezados(): void
    {
        foreach (['index.html' => 'text/html', 'robots.txt' => 'text/plain', 'og.png' => 'image/png'] as $archivo => $tipo) {
            file_put_contents("{$this->raiz}/{$archivo}", 'contenido');

            $respuesta = $this->pedir($archivo);

            $this->assertSame(200, $respuesta['status'], $archivo);
            $this->assertSame($tipo, $respuesta['cabeceras']['content-type'] ?? null, $archivo);
            $this->assertEncabezados($respuesta['cabeceras'], $archivo);
        }
    }

    public function testLoQueLlevaHuellaSeGuardaUnAnio(): void
    {
        mkdir($this->raiz . '/_astro');
        foreach (['_astro/horizontal.a1b2.bin' => 'application/octet-stream', '_astro/x.a1b2.css' => 'text/css'] as $archivo => $tipo) {
            file_put_contents("{$this->raiz}/{$archivo}", 'contenido');

            $respuesta = $this->pedir($archivo);

            $this->assertSame(200, $respuesta['status'], $archivo);
            $this->assertSame('public, max-age=31536000, immutable', $respuesta['cabeceras']['cache-control'] ?? null, $archivo);
            $this->assertSame($tipo, $respuesta['cabeceras']['content-type'] ?? $tipo, $archivo);
            $this->assertEncabezados($respuesta['cabeceras'], $archivo);
        }
        // Lo demás se vuelve a pedir, y un 404 no queda guardado.
        file_put_contents("{$this->raiz}/index.html", 'contenido');
        foreach (['index.html' => 200, '_astro/no-existe.bin' => 404] as $archivo => $status) {
            $respuesta = $this->pedir($archivo);

            $this->assertSame($status, $respuesta['status'], $archivo);
            $this->assertArrayNotHasKey('cache-control', $respuesta['cabeceras'], $archivo);
        }
    }

    public function testUnaPaginaQueNoExisteTambienLlevaLosEncabezados(): void
    {
        $respuesta = $this->pedir('no-existe');

        $this->assertSame(404, $respuesta['status']);
        $this->assertEncabezados($respuesta['cabeceras'], 'no-existe');
    }

    public function testPorHttpRedirigeAHttps(): void
    {
        file_put_contents("{$this->raiz}/v1.md", 'contenido');

        $respuesta = $this->pedir('v1.md', []);

        $this->assertSame(301, $respuesta['status']);
        $this->assertSame("https://localhost/{$this->nombre}/v1.md", $respuesta['cabeceras']['location'] ?? null);
    }

    public function testLoQueDejaElHostingNoSePuedePedir(): void
    {
        mkdir($this->raiz . '/api');
        // Un hosting puede tenerlo activo: entonces error_log/algo entrega error_log.
        file_put_contents($this->raiz . '/.htaccess', "\nAcceptPathInfo On\n", FILE_APPEND);
        foreach (['', 'api/'] as $carpeta) {
            foreach (['error_log', 'php.ini', '.user.ini', 'core.7', 'core.12345', '.ftpquota'] as $archivo) {
                // Antes de que exista ya se niega: así lo comprueba la guía.
                $this->assertSame(403, $this->pedir($carpeta . $archivo)['status'], $carpeta . $archivo);
                file_put_contents("{$this->raiz}/{$carpeta}{$archivo}", 'privado');

                $respuesta = $this->pedir($carpeta . $archivo);

                $this->assertSame(403, $respuesta['status'], $carpeta . $archivo);
                $this->assertStringNotContainsString('privado', $respuesta['cuerpo'], $carpeta . $archivo);
                foreach (['/', '/x'] as $resto) {
                    $this->assertSame(403, $this->pedir($carpeta . $archivo . $resto)['status'], $carpeta . $archivo . $resto);
                }
                // Por http, primero https y ahí el 403.
                $this->assertSame(301, $this->pedir($carpeta . $archivo, [])['status'], $carpeta . $archivo);
            }
            // Con mod_speling, Apache serviría el archivo aunque cambien las mayúsculas.
            foreach (['ERROR_LOG', 'Php.ini', '.User.Ini', 'CORE.7', '.FTPQUOTA'] as $archivo) {
                $this->assertSame(403, $this->pedir($carpeta . $archivo)['status'], $carpeta . $archivo);
            }
            // Un nombre parecido sí se sirve.
            foreach ([
                'mi_error_log.txt', 'core.js', 'core.7.js', 'encore.7',
                'php_ini', '_user.ini', '.user_ini', 'core17', '_ftpquota',
            ] as $archivo) {
                file_put_contents("{$this->raiz}/{$carpeta}{$archivo}", 'publico');
                $this->assertSame(200, $this->pedir($carpeta . $archivo)['status'], $carpeta . $archivo);
            }
        }
    }

    /**
     * @param array<string, string> $cabeceras
     */
    private function assertEncabezados(array $cabeceras, string $archivo): void
    {
        foreach (self::ENCABEZADOS as $nombre => $valor) {
            $this->assertSame($valor, $cabeceras[$nombre] ?? null, "{$archivo}: {$nombre}");
        }
    }

    /**
     * @param list<string> $cabeceras por defecto, como si el proxy del hosting ya hubiera recibido HTTPS
     * @return array{status: int, cabeceras: array<string, string>, cuerpo: string}
     */
    private function pedir(string $ruta, array $cabeceras = ['X-Forwarded-Proto: https']): array
    {
        $ch = curl_init("http://localhost/{$this->nombre}/{$ruta}");
        $recibidas = [];
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => $cabeceras,
            CURLOPT_HEADERFUNCTION => static function ($ch, string $linea) use (&$recibidas): int {
                $partes = explode(':', $linea, 2);
                if (count($partes) === 2) {
                    $recibidas[strtolower(trim($partes[0]))] = trim($partes[1]);
                }

                return strlen($linea);
            },
        ]);
        $cuerpo = curl_exec($ch);
        $this->assertIsString($cuerpo, curl_error($ch));
        $estado = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        return ['status' => $estado, 'cabeceras' => $recibidas, 'cuerpo' => $cuerpo];
    }
}
