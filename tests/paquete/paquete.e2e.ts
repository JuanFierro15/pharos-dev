import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import https from 'node:https';
import path from 'node:path';

const PUERTO = process.env.PAQUETE_PUERTO ?? '8453';
const MOTOR = process.env.PAQUETE_MOTOR ?? 'mysql';
const SITIO = process.env.PAQUETE_SITIO ?? path.resolve('test-results', 'paquete-sitio');
const CASA = '/home/pharos';

function docker(
  servicio: string,
  argumentos: string[],
  opciones: string[] = [],
): { estado: number | null; salida: string; error: string } {
  const resultado = spawnSync(
    'docker',
    [
      'compose',
      '-p',
      'pharos-paquete',
      '-f',
      path.join('servidor', 'docker', 'compose.paquete.yaml'),
      'exec',
      '-T',
      ...opciones,
      servicio,
      ...argumentos,
    ],
    { encoding: 'utf8' },
  );
  return { estado: resultado.status, salida: resultado.stdout ?? '', error: resultado.stderr ?? '' };
}

/** Corre una orden con el usuario de la cuenta, como por SSH en el hosting. */
function cuenta(orden: string): string {
  const { estado, salida, error } = docker('php', ['bash', '-c', orden], [
    '--user',
    'pharos',
    '--workdir',
    CASA,
  ]);
  expect(estado, `${orden}\n${error}`).toBe(0);
  return salida.trim();
}

function mysql(consulta: string, usuario = 'root', clave = 'root_pruebas') {
  return docker('db', [
    'mysql',
    `-u${usuario}`,
    `-p${clave}`,
    '--default-character-set=utf8mb4',
    '--batch',
    '--raw',
    '-N',
    'pharos',
    '-e',
    consulta,
  ]);
}

function sql(consulta: string): string {
  const { estado, salida, error } = mysql(consulta);
  expect(estado, `${consulta}\n${error}`).toBe(0);
  return salida.trim();
}

/** Pide la ruta tal cual: el navegador resolvería los `..` antes de enviarla. */
function pedirCruda(ruta: string): Promise<{ estado: number; cuerpo: string }> {
  return new Promise((resolver, rechazar) => {
    // Cada petición abre su conexión: Apache cierra a los 5 s las que quedan
    // libres, y reusar una en ese momento falla.
    const opciones = {
      host: 'localhost',
      port: PUERTO,
      path: ruta,
      rejectUnauthorized: false,
      agent: false,
    } as const;
    https
      .get(opciones, (res) => {
        const partes: Buffer[] = [];
        res.on('data', (parte: Buffer) => partes.push(parte));
        res.on('end', () =>
          resolver({ estado: res.statusCode ?? 0, cuerpo: Buffer.concat(partes).toString('utf8') }),
        );
      })
      .on('error', rechazar);
  });
}

function sha256(datos: Buffer | string): string {
  return createHash('sha256').update(datos).digest('hex');
}

/** Permisos y ruta de cada archivo, sin config.php, que no viene en el paquete. */
function archivos(carpeta: string): Array<{ modo: string; ruta: string }> {
  return cuenta(`find ${carpeta} -type f ! -path pharos-servidor/config.php -printf '%m %P\\n'`)
    .split('\n')
    .map((linea) => ({ modo: linea.slice(0, 3), ruta: linea.slice(4) }));
}

const CON_DISPARADORES = [
  '002_disparadores_consentimientos.sql',
  '004_vencimiento_consentimientos.sql',
];

/** Con la fecha en que se creó cada uno: quitarlo y volver a ponerlo se nota. */
function disparadores(): string {
  return sql(
    'SELECT trigger_name, created, definer, action_statement FROM information_schema.triggers WHERE trigger_schema = DATABASE() ORDER BY 1',
  );
}

let radicado = '';

// Con el registro binario, scripts/probar-paquete.mjs publica sin migrar: aquí se ve
// la falla y su salida, y las pruebas que siguen usan la base que queda.
if (MOTOR === 'mysql') {
  test('0. Con el registro binario, migrar falla en la 002 hasta que se permite crear disparadores', () => {
    expect(
      sql('SELECT @@log_bin, @@log_bin_trust_function_creators'),
      'La base debe arrancar con log_bin encendido y log_bin_trust_function_creators apagado: sin eso esta prueba no prueba nada.',
    ).toBe('1\t0');
    const migrar = 'php pharos-servidor/migrar.php';
    const migraciones = () => sql('SELECT nombre FROM migraciones ORDER BY nombre');

    const primero = docker('php', ['bash', '-c', migrar], ['--user', 'pharos', '--workdir', CASA]);
    expect(primero.estado, primero.salida).not.toBe(0);
    expect(primero.error).toContain('002_disparadores_consentimientos.sql');
    expect(primero.error).toContain('1419');
    expect(migraciones()).toBe('001_tablas.sql');

    sql('SET GLOBAL log_bin_trust_function_creators = 1');
    expect(cuenta(migrar)).toBe(
      'Migraciones aplicadas: 002_disparadores_consentimientos.sql, 003_vencimiento.sql, 004_vencimiento_consentimientos.sql, 005_quitar_candado_total.sql',
    );
    expect(migraciones()).toBe(
      '001_tablas.sql\n002_disparadores_consentimientos.sql\n003_vencimiento.sql\n004_vencimiento_consentimientos.sql\n005_quitar_candado_total.sql',
    );
  });

  test('0b. Si el error 1419 sale al repetir una migración, no falta ningún disparador', () => {
    const migrar = 'php pharos-servidor/migrar.php';
    const antes = disparadores();
    for (const migracion of CON_DISPARADORES) {
      sql(`DELETE FROM migraciones WHERE nombre IN ('${migracion}', '005_quitar_candado_total.sql')`);
      sql('SET GLOBAL log_bin_trust_function_creators = 0');
      const intento = docker('php', ['bash', '-c', migrar], ['--user', 'pharos', '--workdir', CASA]);
      expect(intento.estado, intento.salida).not.toBe(0);
      expect(intento.error).toContain(migracion);
      expect(intento.error).toContain('1419');
      expect(disparadores()).toBe(antes);

      sql('SET GLOBAL log_bin_trust_function_creators = 1');
      expect(cuenta(migrar)).toBe(
        `Migraciones aplicadas: ${migracion}, 005_quitar_candado_total.sql`,
      );
      expect(disparadores()).toBe(antes);
    }
  });
}

test('1. En public_html queda lo compilado y la API, y nada más', () => {
  const dist = path.join(SITIO, 'dist');
  const esperados = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile())
    .map((entrada) =>
      path.relative(dist, path.join(entrada.parentPath, entrada.name)).split(path.sep).join('/'),
    )
    .filter((ruta) => ruta !== '_headers');
  const subidos = archivos('public_html');
  expect(subidos.map((archivo) => archivo.ruta).sort()).toEqual(
    [...esperados, 'api/solicitud.php'].sort(),
  );
  expect(esperados).toContain('.htaccess');
  expect(subidos.filter((archivo) => archivo.modo !== '644')).toEqual([]);
});

test('2. En la carpeta privada queda la lista cerrada, con las librerías sin las de desarrollo', () => {
  const subidos = archivos('pharos-servidor');
  const propios = subidos.map((a) => a.ruta).filter((ruta) => !ruta.startsWith('vendor/'));
  const src = readdirSync(path.resolve('servidor', 'privado', 'src')).map((n) => `src/${n}`);
  expect(propios.sort()).toEqual(
    [
      'arranque.php',
      'config.ejemplo.php',
      'migraciones/001_tablas.sql',
      'migraciones/002_disparadores_consentimientos.sql',
      'migraciones/003_vencimiento.sql',
      'migraciones/004_vencimiento_consentimientos.sql',
      'migraciones/005_quitar_candado_total.sql',
      'migrar.php',
      'titular.php',
      'vigentes.json',
      ...src,
    ].sort(),
  );
  expect(cuenta('ls -A pharos-servidor/vendor').split('\n').sort()).toEqual([
    'autoload.php',
    'composer',
    'phpmailer',
  ]);
  expect(subidos.filter((archivo) => archivo.modo !== '644')).toEqual([]);
});

test('2b. El .tar.gz no trae config.php ni librerías del equipo, y solo escribe en sus dos carpetas', () => {
  const nombres = cuenta('tar -tzf paquete.tar.gz').split('\n');
  expect(nombres.length).toBeGreaterThan(50);
  expect(
    nombres.filter(
      (n) => !/^(?:public_html|pharos-servidor)\/[^/]/.test(n) && n !== 'pharos-servidor/',
    ),
  ).toEqual([]);
  expect(nombres.filter((n) => n.split('/').includes('..'))).toEqual([]);
  // Cada carpeta viene una sola vez, con sus permisos; public_html/ no, porque
  // los suyos los pone el hosting.
  const carpetas = nombres.flatMap((n) => {
    const partes = n.replace(/\/$/, '').split('/').slice(0, -1);
    return partes.map((_, i) => `${partes.slice(0, i + 1).join('/')}/`);
  });
  expect(new Set(nombres.filter((n) => n.endsWith('/')))).toEqual(
    new Set(carpetas.filter((n) => n !== 'public_html/')),
  );
  expect(nombres).toEqual(
    expect.arrayContaining(['public_html/api/', 'public_html/legal/terminos/', 'pharos-servidor/src/']),
  );
  expect(new Set(nombres).size).toBe(nombres.length);
  // La copia del sitio tenía los dos: ver scripts/probar-paquete.mjs.
  expect(nombres).not.toContain('pharos-servidor/config.php');
  expect(nombres.filter((n) => n.startsWith('pharos-servidor/vendor/phpunit/'))).toEqual([]);
});

test('2c. Los permisos son los del paquete con cualquier umask, también sobre carpetas que ya estaban mal', () => {
  for (const umask of ['0002', '0022', '0077']) {
    for (const antes of ['', 'mkdir -m 777 public_html/legal pharos-servidor']) {
      const permisos = cuenta(
        [
          'set -e',
          'rm -rf permisos; mkdir permisos; cd permisos',
          'mkdir -m 750 public_html',
          antes,
          `umask ${umask}`,
          'tar -xpzf ../paquete.tar.gz',
          // %m muestra también el setgid: 2755.
          "find . -mindepth 1 -printf '%y%m %P\\n'",
          'cd ..; rm -rf permisos',
        ].join('\n'),
      ).split('\n');
      const caso = `umask ${umask}, antes: ${antes || 'nada'}`;
      expect(permisos, caso).toContain('d755 public_html/legal');
      expect(permisos, caso).toContain('f644 public_html/index.html');
      expect(permisos.filter((linea) => !/^(?:f644|d755) /.test(linea)).sort(), caso).toEqual([
        'd700 pharos-servidor',
        'd750 public_html',
      ]);
    }
  }
});

test('3. Extraer no cambia los permisos de las carpetas y config.php solo lo lee la cuenta', () => {
  expect(cuenta("stat -c '%a %U' public_html pharos-servidor pharos-servidor/config.php")).toBe(
    ['750 pharos', '700 pharos', '600 pharos'].join('\n'),
  );
  expect(cuenta('find public_html pharos-servidor -perm /022')).toBe('');
});

test('4. Un envío real desde la página deja la solicitud, el consentimiento y el aviso por correo', async ({
  page,
}) => {
  const errores: string[] = [];
  page.on('pageerror', (error) => errores.push(error.message));
  page.on('console', (mensaje) => {
    if (mensaje.type() === 'error') errores.push(mensaje.text());
  });
  await page.goto('/');
  const form = page.locator('#contacto form');
  await form.locator('[name="nombre"]').fill('Titular de Prueba Ñandú');
  await form.locator('[name="telefono"]').fill('300 000 0000');
  await form.locator('[name="servicio"]').selectOption('faro');
  await form.locator('[name="mensaje"]').fill('Envío de prueba del paquete.');
  await form.locator('[name="terminos"]').check();
  await form.locator('[name="datos"]').check();
  await form.locator('[data-enviar]').click();
  await expect(page.getByRole('heading', { name: 'Recibimos tu solicitud' })).toBeVisible();
  radicado = (await page.locator('[data-radicado]').textContent())?.trim() ?? '';
  expect(radicado).toMatch(/^PH-\d{8}-0001$/);
  expect(errores).toEqual([]);

  expect(
    sql('SELECT radicado, tipo, servicio, nombre, telefono, mensaje, estado FROM solicitudes'),
  ).toBe(
    [
      radicado,
      'cotizacion',
      'faro',
      'Titular de Prueba Ñandú',
      '3000000000',
      'Envío de prueba del paquete.',
      'nueva',
    ].join('\t'),
  );

  const huella = async (documento: string): Promise<string> => {
    const respuesta = await page.request.get(`/legal/${documento}/v1.md`);
    expect(respuesta.status(), documento).toBe(200);
    expect(respuesta.headers()['content-type'], documento).toBe('text/markdown; charset=utf-8');
    return sha256(await respuesta.body());
  };
  expect(
    sql(
      'SELECT radicado, pagina_url, terminos_version, terminos_huella, datos_version, datos_huella, obligatorias_marcadas, publicidad FROM consentimientos',
    ),
  ).toBe(
    [
      radicado,
      `https://localhost:${PUERTO}/`,
      '1',
      await huella('terminos'),
      '1',
      await huella('datos-personales'),
      '1',
      '0',
    ].join('\t'),
  );

  const correos = docker('php', ['curl', '-s', 'http://correo:8025/api/v1/messages']);
  const { messages } = JSON.parse(correos.salida) as { messages: Array<{ Subject: string }> };
  expect(messages).toHaveLength(1);
  expect(messages[0].Subject).toContain(radicado);
});

test('5. El motor es el pedido y ningún usuario edita ni borra un consentimiento', () => {
  const version = sql('SELECT VERSION()');
  expect(version).toMatch(MOTOR === 'mariadb' ? /^10\.6\..*MariaDB/ : /^8\.0\.\d+$/);
  for (const [usuario, clave] of [
    ['pharos_sitio', 'clave_sitio_pruebas'],
    ['pharos_admin', 'clave_admin_pruebas'],
  ]) {
    for (const consulta of [
      'UPDATE consentimientos SET publicidad = 1',
      'DELETE FROM consentimientos',
    ]) {
      const intento = mysql(consulta, usuario, clave);
      expect(intento.estado, `${usuario}: ${consulta}`).not.toBe(0);
      expect(intento.error).toContain('consentimientos es solo de insercion');
    }
  }
  const quitar = mysql(
    'DROP TRIGGER consentimientos_borrar_vencidos',
    'pharos_sitio',
    'clave_sitio_pruebas',
  );
  expect(quitar.estado).not.toBe(0);
  expect(quitar.error).toMatch(/denied/);
  expect(sql('SELECT publicidad FROM consentimientos')).toBe('0');
});

test('5b. Correr a mano el archivo de una migración se detiene y no quita ningún disparador', () => {
  const antes = disparadores();
  expect(antes.split('\n')).toHaveLength(3);
  for (const migracion of CON_DISPARADORES) {
    const archivo = readFileSync(path.resolve('servidor', 'migraciones', migracion), 'utf8');
    const intento = mysql(archivo, 'pharos_admin', 'clave_admin_pruebas');
    expect(intento.estado, migracion).not.toBe(0);
    expect(intento.error).toContain('1359');
    expect(disparadores()).toBe(antes);
  }
});

test('6. Nada de lo privado se puede pedir por la web', async () => {
  const privados = ['config.php', ...archivos('pharos-servidor').map((archivo) => archivo.ruta)];
  // De las librerías basta una muestra: la carpeta entera está fuera.
  const muestra = privados.filter(
    (ruta) => !ruta.startsWith('vendor/') || ruta === 'vendor/composer/installed.json',
  );
  expect(muestra.length).toBeGreaterThan(20);
  const subidas = [
    '/',
    '/api/',
    '/pharos-servidor/',
    '/../pharos-servidor/',
    '/api/../../pharos-servidor/',
    '/%2e%2e/pharos-servidor/',
    '/api/%2e%2e/%2e%2e/pharos-servidor/',
    '/..%2fpharos-servidor/',
    '/.%2e/pharos-servidor/',
    '//pharos-servidor/',
  ];
  for (const ruta of muestra) {
    for (const subida of subidas) {
      const { estado, cuerpo } = await pedirCruda(`${subida}${ruta}`);
      expect([400, 403, 404], `${subida}${ruta} dio ${estado}`).toContain(estado);
      expect(cuerpo, `${subida}${ruta}`).not.toMatch(/clave_|<\?php|CREATE TABLE/);
    }
  }
  for (const ruta of ['/_headers', '/.htaccess', '/paquete.tar.gz', '/../paquete.tar.gz', '/api/']) {
    const { estado } = await pedirCruda(ruta);
    expect([400, 403, 404], `${ruta} dio ${estado}`).toContain(estado);
  }
  expect(await pedirCruda('/api/solicitud.php')).toEqual({
    estado: 405,
    cuerpo: '{"error":"metodo"}',
  });
});

test('7. Con http redirige a https', () => {
  const { salida } = docker('php', ['curl', '-sI', 'http://localhost/legal/terminos/']);
  expect(salida).toMatch(/^HTTP\/1\.1 301 /);
  expect(salida).toMatch(/^location: https:\/\/localhost\/legal\/terminos\/\r?$/im);
});

test('7b. Nuestro .htaccess no deja ver la lista de archivos de /legal/', async () => {
  expect((await pedirCruda('/legal/')).estado).toBe(403);
  // Sin él, este Apache sí la muestra: el 403 es de nuestro archivo.
  cuenta('mv public_html/.htaccess htaccess-aparte');
  try {
    const lista = await pedirCruda('/legal/');
    expect(lista.estado).toBe(200);
    expect(lista.cuerpo).toContain('Index of /legal');
  } finally {
    cuenta('mv htaccess-aparte public_html/.htaccess');
  }
  expect((await pedirCruda('/legal/')).estado).toBe(403);
});

test('8. Extraer el paquete encima repone sus archivos y no toca config.php ni la base', async () => {
  const antes = cuenta('sha256sum pharos-servidor/config.php; stat -c "%a %Y" pharos-servidor/config.php');
  const vigentes = sha256(readFileSync(path.join(SITIO, 'servidor', 'privado', 'vigentes.json')));
  cuenta('echo dañado > pharos-servidor/vigentes.json; echo dañado > public_html/index.html');
  cuenta('tar -xpzf paquete.tar.gz');
  expect(cuenta('sha256sum pharos-servidor/config.php; stat -c "%a %Y" pharos-servidor/config.php')).toBe(
    antes,
  );
  expect(cuenta('sha256sum < pharos-servidor/vigentes.json')).toContain(vigentes);
  expect(cuenta("stat -c '%a' public_html pharos-servidor")).toBe('750\n700');
  expect(cuenta('php pharos-servidor/migrar.php')).toBe('Sin migraciones pendientes.');
  expect(sql('SELECT COUNT(*) FROM consentimientos')).toBe('1');
  expect((await pedirCruda('/')).cuerpo).toContain('</html>');
});

test('9. La solicitud de prueba se suprime y queda la constancia', () => {
  expect(radicado).not.toBe('');
  expect(
    cuenta(`php pharos-servidor/titular.php suprimir ${radicado} --canal formulario --atendio Prueba`),
  ).toBe(`Solicitud ${radicado} suprimida.`);
  expect(sql('SELECT nombre, telefono, mensaje, estado FROM solicitudes')).toBe(
    'NULL\tNULL\tNULL\tsuprimida',
  );
  expect(sql('SELECT radicado, tipo FROM eventos_titular')).toBe(`${radicado}\tsupresion`);
  expect(sql('SELECT COUNT(*) FROM consentimientos')).toBe('1');
});
