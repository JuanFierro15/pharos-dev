import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { borrarSitioTemporal, crearSitioTemporal } from '../ayudas/sitio-temporal.ts';

// Qué deja `npm run test:paquete` si el paquete falla o si lo interrumpen, sin
// Docker: en una copia del repositorio con un paquete.mjs que solo anota lo que
// recibió, y con docker y Playwright cambiados por procesos que terminan
// enseguida.
const RAIZ = process.cwd();
const BASE = path.join(RAIZ, 'test-results', `probar-paquete-${process.pid}`);
const REPO = path.join(BASE, 'repo');
const COPIA = path.join(REPO, 'test-results', 'paquete-sitio');
const LOG = path.join(BASE, 'eventos.jsonl');
const SIMULADOR = path.join(BASE, 'simulador.mjs');

const CODIGO_SIMULADOR = `
import childProcess from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { syncBuiltinESMExports } from 'node:module';

const { spawn, spawnSync } = childProcess;
const { SIM_LOG, SIM_FALLA, SIM_SENAL, SIM_SENAL_EN, SIM_SENAL_AL_MORIR, SIM_KILL } = process.env;

function nombreDe(comando, argumentos) {
  if (comando === 'docker') return argumentos[0] === 'compose' ? argumentos[5] : argumentos[0];
  if (argumentos.some((a) => a.endsWith('cli.js'))) return 'playwright';
  return 'paquete';
}

function anotar(nombre, argumentos, env) {
  const base = env && { imagen: env.BASE_DATOS_IMAGEN, registro: env.BASE_DATOS_REGISTRO };
  appendFileSync(SIM_LOG, JSON.stringify({ nombre, argumentos, base }) + '\\n');
}

// Como paquete.mjs mientras compila: el que hace el trabajo es un hijo suyo. En
// Windows va suelto: si no, Node lo cerraría junto con su padre.
const COLGADO = \`
  const hijo = require('node:child_process').spawn(
    process.execPath, ['-e', 'setInterval(() => {}, 1000)'],
    { stdio: 'ignore', detached: process.platform === 'win32' });
  const evento = { nombre: 'nieto', argumentos: [String(hijo.pid)] };
  require('node:fs').appendFileSync(process.env.SIM_LOG, JSON.stringify(evento) + '\\\\n');
  setInterval(() => {}, 1000);
\`;

// Un hijo cuyo grupo ya no existe: el pid pasa del máximo de Linux. Se cierra
// como fuera de Windows, y con SIM_KILL=EPERM el sistema no deja.
function hijoSinGrupo() {
  const hijo = Object.assign(new EventEmitter(), { pid: 2 ** 30 });
  const { kill } = process;
  process.kill = (pid, senal) => {
    anotar('kill', [String(pid), senal]);
    if (SIM_KILL === 'EPERM') throw Object.assign(new Error('kill EPERM'), { code: 'EPERM' });
    return kill.call(process, pid, senal);
  };
  Object.defineProperty(process, 'platform', { value: 'linux' });
  setImmediate(() => process.emit(SIM_SENAL));
  return hijo;
}

childProcess.spawn = (comando, argumentos, opciones) => {
  const nombre = nombreDe(comando, argumentos);
  if (nombre !== 'paquete') anotar(nombre, argumentos, nombre === 'up' ? opciones.env : undefined);
  if (nombre === SIM_SENAL_EN && SIM_KILL) return hijoSinGrupo();
  if (nombre === SIM_SENAL_EN) {
    const hijo = spawn(process.execPath, ['-e', COLGADO], opciones);
    anotar('colgado', [String(hijo.pid)]);
    const espera = setInterval(() => {
      if (!readFileSync(SIM_LOG, 'utf8').includes('"nieto"')) return;
      clearInterval(espera);
      process.emit(SIM_SENAL);
    }, 50);
    return hijo;
  }
  if (nombre === 'paquete') {
    const hijo = spawn(comando, argumentos, opciones);
    // El script ya sabe que murió, pero todavía no ha hecho nada.
    if (SIM_SENAL_AL_MORIR) {
      hijo.on('exit', () => process.nextTick(() => process.emit(SIM_SENAL_AL_MORIR)));
    }
    return hijo;
  }
  return spawn(process.execPath, ['-e', nombre === SIM_FALLA ? 'process.exit(7)' : ''], opciones);
};
childProcess.spawnSync = (comando, argumentos, opciones) => {
  // Lo demás es taskkill, que cierra procesos de verdad.
  if (comando !== 'docker') return spawnSync(comando, argumentos, opciones);
  anotar(nombreDe(comando, argumentos), argumentos);
  return { status: 0 };
};
syncBuiltinESMExports();
`;

const PAQUETE_SIMULADO = `
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
appendFileSync(process.env.SIM_LOG, JSON.stringify({
  nombre: 'paquete',
  argumentos: [String(process.pid)],
}) + '\\n');
if (process.env.SIM_FALLA === 'paquete') process.exit(7);
if (process.env.SIM_FALLA === 'paquete-muere') process.kill(process.pid, 'SIGKILL');
mkdirSync('paquete');
writeFileSync('paquete/pharos-2026-01-01-0000.tar.gz', '');
`;

interface Evento {
  nombre: string;
  argumentos: string[];
  /** Solo en `up`: con qué arranca la base. */
  base?: { imagen: string; registro: string };
}

test.beforeAll(() => {
  crearSitioTemporal(REPO, { borrador: true, vigencia: '2030-01-01' });
  cpSync(path.join(RAIZ, 'tests', 'ayudas'), path.join(REPO, 'tests', 'ayudas'), {
    recursive: true,
  });
  writeFileSync(path.join(REPO, 'scripts', 'paquete.mjs'), PAQUETE_SIMULADO);
  writeFileSync(SIMULADOR, CODIGO_SIMULADOR);
  mkdirSync(path.join(BASE, 'sin-programas'));
});
test.beforeEach(() => rmSync(LOG, { force: true }));
test.afterAll(() => {
  borrarSitioTemporal(COPIA);
  borrarSitioTemporal(REPO);
  rmSync(BASE, { recursive: true, force: true });
});

function correr(variables: Record<string, string> = {}, motores = ['mysql']): {
  estado: number | null;
  salida: string;
  eventos: Evento[];
} {
  const env: Record<string, string | undefined> = { ...process.env };
  for (const clave of Object.keys(env)) {
    if (/^PATH$/i.test(clave)) delete env[clave];
  }
  // Ni con el simulador roto se llega al Docker real. De Windows solo hace
  // falta taskkill.
  const PATH =
    process.platform === 'win32'
      ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')
      : path.join(BASE, 'sin-programas');
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [
      '--import',
      pathToFileURL(SIMULADOR).href,
      path.join('scripts', 'probar-paquete.mjs'),
      ...motores,
    ],
    {
      cwd: REPO,
      env: { ...env, PATH, SIM_LOG: LOG, ...variables },
      encoding: 'utf8',
      timeout: 60_000,
    },
  );
  const eventos = existsSync(LOG)
    ? readFileSync(LOG, 'utf8')
        .trim()
        .split('\n')
        .map((linea) => JSON.parse(linea) as Evento)
    : [];
  return { estado: status, salida: `${stdout}\n${stderr}`, eventos };
}

function estaVivo(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false;
    throw error;
  }
}

const nombres = (eventos: Evento[]): string[] => eventos.map((evento) => evento.nombre);
const MOTOR = ['down', 'up', 'cp', 'cp', 'exec', 'playwright', 'down'];
const borrarContenedor = (pid: string): string[] => [
  'rm',
  '--force',
  '--volumes',
  `pharos-empaquetar-${pid}`,
];

test('PP1. Si el paquete se armó, no intenta borrar su contenedor, aunque después falle el ensayo', () => {
  const bien = correr();
  expect(bien.estado, bien.salida).toBe(0);
  expect(nombres(bien.eventos)).toEqual(['paquete', ...MOTOR]);
  expect(existsSync(COPIA)).toBe(false);

  rmSync(LOG);
  const mal = correr({ SIM_FALLA: 'up' });
  expect(mal.estado, mal.salida).toBe(1);
  expect(nombres(mal.eventos)).toEqual(['paquete', 'down', 'up', 'down']);
  expect(existsSync(COPIA)).toBe(false);
});

for (const [caso, variables, estado, esperados] of [
  ['falla', { SIM_FALLA: 'paquete' }, 1, ['paquete', 'rm']],
  ['muere de golpe', { SIM_FALLA: 'paquete-muere' }, 1, ['paquete', 'rm']],
  // Ctrl+C les llega a los dos, y paquete.mjs puede morir primero.
  [
    'muere de golpe justo antes de llegar SIGINT',
    { SIM_FALLA: 'paquete-muere', SIM_SENAL_AL_MORIR: 'SIGINT' },
    130,
    ['paquete', 'rm', 'down'],
  ],
] as Array<[string, Record<string, string>, number, string[]]>) {
  test(`PP2. Si paquete.mjs ${caso}, borra solo su contenedor y la copia`, () => {
    const resultado = correr(variables);
    expect(resultado.estado, resultado.salida).toBe(estado);
    expect(nombres(resultado.eventos)).toEqual(esperados);
    expect(resultado.eventos[1].argumentos).toEqual(
      borrarContenedor(resultado.eventos[0].argumentos[0]),
    );
    expect(existsSync(COPIA)).toBe(false);
  });
}

for (const [senal, codigo, momento] of [
  ['SIGINT', 130, 'paquete'],
  ['SIGTERM', 143, 'paquete'],
  ['SIGHUP', 129, 'paquete'],
  ['SIGINT', 130, 'playwright'],
  ['SIGTERM', 143, 'playwright'],
] as Array<[string, number, string]>) {
  test(`PP3. Con ${senal} mientras corre ${momento}, cierra el proceso y sus hijos, baja todo y borra la copia`, async () => {
    const { estado, salida, eventos } = correr({ SIM_SENAL: senal, SIM_SENAL_EN: momento });
    expect(estado, salida).toBe(codigo);
    const desde = eventos.findIndex((evento) => evento.nombre === 'colgado');
    expect(desde).toBeGreaterThanOrEqual(0);
    const [pid] = eventos[desde].argumentos;
    const [nieto, ...limpieza] = eventos.slice(desde + 1);
    expect(nieto.nombre).toBe('nieto');
    // El contenedor de paquete.mjs solo queda si se cortó mientras corría.
    expect(nombres(limpieza)).toEqual(momento === 'paquete' ? ['rm', 'down'] : ['down']);
    if (momento === 'paquete') expect(limpieza[0].argumentos).toEqual(borrarContenedor(pid));
    expect(limpieza.at(-1)?.argumentos).toEqual([
      'compose',
      '-p',
      'pharos-paquete',
      '-f',
      path.join(REPO, 'servidor', 'docker', 'compose.paquete.yaml'),
      'down',
      '-v',
      '--remove-orphans',
    ]);
    for (const cerrado of [pid, nieto.argumentos[0]]) {
      await expect.poll(() => estaVivo(Number(cerrado)), { message: cerrado }).toBe(false);
    }
    expect(existsSync(COPIA)).toBe(false);
  });
}

test('PP4. Fuera de Windows, si el proceso que corría ya terminó, limpia igual; si el sistema no deja cerrarlo, lo dice y también limpia', () => {
  const interrumpido = { SIM_SENAL: 'SIGINT', SIM_SENAL_EN: 'paquete' };
  const cierre = { nombre: 'kill', argumentos: ['-1073741824', 'SIGKILL'] };

  const terminado = correr({ ...interrumpido, SIM_KILL: 'ESRCH' });
  expect(terminado.estado, terminado.salida).toBe(130);
  expect(terminado.eventos[0]).toEqual(cierre);
  expect(nombres(terminado.eventos)).toEqual(['kill', 'rm', 'down']);
  expect(existsSync(COPIA)).toBe(false);

  rmSync(LOG);
  const sinPermiso = correr({ ...interrumpido, SIM_KILL: 'EPERM' });
  expect(sinPermiso.estado, sinPermiso.salida).toBe(130);
  expect(sinPermiso.salida).toContain('No se pudo cerrar lo que estaba corriendo: kill EPERM');
  expect(sinPermiso.eventos[0]).toEqual(cierre);
  expect(nombres(sinPermiso.eventos)).toEqual(['kill', 'rm', 'down']);
  expect(existsSync(COPIA)).toBe(false);
});

for (const delEquipo of [undefined, '--log-bin', '--skip-log-bin']) {
  test(`PP5. Solo mysql arranca con el registro binario y deja migrar para la prueba, con ${delEquipo ?? 'nada'} en el equipo`, () => {
    const { estado, salida, eventos } = correr(
      delEquipo ? { BASE_DATOS_REGISTRO: delEquipo } : {},
      [],
    );
    expect(estado, salida).toBe(0);
    const de = (nombre: string) => eventos.filter((evento) => evento.nombre === nombre);
    expect(de('up').map(({ base }) => base)).toEqual([
      { imagen: 'mysql:8.0', registro: '--log-bin' },
      { imagen: 'mariadb:10.6', registro: '--skip-log-bin' },
    ]);
    const [mysql, mariadb] = de('exec').map(({ argumentos }) => argumentos.at(-1) ?? '');
    // Extrae y deja config.php como la otra: solo le falta migrar.
    expect(mysql).toMatch(/chmod 600 pharos-servidor\/config\.php$/);
    expect(mariadb).toBe(`${mysql}\nphp pharos-servidor/migrar.php`);
  });
}

test('PP5. El compose del paquete toma el registro binario del entorno, y sin él lo apaga', () => {
  expect(
    readFileSync(path.join(RAIZ, 'servidor', 'docker', 'compose.paquete.yaml'), 'utf8'),
  ).toMatch(/^ {4}command: \["\$\{BASE_DATOS_REGISTRO:---skip-log-bin\}"\]\r?$/m);
});
