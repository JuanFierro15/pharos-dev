#!/usr/bin/env node
// Arma en paquete/ lo que se sube al hosting, con su misma estructura, y un
// .tar.gz para extraerlo en cPanel. La guía está en docs/publicar.md.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'paquete');
const dist = path.join(raiz, 'dist');
const privado = path.join(raiz, 'servidor', 'privado');
const publico = path.join(destino, 'public_html');
const servidor = path.join(destino, 'pharos-servidor');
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

function copiar(origen, final) {
  mkdirSync(path.dirname(final), { recursive: true });
  copyFileSync(origen, final);
}

function correr(comando, argumentos) {
  const resultado = spawnSync(comando, argumentos, { cwd: raiz, stdio: 'inherit' });
  if (resultado.error) throw new Error(`No se pudo correr ${comando}: ${resultado.error.message}`);
  if (resultado.status !== 0) {
    throw new Error(`Falló: ${comando} ${argumentos.slice(0, 2).join(' ')}`);
  }
}

function copiarPublico() {
  const archivos = listar(dist).filter((archivo) => archivo !== SOLO_CLOUDFLARE);
  for (const necesario of ['.htaccess', 'index.html', '404.html']) {
    if (!archivos.includes(necesario)) throw new Error(`Falta ${necesario} en dist/.`);
  }
  for (const archivo of archivos) {
    const permitido =
      archivo === '.htaccess' ||
      DOCUMENTO_LEGAL.test(archivo) ||
      (!archivo.split('/').some((parte) => parte.startsWith('.')) &&
        !archivo.startsWith('api/') &&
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
  for (const [origen, carpeta, extension] of [
    [path.join(privado, 'src'), 'src', '.php'],
    [path.join(raiz, 'servidor', 'migraciones'), 'migraciones', '.sql'],
  ]) {
    for (const archivo of listar(origen)) {
      const oculto = archivo.split('/').some((parte) => parte.startsWith('.'));
      if (oculto || path.extname(archivo) !== extension) {
        throw new Error(`${carpeta}/${archivo} no es un archivo ${extension} de los que se suben.`);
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
// .tar.gz lleva solo archivos: al extraerlo no cambia los permisos de las
// carpetas que ya existen, como public_html.
function instalarYComprimir() {
  const nombre = `pharos-${marcaDeTiempo()}.tar.gz`;
  const orden = [
    'set -e',
    'cd /paquete/pharos-servidor',
    'composer install --no-dev --no-interaction --no-progress --no-scripts --no-plugins',
    'rm composer.json composer.lock',
    'cd /paquete',
    'find public_html pharos-servidor -type f -print0 | LC_ALL=C sort -z > /tmp/lista',
    'tar --null -T /tmp/lista --mode=u=rw,go=r --owner=0 --group=0 --numeric-owner -czf /tmp/paquete.tar.gz',
  ].join('\n');
  correr('docker', ['build', '--quiet', '--tag', IMAGEN, path.join(raiz, 'servidor', 'docker')]);
  const contenedor = `pharos-empaquetar-${process.pid}`;
  try {
    correr('docker', [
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
    correr('docker', ['cp', destino, `${contenedor}:/paquete`]);
    for (const archivo of ['composer.json', 'composer.lock']) {
      correr('docker', [
        'cp',
        path.join(privado, archivo),
        `${contenedor}:/paquete/pharos-servidor/${archivo}`,
      ]);
    }
    correr('docker', ['start', '--attach', contenedor]);
    correr('docker', ['cp', `${contenedor}:/paquete/pharos-servidor/vendor`, servidor]);
    correr('docker', ['cp', `${contenedor}:/tmp/paquete.tar.gz`, path.join(destino, nombre)]);
  } finally {
    spawnSync('docker', ['rm', '--force', '--volumes', contenedor], { stdio: 'ignore' });
  }
  return nombre;
}

function empaquetar() {
  if (process.argv.length > 2) throw new Error('Este comando no recibe opciones.');
  const sitio = process.env.SITIO_URL ?? '';
  if (!/^https:\/\//i.test(sitio)) {
    throw new Error('Define SITIO_URL con el dominio final y https, por ejemplo https://cliente.com.');
  }
  const final = spawnSync(process.execPath, [path.join(raiz, 'scripts', 'build-final.mjs')], {
    cwd: raiz,
    stdio: 'inherit',
  });
  if (final.status !== 0) throw new Error('build:final no pasó.');
  copiarPublico();
  copiarPrivado();
  comprobarHuellas();
  return instalarYComprimir();
}

// Un paquete viejo no debe quedar como si fuera el de esta corrida.
rmSync(destino, { recursive: true, force: true });
try {
  const nombre = empaquetar();
  console.log(`Paquete listo: paquete/${nombre}. Sigue docs/publicar.md.`);
} catch (error) {
  rmSync(destino, { recursive: true, force: true });
  process.stderr.write(`No se armó el paquete. ${error.message}\n`);
  process.exitCode = 1;
}
