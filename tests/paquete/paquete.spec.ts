import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  BORRADOR,
  borrarSitioTemporal,
  crearSitioTemporal,
  type EstadoLegal,
} from '../ayudas/sitio-temporal.ts';

// Los casos en que `npm run paquete` se detiene. El paquete completo lo prueba
// paquete.e2e.ts, que necesita Docker; estos fallan antes de llegar ahí.
const SITIO = path.resolve('test-results', 'paquete-rechazos');
const APROBADOS: EstadoLegal = { borrador: false, vigencia: '2025-01-01' };

test.describe.configure({ timeout: 120_000 });
test.afterEach(() => borrarSitioTemporal(SITIO));

/** Prepara el sitio con un paquete de una corrida anterior ya armado. */
function preparar(estado: EstadoLegal): void {
  crearSitioTemporal(SITIO, estado);
  mkdirSync(path.join(SITIO, 'paquete'));
  writeFileSync(path.join(SITIO, 'paquete', 'pharos-viejo.tar.gz'), 'viejo');
}

function empaquetar(
  variables: Record<string, string> = {},
  argumentos: string[] = [],
): { estado: number | null; salida: string } {
  const env: Record<string, string | undefined> = { ...process.env };
  for (const clave of Object.keys(env)) {
    if (/^(?:SITIO_|LEGAL_ORIGEN_|FORMULARIO_ORIGEN_)/i.test(clave)) delete env[clave];
  }
  const resultado = spawnSync(
    process.execPath,
    [path.join('scripts', 'paquete.mjs'), ...argumentos],
    {
      cwd: SITIO,
      env: { ...env, SITIO_URL: 'https://ejemplo.com', ...variables },
      encoding: 'utf8',
      timeout: 100_000,
    },
  );
  return { estado: resultado.status, salida: `${resultado.stdout}\n${resultado.stderr}` };
}

function esperarRechazo(
  resultado: { estado: number | null; salida: string },
  motivo: string | RegExp,
): void {
  expect(resultado.estado, resultado.salida).toBe(1);
  expect(resultado.salida).toMatch(motivo);
  expect(resultado.salida).toContain('No se armó el paquete.');
  expect(existsSync(path.join(SITIO, 'paquete')), 'no queda ni el paquete anterior').toBe(false);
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
