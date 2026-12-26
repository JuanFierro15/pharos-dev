#!/usr/bin/env node
// Arma en paquete/ lo que se sube al hosting, con su misma estructura, y un
// .tar.gz para extraerlo en cPanel. La guía está en docs/publicar.md.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'paquete');
const dist = path.join(raiz, 'dist');
const privado = path.join(raiz, 'servidor', 'privado');
const publico = path.join(destino, 'public_html');
const servidor = path.join(destino, 'pharos-servidor');
const migraciones = path.join(raiz, 'servidor', 'migraciones');
const IMAGEN = 'pharos-empaquetar';

// Listas cerradas: un archivo que no esté aquí detiene el paquete, para que
// nada nuevo quede publicado (ni falte) sin que alguien lo decida.
const EXTENSIONES_PUBLICAS = new Set([
  '.avif',
  '.css',
  '.html',
  '.ico',
  '.jpg',
  '.js',
  '.png',
  '.svg',
  '.txt',
  '.webp',
  '.woff2',
  '.xml',
]);
// Los .md publicados son solo las versiones de los documentos legales.
const DOCUMENTO_LEGAL = /^legal\/[a-z-]+\/v[1-9]\d*\.md$/;
// _headers solo lo lee Cloudflare Pages; en Apache manda .htaccess.
const SOLO_CLOUDFLARE = '_headers';
const API = ['solicitud.php'];
const PRIVADOS = [
  'arranque.php',
  'config.ejemplo.php',
  'migrar.php',
  'titular.php',
  'vigentes.json',
];
// Están en servidor/privado y no se suben.
const PRIVADOS_FUERA = new Set(['config.php', 'composer.json', 'composer.lock', 'vendor', 'src']);
// Por el nombre, para que no entre una copia de config.php ni un respaldo de
// la base: migrar.php ejecuta todo lo que haya en migraciones/.
const CLASE = /^(?:[A-Z]\w*\/)*[A-Z]\w*\.php$/;
const MIGRACION = /^\d{3}_\w+\.sql$/;
// Sin ellos no se arma el paquete, o el servidor no arranca.
const NECESARIOS = [
  ...API.map((archivo) => `servidor/publico/${archivo}`),
  ...[...PRIVADOS, 'composer.json', 'composer.lock', 'src/PuntoEntrada.php'].map(
    (archivo) => `servidor/privado/${archivo}`,
  ),
];

let actual = null;
let senal = null;

function listar(carpeta) {
  return readdirSync(carpeta, { recursive: true, withFileTypes: true })
    .filter((entrada) => !entrada.isDirectory())
    .map((entrada) => {
      const ruta = path.join(entrada.parentPath, entrada.name);
      if (!entrada.isFile()) throw new Error(`${ruta} no es un archivo normal.`);
      return path.relative(carpeta, ruta).split(path.sep).join('/');
    })
    .sort();
}

/** Con las mayúsculas exactas: Windows acepta otras, y en el hosting ese archivo no existiría. */
function existe(base, ruta) {
  let carpeta = base;
  return ruta.split('/').every((nombre) => {
    const esta =
      statSync(carpeta, { throwIfNoEntry: false })?.isDirectory() &&
      readdirSync(carpeta).includes(nombre);
    carpeta = path.join(carpeta, nombre);
    return esta;
  });
}

function copiar(origen, final) {
  mkdirSync(path.dirname(final), { recursive: true });
  copyFileSync(origen, final);
}

function correr(
  comando,
  argumentos,
  falla = `Falló: ${comando} ${argumentos.slice(0, 2).join(' ')}`,
) {
  return new Promise((resolver, rechazar) => {
    // Ctrl+C le llega a todo el grupo de la terminal, y `docker create` debe
    // terminar para que después se borre su contenedor.
    const aparte = argumentos[0] === 'create';
    actual = spawn(comando, argumentos, {
      cwd: raiz,
      // En Windows, un proceso aparte no puede escribir en esta consola: sin
      // las tuberías se perdería el motivo que da Docker.
      stdio: aparte ? ['inherit', 'pipe', 'pipe'] : 'inherit',
      detached: aparte,
      windowsHide: true,
    });
    // Sin pipe(): si la terminal se cierra, dejaría de leer y nunca llegaría 'close'.
    actual.stdout?.on('data', (texto) => process.stdout.write(texto));
    actual.stderr?.on('data', (texto) => process.stderr.write(texto));
    actual.on('error', (error) =>
      rechazar(new Error(`No se pudo correr ${comando}: ${error.message}`)),
    );
    // 'close' y no 'exit': llega cuando ya se leyó toda la salida.
    actual.on('close', (codigo) => {
      actual = null;
      if (senal) rechazar(new Error(`Lo interrumpió ${senal}.`));
      else if (codigo === 0) resolver();
      else rechazar(new Error(falla));
    });
  });
}

function comprobarServidor() {
  for (const necesario of NECESARIOS) {
    if (!existe(raiz, necesario)) {
      throw new Error(`Falta ${necesario}. Las mayúsculas también cuentan.`);
    }
    // Un enlace podría traer el contenido de config.php.
    if (!lstatSync(path.join(raiz, necesario)).isFile()) {
      throw new Error(`${necesario} no es un archivo normal.`);
    }
  }
  if (!existsSync(migraciones) || !listar(migraciones).some((archivo) => /^001_/.test(archivo))) {
    throw new Error('Falta en servidor/migraciones/ la primera migración, 001_….sql.');
  }
}

function copiarPublico() {
  const archivos = listar(dist).filter((archivo) => archivo !== SOLO_CLOUDFLARE);
  for (const necesario of ['.htaccess', 'index.html', '404.html', 'robots.txt']) {
    if (!archivos.includes(necesario)) throw new Error(`Falta ${necesario} en dist/.`);
  }
  for (const archivo of archivos) {
    const permitido =
      archivo === '.htaccess' ||
      DOCUMENTO_LEGAL.test(archivo) ||
      (!archivo.split('/').some((parte) => parte.startsWith('.')) &&
        // Windows junta API/ con api/, y en el hosting solicitud.php quedaría en la otra.
        !/^api\//i.test(archivo) &&
        EXTENSIONES_PUBLICAS.has(path.posix.extname(archivo).toLowerCase()));
    if (!permitido) {
      throw new Error(
        `dist/${archivo} no está en la lista de lo que se publica (scripts/paquete.mjs).`,
      );
    }
    copiar(path.join(dist, archivo), path.join(publico, archivo));
  }
  const api = path.join(raiz, 'servidor', 'publico');
  for (const archivo of listar(api)) {
    if (!API.includes(archivo)) {
      throw new Error(
        `servidor/publico/${archivo} no está en la lista de lo que se publica (scripts/paquete.mjs).`,
      );
    }
  }
  for (const archivo of API) {
    copiar(path.join(api, archivo), path.join(publico, 'api', archivo));
  }
}

function copiarPrivado() {
  // Que los de PRIVADOS sean archivos normales ya lo miró comprobarServidor.
  for (const entrada of readdirSync(privado)) {
    if (!PRIVADOS.includes(entrada) && !PRIVADOS_FUERA.has(entrada)) {
      throw new Error(
        `servidor/privado/${entrada} no está en la lista de lo que se sube (scripts/paquete.mjs).`,
      );
    }
  }
  for (const archivo of PRIVADOS) {
    copiar(path.join(privado, archivo), path.join(servidor, archivo));
  }
  for (const [origen, carpeta, nombre, descripcion] of [
    [path.join(privado, 'src'), 'src', CLASE, 'una clase, como PuntoEntrada.php'],
    [migraciones, 'migraciones', MIGRACION, 'una migración, como 001_tablas.sql'],
  ]) {
    for (const archivo of listar(origen)) {
      if (!nombre.test(archivo)) {
        throw new Error(`${carpeta}/${archivo} no se llama como ${descripcion}: no se sube.`);
      }
      copiar(path.join(origen, archivo), path.join(servidor, carpeta, archivo));
    }
  }
}

// La página publica los documentos y el servidor compara contra
// vigentes.json: si no son los mismos, rechazaría todos los envíos.
function comprobarHuellas() {
  const { documentos } = JSON.parse(readFileSync(path.join(servidor, 'vigentes.json'), 'utf8'));
  for (const [documento, { version, huella }] of Object.entries(documentos)) {
    // El aviso de privacidad va dentro de la página y no tiene su propio .md.
    if (documento === 'aviso-privacidad') continue;
    if (!existe(publico, `legal/${documento}/index.html`)) {
      throw new Error(`Falta la página de ${documento} en dist/.`);
    }
    const ruta = path.join(publico, 'legal', documento, `v${version}.md`);
    if (!existsSync(ruta)) throw new Error(`Falta ${documento} v${version} en dist/.`);
    if (createHash('sha256').update(readFileSync(ruta)).digest('hex') !== huella) {
      throw new Error(`La huella de ${documento} v${version} no coincide con vigentes.json.`);
    }
  }
}

function marcaDeTiempo() {
  // sv-SE da AAAA-MM-DD HH:MM.
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
    dateStyle: 'short',
    timeStyle: 'short',
  })
    .format(new Date())
    .replace(' ', '-')
    .replace(':', '');
}

// Las librerías se instalan y el .tar.gz se arma dentro de Docker: este
// equipo puede no tener PHP, y así los permisos no dependen de Windows. El
// .tar.gz lleva también las carpetas, con sus permisos: si no, los pondría el
// umask de la cuenta, y con 775 o 700 algunos hostings responden 500 o 403.
// public_html no va: sus permisos los pone el hosting.
async function instalarYComprimir() {
  const nombre = `pharos-${marcaDeTiempo()}.tar.gz`;
  const orden = [
    'set -eo pipefail',
    'cd /paquete/pharos-servidor',
    // Se detiene si una clase no está en el archivo con su nombre: en Windows no se nota.
    'composer install --no-dev --no-interaction --no-progress --no-scripts --no-plugins --optimize-autoloader --strict-psr-autoloader',
    'rm composer.json composer.lock',
    'cd /paquete',
    // Con cinco cifras quita también el setgid, que una carpeta compartida en
    // Linux les pasa a las que se crean dentro.
    'find public_html pharos-servidor -type d -exec chmod 00755 {} +',
    'find public_html pharos-servidor -type f -exec chmod 644 {} +',
    'chmod 00700 pharos-servidor',
    'find public_html pharos-servidor ! -path public_html -print0 | LC_ALL=C sort -z > /tmp/lista',
    'tar --null --no-recursion -T /tmp/lista --owner=0 --group=0 --numeric-owner -czf /tmp/paquete.tar.gz',
  ].join('\n');
  await correr('docker', ['build', '--quiet', '--tag', IMAGEN, path.join(raiz, 'servidor', 'docker')]);
  const contenedor = `${IMAGEN}-${process.pid}`;
  let creado = false;
  try {
    await correr('docker', [
      'create',
      '--name',
      contenedor,
      '--env',
      'COMPOSER_ALLOW_SUPERUSER=1',
      IMAGEN,
      'bash',
      '-c',
      orden,
    ]);
    creado = true;
    await correr('docker', ['cp', destino, `${contenedor}:/paquete`]);
    for (const archivo of ['composer.json', 'composer.lock']) {
      await correr('docker', [
        'cp',
        path.join(privado, archivo),
        `${contenedor}:/paquete/pharos-servidor/${archivo}`,
      ]);
    }
    await correr('docker', ['start', '--attach', contenedor]);
    await correr('docker', ['cp', `${contenedor}:/paquete/pharos-servidor/vendor`, servidor]);
    await correr('docker', ['cp', `${contenedor}:/tmp/paquete.tar.gz`, path.join(destino, nombre)]);
  } finally {
    // Aparte, para que otro Ctrl+C no lo corte. Y sin bloquear, para enterarse de esa señal.
    const borrado = await new Promise((resolver) => {
      spawn('docker', ['rm', '--force', '--volumes', contenedor], {
        stdio: 'ignore',
        detached: true,
        windowsHide: true,
      })
        .on('error', () => resolver(false))
        .on('close', (codigo) => resolver(codigo === 0));
    });
    // Con una señal, `docker create` alcanza a terminar sin que se marque.
    if ((creado || senal) && !borrado) {
      process.stderr.write(
        `Aviso: quedó un contenedor sin borrar. Bórralo con: docker rm --force ${contenedor}\n`,
      );
    }
  }
  if (senal) throw new Error(`Lo interrumpió ${senal}.`);
  return nombre;
}

async function empaquetar() {
  if (process.argv.length > 2) throw new Error('Este comando no recibe opciones.');
  const sitio = process.env.SITIO_URL ?? '';
  if (!/^https:\/\//i.test(sitio)) {
    throw new Error('Define SITIO_URL con el dominio final y https, por ejemplo https://cliente.com.');
  }
  await correr(
    process.execPath,
    [path.join(raiz, 'scripts', 'build-final.mjs')],
    'build:final no pasó.',
  );
  comprobarServidor();
  copiarPublico();
  copiarPrivado();
  comprobarHuellas();
  return instalarYComprimir();
}

// Con la terminal cerrada, escribir falla: sin esto, Node termina antes de limpiar.
for (const salida of [process.stdout, process.stderr]) salida.on('error', () => {});
// Sin esto, Ctrl+C o cerrar la terminal terminan el proceso antes de borrar el contenedor.
for (const nombre of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(nombre, () => {
    senal = nombre;
    // `docker create` no se corta: Docker podría crear el contenedor después de
    // que se intentó borrar.
    if (actual?.spawnargs[1] !== 'create') actual?.kill('SIGKILL');
  });
}

// Un paquete viejo no debe quedar como si fuera el de esta corrida.
rmSync(destino, { recursive: true, force: true });
try {
  const nombre = await empaquetar();
  console.log(`Paquete listo: paquete/${nombre}. Sigue docs/publicar.md.`);
} catch (error) {
  rmSync(destino, { recursive: true, force: true });
  process.stderr.write(`No se armó el paquete. ${error.message}\n`);
  process.exitCode = 1;
}
