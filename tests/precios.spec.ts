import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gruposPlanes, extras } from '../src/lib/planes.ts';

// La página, los términos y PRODUCT.md dicen los mismos precios: un cliente
// puede exigir cualquiera de los que publicamos.

interface Precio {
  monto: number;
  desde: boolean;
  mensual: boolean;
}

const leer = (documento: string) => readFileSync(path.join(process.cwd(), documento), 'utf8');
const TERMINOS = 'src/content/legal/terminos/v1.md';

/** Precios de cada fila de la tabla de planes, por el nombre con que empieza. */
function preciosPorFila(texto: string): Record<string, Precio[]> {
  const inicio = texto.indexOf('| Plan | Qué incluye | Precio |');
  const filas: Record<string, Precio[]> = {};
  for (const fila of texto.slice(inicio).split(/\r?\n/).slice(2)) {
    if (!fila.startsWith('|')) break;
    const celdas = fila.split('|').map((celda) => celda.trim());
    filas[celdas[1].replace(' (próximamente)', '')] = [
      ...celdas[3].matchAll(/(desde )?\$([\d.]+)( al mes|\/mes)?/g),
    ].map(([, desde, monto, mes]) => ({
      monto: Number(monto.replaceAll('.', '')),
      desde: desde !== undefined,
      mensual: mes !== undefined,
    }));
  }
  return filas;
}

function preciosDelCatalogo(): Record<string, Precio[]> {
  const planes: Record<string, Precio[]> = {};
  for (const plan of gruposPlanes.flatMap((grupo) => grupo.planes)) {
    planes[plan.nombre] = plan.precios.flatMap(({ desde, unico, mensual }) => [
      ...(unico === undefined ? [] : [{ monto: unico, desde, mensual: false }]),
      ...(mensual === undefined ? [] : [{ monto: mensual, desde, mensual: true }]),
    ]);
  }
  planes.Extras = extras.map(({ unico }) => ({ monto: unico, desde: false, mensual: false }));
  return planes;
}

/** Los términos ponen el chatbot de Hermes en su propia fila. */
function preciosDeLosTerminos(): Record<string, Precio[]> {
  const { Hermes, ...demas } = preciosDelCatalogo();
  return { ...demas, Hermes: Hermes.slice(0, 1), 'Hermes con chatbot': Hermes.slice(1) };
}

test('PR1. PRODUCT.md tiene los mismos planes y precios que la página', () => {
  expect(preciosPorFila(leer('PRODUCT.md'))).toEqual(preciosDelCatalogo());
});

test('PR2. Los términos tienen los mismos planes y precios que la página', () => {
  expect(preciosPorFila(leer(TERMINOS))).toEqual(preciosDeLosTerminos());
});

for (const [cambio, antes, despues] of [
  ['otro monto', '$20.000 al mes', '$15.000 al mes'],
  ['sin «al mes»', '$20.000 al mes', '$20.000'],
  ['sin «desde»', 'desde $60.000', '$60.000'],
  ['con un «desde» de más', '| $400.000 |', '| desde $400.000 |'],
  ['sin una fila', '| Argos |', '| Otro |'],
]) {
  test(`PR3. Los términos ${cambio} ya no coinciden con la página`, () => {
    const texto = leer(TERMINOS);
    expect(texto.split(antes)).toHaveLength(2);
    expect(preciosPorFila(texto.replace(antes, despues))).not.toEqual(preciosDeLosTerminos());
  });
}

test('PR4. Solo el plan que falta por construir está marcado como próximo', () => {
  const proximos = gruposPlanes
    .flatMap((grupo) => grupo.planes)
    .filter((plan) => plan.proximamente)
    .map((plan) => plan.id);
  expect(proximos).toEqual(['kairos']);
});
