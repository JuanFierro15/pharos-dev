// Trae de Nostos las escenas que se prueban en la página:
//   npm run escenas -- <carpeta de nostos>
//
// Deja el código compilado en src/lib/nostos/escenas.js y las fotos en
// public/escenas/<escena>/. Nada de eso se edita aquí: si la escena cambia en
// Nostos, se vuelve a correr. No hace falta para compilar el sitio.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ESCENAS = ['moto', 'carro'];
/** Las capas que se lavan, las fotos de cada sello de una tarjeta de cuatro y el remate. */
const ARCHIVOS = [
  ...['sucio', 'limpio', 'espuma', 'mapa', 'normal'],
  ...['1-4', '1-2', '3-4', 'premio'],
].map((nombre) => `${nombre}.webp`);
ARCHIVOS.push('premio.mp4');

const [carpeta] = process.argv.slice(2);
if (!carpeta) throw new Error('Falta la carpeta de Nostos: npm run escenas -- <carpeta>');
const nostos = path.resolve(carpeta);
const commit = execFileSync('git', ['-C', nostos, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
// El encabezado nombra ese commit: con cambios sin confirmar, sería otro código.
const cambios = execFileSync(
  'git',
  ['-C', nostos, 'status', '--porcelain', '--', 'src/pagina/escenas', 'public/escenas'],
  { encoding: 'utf8' },
).trimEnd();
if (cambios) throw new Error(`En Nostos hay cambios sin confirmar:\n${cambios}`);
const deEscena = (escena) => path.join(nostos, 'src', 'pagina', 'escenas', `${escena}.ts`);
const pedidos = ESCENAS.flatMap((escena) => [
  deEscena(escena),
  ...ARCHIVOS.map((archivo) => path.join(nostos, 'public', 'escenas', escena, archivo)),
]);
// Se revisa todo antes de escribir: a medias quedaría código nuevo con fotos viejas.
const faltan = pedidos.filter((archivo) => !existsSync(archivo));
if (faltan.length) throw new Error(`En Nostos faltan:\n${faltan.join('\n')}`);

const temporal = mkdtempSync(path.join(tmpdir(), 'escenas-'));
try {
  const entrada = path.join(temporal, 'entrada.ts');
  writeFileSync(
    entrada,
    ESCENAS.map((e) => `export { abrir as ${e} } from ${JSON.stringify(deEscena(e).replaceAll('\\', '/'))};`).join('\n'),
  );
  await build({
    configFile: false,
    logLevel: 'error',
    build: {
      outDir: path.join(temporal, 'salida'),
      target: 'es2022',
      lib: { entry: entrada, formats: ['es'], fileName: () => 'escenas.js' },
    },
  });
  const codigo = readFileSync(path.join(temporal, 'salida', 'escenas.js'), 'utf8');
  const destino = path.join(raiz, 'src', 'lib', 'nostos');
  mkdirSync(destino, { recursive: true });
  writeFileSync(path.join(destino, 'escenas.js'), `// Generado con «npm run escenas» desde Nostos ${commit}. No se edita.\n${codigo.trimEnd()}\n`);
  for (const escena of ESCENAS) {
    const fotos = path.join(raiz, 'public', 'escenas', escena);
    mkdirSync(fotos, { recursive: true });
    for (const archivo of ARCHIVOS) {
      copyFileSync(path.join(nostos, 'public', 'escenas', escena, archivo), path.join(fotos, archivo));
    }
  }
} finally {
  rmSync(temporal, { recursive: true, force: true });
}
