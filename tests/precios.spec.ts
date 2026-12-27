import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gruposPlanes, extras } from '../src/lib/planes.ts';

// La página, los términos y PRODUCT.md dicen los mismos precios: un cliente
// puede exigir cualquiera de los que publicamos.

const DOCUMENTOS = ['src/content/legal/terminos/v1.md', 'PRODUCT.md'];

/** Montos de cada fila de la tabla de planes, por el nombre con que empieza. */
function montosPorPlan(texto: string): Record<string, number[]> {
  const inicio = texto.indexOf('| Plan | Qué incluye | Precio |');
  const montos: Record<string, number[]> = {};
  for (const fila of texto.slice(inicio).split(/\r?\n/).slice(2)) {
    if (!fila.startsWith('|')) break;
    const celdas = fila.split('|').map((celda) => celda.trim());
    const plan = celdas[1].split(/ con chatbot| \(/)[0];
    const encontrados = [...celdas[3].matchAll(/\$([\d.]+)/g)].map(([, monto]) =>
      Number(monto.replaceAll('.', '')),
    );
    montos[plan] = [...(montos[plan] ?? []), ...encontrados];
  }
  return montos;
}

function montosDelCatalogo(): Record<string, number[]> {
  const montos: Record<string, number[]> = {};
  for (const plan of gruposPlanes.flatMap((grupo) => grupo.planes)) {
    montos[plan.nombre] = plan.precios.flatMap(({ unico, mensual }) =>
      [unico, mensual].filter((monto) => monto !== undefined),
    );
  }
  montos.Extras = extras.map(({ unico }) => unico);
  return montos;
}

for (const documento of DOCUMENTOS) {
  test(`PR1. ${documento} tiene los mismos planes y precios que la página`, () => {
    const texto = readFileSync(path.join(process.cwd(), documento), 'utf8');
    expect(montosPorPlan(texto)).toEqual(montosDelCatalogo());
  });
}

test('PR2. Una fila con otro precio, una fila de menos y un plan de más se detectan', () => {
  const texto = readFileSync(path.join(process.cwd(), DOCUMENTOS[0]), 'utf8');
  const esperado = montosDelCatalogo();
  expect(montosPorPlan(texto.replace('$20.000 al mes', '$15.000 al mes'))['Kairós']).toEqual([
    50000, 15000,
  ]);
  expect(montosPorPlan(texto.replace(/\| Argos .*\r?\n/, ''))).not.toHaveProperty('Argos');
  expect(
    Object.keys(montosPorPlan(texto.replace('| Argos ', '| Otro | x | $1 |\n| Argos '))),
  ).toHaveLength(Object.keys(esperado).length + 1);
});

test('PR3. Solo el plan que falta por construir está marcado como próximo', () => {
  const proximos = gruposPlanes
    .flatMap((grupo) => grupo.planes)
    .filter((plan) => plan.proximamente)
    .map((plan) => plan.id);
  expect(proximos).toEqual(['kairos']);
});
