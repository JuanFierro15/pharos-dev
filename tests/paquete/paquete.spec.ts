import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  BORRADOR,
  borrarSitioTemporal,
  crearSitioTemporal,
  type EstadoLegal,
} from '../ayudas/sitio-temporal.ts';

// `npm run paquete` sin Docker: los casos en que se detiene y, con Docker
// simulado, qué pasos corre. El paquete completo lo prueba paquete.e2e.ts.
const SITIO = path.resolve('test-results', 'paquete-rechazos');
const APROBADOS: EstadoLegal = { borrador: false, vigencia: '2025-01-01' };

// Un sitio compilado de verdad una sola vez, y la copia que cambia cada prueba.
const BASE = path.resolve('test-results', `paquete-${process.pid}`);
const COMPILADO = path.join(BASE, 'compilado');
const CASO = path.join(BASE, 'caso');
const SIN_PROGRAMAS = path.join(BASE, 'sin-programas');
const [FAKE, RELOJ] = ['fake-child-process.mjs', 'reloj-simulado.mjs'].map(
  (archivo) => pathToFileURL(path.resolve('tests', 'formulario', archivo)).href,
);

const SIMULADO = ['--import', RELOJ, '--import', FAKE];
// Lo mismo, con la salida cerrada desde el comienzo, como al cerrar la terminal.
const SIN_TERMINAL = [
  '-e',
  `const hijo = require('node:child_process').spawn(
    process.execPath, [...${JSON.stringify(SIMULADO)}, ...process.argv.slice(1)]);
  hijo.stdout.destroy();
  hijo.stderr.destroy();
  hijo.on('exit', (codigo) => process.exit(codigo ?? 9));`,
  '--',
];

interface Resultado {
  estado: number | null;
  salida: string;
  errores: string;
}

test.describe.configure({ timeout: 120_000 });
test.afterEach(() => {
  borrarSitioTemporal(SITIO);
  borrarSitioTemporal(CASO);
});
test.afterAll(() => {
  borrarSitioTemporal(COMPILADO);
  rmSync(BASE, { recursive: true, force: true });
});

/** Prepara el sitio con un paquete de una corrida anterior ya armado. */
function preparar(estado: EstadoLegal): void {
  crearSitioTemporal(SITIO, estado);
  dejarPaqueteViejo(SITIO);
}

function dejarPaqueteViejo(sitio: string): void {
  mkdirSync(path.join(sitio, 'paquete'), { recursive: true });
  writeFileSync(path.join(sitio, 'paquete', 'pharos-viejo.tar.gz'), 'viejo');
}

function empaquetar(
  variables: Record<string, string> = {},
  argumentos: string[] = [],
  sitio = SITIO,
  opcionesNode: string[] = [],
): Resultado {
  mkdirSync(SIN_PROGRAMAS, { recursive: true });
  const env: Record<string, string | undefined> = { ...process.env };
  for (const clave of Object.keys(env)) {
    // En Windows se llama Path, y con dos variables no se sabe cuál manda.
    if (/^(?:PATH$|SITIO_|LEGAL_ORIGEN_|FORMULARIO_ORIGEN_)/i.test(clave)) delete env[clave];
  }
  const resultado = spawnSync(
    process.execPath,
    [...opcionesNode, path.join('scripts', 'paquete.mjs'), ...argumentos],
    {
      cwd: sitio,
      // Con PATH en una carpeta vacía ninguna prueba llega al Docker real. Sin
      // definirla, Linux lo buscaría en /usr/bin.
      env: { ...env, PATH: SIN_PROGRAMAS, SITIO_URL: 'https://ejemplo.com', ...variables },
      encoding: 'utf8',
      timeout: 100_000,
    },
  );
  return {
    estado: resultado.status,
    salida: `${resultado.stdout}\n${resultado.stderr}`,
    errores: resultado.stderr,
  };
}

function esperarRechazo(
  resultado: Resultado,
  motivo: string | RegExp,
  sitio = SITIO,
): void {
  expect(resultado.estado, resultado.salida).toBe(1);
  expect(resultado.salida).toMatch(motivo);
  expect(resultado.salida).toContain('No se armó el paquete.');
  expect(existsSync(path.join(sitio, 'paquete')), 'no queda ni el paquete anterior').toBe(false);
}

test('PQ1. Con los textos legales en borrador no hay paquete, tampoco con LEGAL_ORIGEN_PRUEBAS', () => {
  preparar(BORRADOR);
  const freno = /src\/content\/legal\/terminos\/v1\.md: es borrador y tiene 6 marcas PENDIENTE/;
  esperarRechazo(empaquetar(), freno);
  const aprobados = path.resolve('tests', 'servidor', 'fixtures', 'legal');
  esperarRechazo(empaquetar({ LEGAL_ORIGEN_PRUEBAS: aprobados }), freno);
});

test('PQ2. Sin SITIO_URL, con http, en modo demo o con opciones no hay paquete', () => {
  preparar(APROBADOS);
  esperarRechazo(empaquetar({ SITIO_URL: '' }), /Define SITIO_URL/);
  esperarRechazo(empaquetar({ SITIO_URL: 'http://ejemplo.com' }), /Define SITIO_URL/);
  esperarRechazo(empaquetar({}, ['--outDir', 'otra']), /no recibe opciones/);
  esperarRechazo(empaquetar({ SITIO_DEMO: '1' }), /no puede ser demo ni de pruebas/);
});

for (const archivo of [
  'public/respaldo.sql',
  'public/info.php',
  'public/notas.md',
  'servidor/publico/otro.php',
  'public/.env.txt',
  'public/api/nota.txt',
  'servidor/privado/config.php.bak',
  'servidor/privado/src/notas.txt',
  'servidor/privado/src/.borrador.php',
  'servidor/migraciones/._001_tablas.sql',
]) {
  test(`PQ3. Un archivo fuera de la lista detiene el paquete: ${archivo}`, () => {
    preparar(APROBADOS);
    mkdirSync(path.dirname(path.join(SITIO, archivo)), { recursive: true });
    writeFileSync(path.join(SITIO, archivo), 'contenido');
    esperarRechazo(empaquetar(), path.basename(archivo));
  });
}

test('PQ4. Si vigentes.json no corresponde a los documentos publicados, no hay paquete', () => {
  preparar(APROBADOS);
  const script = path.join(SITIO, 'scripts', 'vigentes.mjs');
  const original = readFileSync(script, 'utf8');
  const cambiado = original.replace("update(normalizado, 'utf8')", "update(`${normalizado} `, 'utf8')");
  expect(cambiado).not.toBe(original);
  writeFileSync(script, cambiado);
  esperarRechazo(empaquetar(), /La huella de \S+ v1 no coincide con vigentes\.json/);
});

/** Copia del sitio compilado para cambiarla, con un build:final que solo termina bien. */
function crearCaso(): void {
  if (!existsSync(COMPILADO)) {
    crearSitioTemporal(COMPILADO, APROBADOS);
    esperarSoloFaltaDocker(COMPILADO);
  }
  borrarSitioTemporal(CASO);
  cpSync(COMPILADO, CASO, {
    recursive: true,
    filter: (ruta) => ruta !== path.join(COMPILADO, 'node_modules'),
  });
  escribir('scripts/build-final.mjs', 'process.exit(0);\n');
}

function escribir(archivo: string, contenido = 'contenido'): void {
  const ruta = path.join(CASO, archivo);
  mkdirSync(path.dirname(ruta), { recursive: true });
  writeFileSync(ruta, contenido);
}

function esperarRechazoDelCaso(motivo: string | RegExp): void {
  dejarPaqueteViejo(CASO);
  esperarRechazo(empaquetar({}, [], CASO), motivo, CASO);
}

/** El sitio pasó todos los frenos: lo único que faltó fue Docker. */
function esperarSoloFaltaDocker(sitio = CASO): void {
  esperarRechazo(
    empaquetar({}, [], sitio),
    /^No se armó el paquete\. No se pudo correr docker: /m,
    sitio,
  );
}

/** Quita algo mientras corre `prueba` y después lo repone. */
function sin(archivo: string, prueba: () => void): void {
  const aparte = path.join(CASO, 'aparte');
  renameSync(path.join(CASO, archivo), aparte);
  prueba();
  renameSync(aparte, path.join(CASO, archivo));
}

function listar(carpeta: string): string[] {
  return readdirSync(path.join(CASO, carpeta), { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile())
    .map((entrada) =>
      path
        .relative(path.join(CASO, carpeta), path.join(entrada.parentPath, entrada.name))
        .split(path.sep)
        .join('/'),
    )
    .sort();
}

test('PQ5. En src/ solo van clases y en migraciones/ solo migraciones: lo demás se nombra y detiene el paquete', () => {
  crearCaso();
  for (const [carpeta, tipo, archivos] of [
    [
      'servidor/privado/src',
      'una clase',
      [
        'config.php',
        'config.PHP',
        'Clase.PHP',
        'Clase.php.bak',
        'Clase - copia.php',
        'Titular-php',
        'Correo/config.php',
        'correo/Aviso.php',
        '.oculta/Clase.php',
      ],
    ],
    [
      'servidor/migraciones',
      'una migración',
      [
        'respaldo.sql',
        '1_tablas.sql',
        '01_tablas.sql',
        '0001_tablas.sql',
        '001-tablas.sql',
        '003_.sql',
        '003 respaldo.sql',
        'viejas/001_tablas.sql',
        '001_tablas.sql.php',
        '001_tablas.sql.bak',
        '001_tablas-sql',
      ],
    ],
  ] as Array<[string, string, string[]]>) {
    for (const archivo of archivos) {
      escribir(`${carpeta}/${archivo}`);
      esperarRechazoDelCaso(`${path.basename(carpeta)}/${archivo} no se llama como ${tipo}`);
      // La carpeta también: Windows escribiría Correo/ dentro de correo/.
      rmSync(path.join(CASO, carpeta, archivo.split('/')[0]), { recursive: true });
    }
  }
  escribir('servidor/privado/src/Correo/Aviso.php');
  escribir('servidor/migraciones/003_otra_tabla.sql');
  esperarSoloFaltaDocker();
});

test('PQ6. Un enlace o una carpeta con el nombre de un archivo del servidor detiene el paquete', () => {
  crearCaso();
  escribir('servidor/privado/config.php', 'clave');
  for (const archivo of [
    'servidor/publico/solicitud.php',
    'servidor/privado/arranque.php',
    'servidor/privado/config.ejemplo.php',
    'servidor/privado/migrar.php',
    'servidor/privado/titular.php',
    'servidor/privado/vigentes.json',
    'servidor/privado/composer.json',
    'servidor/privado/composer.lock',
    'servidor/privado/src/PuntoEntrada.php',
  ]) {
    const ruta = path.join(CASO, archivo);
    const motivo = `${archivo} no es un archivo normal.`;
    sin(archivo, () => {
      // 'junction' no pide permisos en Windows; en Linux es un enlace normal.
      for (const destino of ['config.php', 'src']) {
        symlinkSync(path.join(CASO, 'servidor', 'privado', destino), ruta, 'junction');
        esperarRechazoDelCaso(motivo);
        rmSync(ruta, { recursive: true });
      }
      mkdirSync(ruta);
      esperarRechazoDelCaso(motivo);
      rmSync(ruta, { recursive: true });
    });
  }
  // Un enlace que se llama como una clase o una migración más.
  for (const archivo of ['servidor/privado/src/Clave.php', 'servidor/migraciones/003_clave.sql']) {
    const ruta = path.join(CASO, archivo);
    symlinkSync(path.join(CASO, 'servidor', 'privado', 'config.php'), ruta, 'junction');
    esperarRechazoDelCaso(`${ruta} no es un archivo normal.`);
    rmSync(ruta, { recursive: true });
  }
  // Los enlaces se borraron sin tocar lo que señalaban.
  expect(existsSync(path.join(CASO, 'servidor', 'privado', 'src', 'PuntoEntrada.php'))).toBe(true);
  esperarSoloFaltaDocker();
});

test('PQ6. Una carpeta con el nombre de la página o del texto de un documento legal detiene el paquete', () => {
  crearCaso();
  // El primero y el último de vigentes.json.
  for (const documento of ['cookies', 'terminos']) {
    for (const nombre of ['index.html', 'v1.md']) {
      const archivo = `dist/legal/${documento}/${nombre}`;
      sin(archivo, () => {
        escribir(`${archivo}/nota.txt`);
        esperarRechazoDelCaso(`${archivo} no es un archivo normal.`);
        rmSync(path.join(CASO, archivo), { recursive: true });
      });
    }
  }
  esperarSoloFaltaDocker();
});

test('PQ6. En dist/ solo van las extensiones de la lista y las versiones de los documentos legales', () => {
  crearCaso();
  for (const archivo of [
    'INFO.PHP',
    'sin-extension',
    'legal/terminos/v0.md',
    'legal/terminos/v01.md',
    'legal/terminos/v1.md.php',
    'legal/terminos/anterior/v1.md',
    'legal/a_1/v1.md',
    'otra/legal/terminos/v1.md',
    '.oculta/nota.txt',
    'sub/_headers',
    'sub/.htaccess',
  ]) {
    escribir(`dist/${archivo}`);
    esperarRechazoDelCaso(`dist/${archivo} no está en la lista de lo que se publica`);
    rmSync(path.join(CASO, 'dist', archivo));
  }
  const enlace = path.join(CASO, 'dist', 'enlace');
  symlinkSync(path.join(CASO, 'servidor'), enlace, 'junction');
  esperarRechazoDelCaso(`${enlace} no es un archivo normal.`);
  rmSync(enlace, { recursive: true });
  for (const extension of 'avif bin css html ico jpg js mp4 png svg txt webp woff2 xml'.split(' ')) {
    escribir(`dist/extras/archivo.${extension}`);
  }
  escribir('dist/extras/FOTO.JPG');
  escribir('dist/legal/terminos/v10.md');
  esperarSoloFaltaDocker();
});

test('PQ6. Una carpeta API/ publicada detiene el paquete, con cualquier mayúscula', () => {
  crearCaso();
  for (const carpeta of ['api', 'API', 'Api', 'apI']) {
    escribir(`dist/${carpeta}/nota.txt`);
    esperarRechazoDelCaso(`dist/${carpeta}/nota.txt no está en la lista de lo que se publica`);
    rmSync(path.join(CASO, 'dist', carpeta), { recursive: true });
  }
  escribir('dist/apicultura/nota.txt');
  escribir('dist/otra/api/nota.txt');
  esperarSoloFaltaDocker();
});

test('PQ7. Si falta algo necesario, se detiene antes de Docker y dice qué falta', () => {
  crearCaso();
  const casos = [
    ...['.htaccess', 'index.html', '404.html', 'robots.txt'].map((archivo) => [
      `dist/${archivo}`,
      `Falta ${archivo} en dist/.`,
    ]),
    ...['cookies', 'datos-personales', 'reembolso', 'terminos'].map((documento) => [
      `dist/legal/${documento}/index.html`,
      `Falta la página de ${documento} en dist/.`,
    ]),
    ...['cookies', 'terminos'].map((documento) => [
      `dist/legal/${documento}/v1.md`,
      `Falta ${documento} v1 en dist/.`,
    ]),
    ...[
      'servidor/publico/solicitud.php',
      'servidor/privado/arranque.php',
      'servidor/privado/config.ejemplo.php',
      'servidor/privado/migrar.php',
      'servidor/privado/titular.php',
      'servidor/privado/vigentes.json',
      'servidor/privado/composer.json',
      'servidor/privado/composer.lock',
      'servidor/privado/src/PuntoEntrada.php',
    ].map((archivo) => [archivo, `Falta ${archivo}.`]),
    ['servidor/publico', 'Falta servidor/publico/solicitud.php.'],
    ['servidor/privado/src', 'Falta servidor/privado/src/PuntoEntrada.php.'],
    ['servidor/migraciones/001_tablas.sql', 'Falta en servidor/migraciones/ la primera migración'],
    ['servidor/migraciones', 'Falta en servidor/migraciones/ la primera migración'],
  ];
  for (const [archivo, motivo] of casos) {
    sin(archivo, () => esperarRechazoDelCaso(motivo));
  }
  // Una migración 001_ dentro de otra carpeta no es la primera.
  sin('servidor/migraciones', () => {
    escribir('servidor/migraciones/viejas/001_tablas.sql');
    esperarRechazoDelCaso(
      'No se armó el paquete. Falta en servidor/migraciones/ la primera migración, 001_….sql.',
    );
    rmSync(path.join(CASO, 'servidor', 'migraciones'), { recursive: true });
  });
  // El aviso de privacidad es vigente, pero va dentro de otra página.
  const vigentes = readFileSync(path.join(CASO, 'servidor', 'privado', 'vigentes.json'), 'utf8');
  expect(Object.keys((JSON.parse(vigentes) as { documentos: object }).documentos)).toContain(
    'aviso-privacidad',
  );
  expect(existsSync(path.join(CASO, 'dist', 'legal', 'aviso-privacidad', 'index.html'))).toBe(false);
  esperarSoloFaltaDocker();
});

test('PQ7. Un nombre con otras mayúsculas detiene el paquete: Windows lo acepta y el hosting no', () => {
  crearCaso();
  for (const [archivo, cambiado, motivo] of [
    ['servidor/privado/arranque.php', 'Arranque.php', 'Falta servidor/privado/arranque.php.'],
    ['servidor/publico/solicitud.php', 'Solicitud.php', 'Falta servidor/publico/solicitud.php.'],
    [
      'servidor/privado/src/PuntoEntrada.php',
      'Puntoentrada.php',
      'Falta servidor/privado/src/PuntoEntrada.php.',
    ],
    ['servidor/privado/src', 'Src', 'Falta servidor/privado/src/PuntoEntrada.php.'],
    ['servidor/privado/migrar.php', 'Migrar.php', 'Falta servidor/privado/migrar.php.'],
    ['servidor/privado/vigentes.json', 'Vigentes.json', 'Falta servidor/privado/vigentes.json.'],
    ['dist/legal/terminos/index.html', 'Index.html', 'Falta la página de terminos en dist/.'],
  ]) {
    const ruta = path.join(CASO, archivo);
    const otra = path.join(path.dirname(ruta), cambiado);
    renameSync(ruta, otra);
    esperarRechazoDelCaso(motivo);
    renameSync(otra, ruta);
  }
  esperarSoloFaltaDocker();
});

test('PQ7. Si build:final falla, no se empaqueta el dist/ de una corrida anterior', () => {
  crearCaso();
  escribir('scripts/build-final.mjs', 'process.exit(1);\n');
  esperarRechazoDelCaso('No se armó el paquete. build:final no pasó.');
});

/** Corre el comando con Docker simulado: paquete/ queda armado, sin el .tar.gz. */
function empaquetarSimulado(
  estados: number[] = [0],
  simulacion: Record<string, unknown> = {},
  opcionesNode = SIMULADO,
): Resultado & { docker: string[][]; cortados: number; enOtroGrupo: string[]; salidas: unknown[] } {
  const log = path.join(CASO, 'eventos.jsonl');
  dejarPaqueteViejo(CASO);
  const resultado = empaquetar(
    {
      FAKE_CHILD_LOG: log,
      FAKE_CHILD_CONFIG: JSON.stringify({ status: { otro: estados }, ...simulacion }),
      // En Bogotá todavía es 19 de diciembre, 22:05.
      FAKE_FECHAS: JSON.stringify(['2026-12-20T03:05:00Z']),
    },
    [],
    CASO,
    opcionesNode,
  );
  const eventos = readFileSync(log, 'utf8')
    .trim()
    .split('\n')
    .map((linea) => JSON.parse(linea) as {
      tipo: string;
      comando?: string;
      args: string[];
      detached?: boolean;
      stdio?: string | string[];
    });
  return {
    ...resultado,
    docker: eventos.filter((evento) => evento.comando === 'docker').map((evento) => evento.args),
    cortados: eventos.filter((evento) => evento.tipo === 'kill').length,
    enOtroGrupo: eventos.filter((evento) => evento.detached).map((evento) => evento.args[0]),
    salidas: eventos
      .filter((evento) => evento.tipo === 'spawn')
      .map((evento) => [path.basename(evento.args[0]), evento.stdio]),
  };
}

const PASOS = ['build', 'create', 'cp', 'cp', 'cp', 'start', 'cp', 'cp'];
const aviso = (contenedor: string): string =>
  `Aviso: quedó un contenedor sin borrar. Bórralo con: docker rm --force ${contenedor}`;

test('PQ8. El paquete trae lo compilado, la API y la carpeta privada, y los permisos se fijan dentro del contenedor', () => {
  crearCaso();
  escribir('servidor/privado/config.php', 'clave');
  escribir('servidor/privado/vendor/phpunit/phpunit.php');
  const { estado, salida, docker, salidas } = empaquetarSimulado();
  expect(estado, salida).toBe(0);
  // Solo `create` usa tuberías: los demás escriben en la terminal, para que se vea su avance.
  expect(salidas).toEqual([
    ...['build-final.mjs', ...PASOS].map((paso) => [
      paso,
      paso === 'create' ? ['inherit', 'pipe', 'pipe'] : 'inherit',
    ]),
    ['rm', 'ignore'],
  ]);
  expect(salida).toContain('Paquete listo: paquete/pharos-2026-12-19-2205.tar.gz.');
  expect(salida).not.toContain('Aviso:');

  const src = readdirSync(path.resolve('servidor', 'privado', 'src'));
  expect(src).toContain('PuntoEntrada.php');
  expect(listar('paquete')).toEqual(
    [
      ...listar('dist')
        .filter((archivo) => archivo !== '_headers')
        .map((archivo) => `public_html/${archivo}`),
      'public_html/api/solicitud.php',
      'pharos-servidor/arranque.php',
      'pharos-servidor/config.ejemplo.php',
      'pharos-servidor/migrar.php',
      'pharos-servidor/titular.php',
      'pharos-servidor/vigentes.json',
      'pharos-servidor/migraciones/001_tablas.sql',
      'pharos-servidor/migraciones/002_disparadores_consentimientos.sql',
      'pharos-servidor/migraciones/003_vencimiento.sql',
      'pharos-servidor/migraciones/004_vencimiento_consentimientos.sql',
      'pharos-servidor/migraciones/005_quitar_candado_total.sql',
      ...src.map((archivo) => `pharos-servidor/src/${archivo}`),
    ].sort(),
  );

  const contenedor = docker[1][2];
  expect(contenedor).toMatch(/^pharos-empaquetar-\d+$/);
  // pipefail: un find que falla a medias dejaría un .tar.gz incompleto. 00755:
  // con menos cifras, Debian no quita el setgid de una carpeta.
  const orden = [
    'set -eo pipefail',
    'cd /paquete/pharos-servidor',
    'composer install --no-dev --no-interaction --no-progress --no-scripts --no-plugins --optimize-autoloader --strict-psr-autoloader',
    'rm composer.json composer.lock',
    'cd /paquete',
    'find public_html pharos-servidor -type d -exec chmod 00755 {} +',
    'find public_html pharos-servidor -type f -exec chmod 644 {} +',
    'chmod 00700 pharos-servidor',
    'find public_html pharos-servidor ! -path public_html -print0 | LC_ALL=C sort -z > /tmp/lista',
    'tar --null --no-recursion -T /tmp/lista --owner=0 --group=0 --numeric-owner -czf /tmp/paquete.tar.gz',
  ].join('\n');
  const paquete = path.join(CASO, 'paquete');
  const privado = path.join(CASO, 'servidor', 'privado');
  const enContenedor = `${contenedor}:/paquete/pharos-servidor`;
  expect(docker).toEqual([
    ['build', '--quiet', '--tag', 'pharos-empaquetar', path.join(CASO, 'servidor', 'docker')],
    [
      'create',
      '--name',
      contenedor,
      '--env',
      'COMPOSER_ALLOW_SUPERUSER=1',
      'pharos-empaquetar',
      'bash',
      '-c',
      orden,
    ],
    ['cp', paquete, `${contenedor}:/paquete`],
    ['cp', path.join(privado, 'composer.json'), `${enContenedor}/composer.json`],
    ['cp', path.join(privado, 'composer.lock'), `${enContenedor}/composer.lock`],
    ['start', '--attach', contenedor],
    ['cp', `${enContenedor}/vendor`, path.join(paquete, 'pharos-servidor')],
    [
      'cp',
      `${contenedor}:/tmp/paquete.tar.gz`,
      path.join(paquete, 'pharos-2026-12-19-2205.tar.gz'),
    ],
    ['rm', '--force', '--volumes', contenedor],
  ]);
});

for (const [indice, motivo] of [
  /Falló: docker build --quiet/,
  /Falló: docker create --name/,
  /Falló: docker cp .*[\\/]caso[\\/]paquete$/m,
  /Falló: docker cp .*composer\.json$/m,
  /Falló: docker cp .*composer\.lock$/m,
  /Falló: docker start --attach/,
  /Falló: docker cp \S+:\/paquete\/pharos-servidor\/vendor$/m,
  /Falló: docker cp \S+:\/tmp\/paquete\.tar\.gz$/m,
].entries()) {
  const paso = indice + 1;
  test(`PQ9. Si Docker falla en el paso ${paso} (${PASOS[indice]}), lo dice, no sigue y no queda el paquete ni el contenedor`, () => {
    crearCaso();
    for (const limpieza of [0, 1]) {
      const resultado = empaquetarSimulado([...Array<number>(indice).fill(0), 1, limpieza]);
      esperarRechazo(resultado, motivo, CASO);
      // Antes de crear el contenedor no hay nada que borrar.
      expect(resultado.docker.map(([orden]) => orden)).toEqual([
        ...PASOS.slice(0, paso),
        ...(paso > 1 ? ['rm'] : []),
      ]);
      if (paso > 1) {
        const contenedor = resultado.docker[1][2];
        expect(resultado.docker.at(-1)).toEqual(['rm', '--force', '--volumes', contenedor]);
      }
      const avisa = limpieza === 1 && paso > 2;
      expect(resultado.salida.includes('Aviso:'), resultado.salida).toBe(avisa);
      if (avisa) expect(resultado.salida).toContain(aviso(resultado.docker[1][2]));
      rmSync(path.join(CASO, 'eventos.jsonl'));
    }
  });
}

test('PQ9. Si docker create falla, lo que escribe Docker sale completo, con el motivo en la salida de error', () => {
  crearCaso();
  // Más de lo que cabe en una tubería (64 KiB) y menos de lo que Linux admite en una variable (128 KiB).
  const motivo = `Error response from daemon: ${'x'.repeat(100_000)} fin del motivo\n`;
  const resultado = empaquetarSimulado([0, 1, 0], {
    escribeEn: 'create',
    stdout: 'lo que va a la salida normal\n',
    stderr: motivo,
  });
  esperarRechazo(resultado, /Falló: docker create --name/, CASO);
  expect(resultado.docker.map(([orden]) => orden)).toEqual(['build', 'create', 'rm']);
  expect(resultado.salida).toContain('lo que va a la salida normal\n');
  expect(resultado.errores).toBe(`${motivo}No se armó el paquete. Falló: docker create --name\n`);
});

test('PQ9. Si el paquete sale bien y solo falla la limpieza, queda listo y avisa', () => {
  crearCaso();
  const { estado, salida, docker } = empaquetarSimulado([...PASOS.map(() => 0), 1]);
  expect(estado, salida).toBe(0);
  expect(salida).toContain('Paquete listo: paquete/pharos-2026-12-19-2205.tar.gz.');
  expect(salida).toContain(aviso(docker[1][2]));
  expect(existsSync(path.join(CASO, 'paquete', 'public_html', 'index.html'))).toBe(true);
});

for (const [senal, paso, pasos, cortados] of [
  ['SIGINT', 'build-final', [], 1],
  ['SIGINT', 'build', ['build'], 1],
  // Cortarlo dejaría el contenedor: Docker lo termina de crear igual.
  ['SIGINT', 'create', ['build', 'create', 'rm'], 0],
  ['SIGTERM', 'create', ['build', 'create', 'rm'], 0],
  ['SIGINT', 'start', [...PASOS.slice(0, 6), 'rm'], 1],
  ['SIGTERM', 'start', [...PASOS.slice(0, 6), 'rm'], 1],
  ['SIGHUP', 'start', [...PASOS.slice(0, 6), 'rm'], 1],
  // El .tar.gz ya está, pero quien interrumpe no espera un paquete.
  ['SIGINT', 'rm', [...PASOS, 'rm'], 0],
] as Array<[string, string, string[], number]>) {
  test(`PQ10. Con ${senal} durante ${paso}, borra el contenedor y no queda el paquete`, () => {
    crearCaso();
    const signalOnArg =
      paso === 'build-final' ? path.join(CASO, 'scripts', 'build-final.mjs') : paso;
    // Lo que termina antes de la limpieza sale bien; la limpieza, según el caso.
    const previos = pasos
      .filter((orden) => orden !== 'rm' && (orden !== paso || cortados === 0))
      .map(() => 0);
    for (const limpieza of [0, 1]) {
      const resultado = empaquetarSimulado([...previos, limpieza], {
        signalOnArg,
        signalName: senal,
      });
      esperarRechazo(resultado, `Lo interrumpió ${senal}.`, CASO);
      expect(resultado.docker.map(([orden]) => orden)).toEqual(pasos);
      expect(resultado.cortados).toBe(cortados);
      // Ctrl+C en la terminal cierra todo su grupo: `docker create` y la
      // limpieza van en otro.
      expect(resultado.enOtroGrupo).toEqual(
        pasos.filter((orden) => orden === 'create' || orden === 'rm'),
      );
      const contenedor = resultado.docker[1]?.[2];
      if (contenedor) {
        expect(resultado.docker.at(-1)).toEqual(['rm', '--force', '--volumes', contenedor]);
      }
      const avisa = limpieza === 1 && contenedor !== undefined;
      expect(resultado.salida.includes('Aviso:'), resultado.salida).toBe(avisa);
      if (avisa) expect(resultado.salida).toContain(aviso(contenedor));
      rmSync(path.join(CASO, 'eventos.jsonl'));
    }
  });
}

test('PQ10. Si se cierra la terminal durante create, borra igual el contenedor y no queda el paquete', () => {
  crearCaso();
  const { estado, docker } = empaquetarSimulado(
    [0],
    {
      signalOnArg: 'create',
      signalName: 'SIGHUP',
      escribeEn: 'create',
      stdout: 'identificador del contenedor\n',
      stderr: 'aviso de Docker\n',
    },
    SIN_TERMINAL,
  );
  expect(estado).toBe(1);
  expect(docker.map(([orden]) => orden)).toEqual(['build', 'create', 'rm']);
  expect(existsSync(path.join(CASO, 'paquete'))).toBe(false);
});
