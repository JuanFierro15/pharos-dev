import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { extras, formatearPrecio, gruposPlanes, type Plan } from '../src/lib/planes.ts';

// La página, los términos y PRODUCT.md dicen los mismos precios: un cliente
// puede exigir cualquiera de los que publicamos. Se compara la celda completa,
// así un monto, un «desde» o un «al mes» de más tampoco pasa.

/** Nombre y precio, tal como están escritos en la tabla de planes. */
type Fila = string[];
/** Con los precios de un plan del catálogo, sus filas en un documento. */
type Escribir = (nombre: string, precios: string[]) => Fila[];

const leer = (documento: string) => readFileSync(path.join(process.cwd(), documento), 'utf8');

function filasDe(texto: string): Fila[] {
  const lineas = texto.split(/\r?\n/);
  const inicio = lineas.indexOf('| Plan | Qué incluye | Precio |');
  const fin = lineas.findIndex((linea, i) => i > inicio && !linea.startsWith('|'));
  return lineas.slice(inicio + 2, fin).map((linea) => {
    const [nombre, , ...precio] = linea.split('|').slice(1, -1).map((celda) => celda.trim());
    return [nombre, ...precio];
  });
}

const soloPrecio: Escribir = (nombre, [precio]) => [[nombre, precio]];

const DOCUMENTOS: Record<string, Record<Plan['id'], Escribir>> = {
  'src/content/legal/terminos/v1.md': {
    faro: soloPrecio,
    agora: (nombre, [precio]) => [
      [nombre, `${precio}, más el plan de la plataforma de la tienda, que pagas tú directamente`],
    ],
    nostos: (nombre, [mes, anual]) => [
      [nombre, `${mes} por local, o ${anual}; con Kairós, $15.000 al mes`],
    ],
    kairos: (nombre, [base, adicional]) => [
      [nombre, `${base} con hasta 2 barberos o estilistas, y ${adicional} por cada uno adicional`],
    ],
    hermes: (nombre, [whatsapp, chatbot]) => [
      [nombre, whatsapp],
      [`${nombre} con chatbot`, `${chatbot}; el montaje se cotiza según tu negocio`],
    ],
    dedalo: soloPrecio,
    atenea: soloPrecio,
    argos: soloPrecio,
  },
  'PRODUCT.md': {
    faro: soloPrecio,
    agora: (nombre, [precio]) => [
      [nombre, `${precio}, más el plan de la plataforma, que paga el cliente`],
    ],
    nostos: (nombre, [mes, anual]) => [
      [nombre, `${mes} por local; ${anual}; con Kairós, $15.000/mes`],
    ],
    kairos: (nombre, [base, adicional]) => [
      [nombre, `${base} con hasta 2 barberos o estilistas; ${adicional} por cada uno adicional`],
    ],
    hermes: (nombre, [whatsapp, chatbot]) => [
      [nombre, `${whatsapp}; chatbot ${chatbot}, con el montaje cotizado según el negocio`],
    ],
    dedalo: soloPrecio,
    atenea: soloPrecio,
    argos: soloPrecio,
  },
};

/** Las filas que debe tener el documento, en el orden de la página. */
function filasEsperadas(documento: string): Fila[] {
  // Los términos escriben el mes completo; PRODUCT.md, como la página.
  const escribir = (precio: string) =>
    documento === 'PRODUCT.md' ? precio : precio.replace('/mes', ' al mes').replace('/año', ' al año');
  return [
    ...gruposPlanes
      .flatMap((grupo) => grupo.planes)
      .flatMap((plan) =>
        DOCUMENTOS[documento][plan.id](
          // Un plan que todavía no se vende lo dice también en la tabla.
          plan.proximamente ? `${plan.nombre} (próximamente)` : plan.nombre,
          plan.precios.map((precio) => escribir(formatearPrecio(precio))),
        ),
      ),
    ['Extras', extras.map(({ unico }) => formatearPrecio({ desde: false, unico })).join('; ')],
  ];
}

for (const documento of Object.keys(DOCUMENTOS)) {
  test(`PR1. ${documento} tiene los mismos planes y precios que la página`, () => {
    expect(filasDe(leer(documento))).toEqual(filasEsperadas(documento));
  });
}

test('PR2. Las filas de los términos se leen completas, con su nombre y su precio', () => {
  const filas = filasDe(leer('src/content/legal/terminos/v1.md'));
  expect(filas).toHaveLength(10);
  expect(filas[3]).toEqual([
    'Kairós (próximamente)',
    '$50.000 al mes con hasta 2 barberos o estilistas, y $20.000 al mes por cada uno adicional',
  ]);
  expect(filas[5]).toEqual([
    'Hermes con chatbot',
    'desde $60.000 al mes; el montaje se cotiza según tu negocio',
  ]);
  expect(filas[9]).toEqual(['Extras', '$150.000; $50.000']);
});

for (const [cambio, antes, despues] of [
  ['con otro monto', '$20.000 al mes', '$15.000 al mes'],
  ['con los puntos mal puestos', '$50.000 al mes', '$500.00 al mes'],
  ['sin «al mes»', '$20.000 al mes', '$20.000'],
  ['con «mensuales» de más', '| $400.000 |', '| $400.000 mensuales |'],
  ['sin «desde»', 'desde $60.000', '$60.000'],
  ['con un «desde» de más', '| $400.000 |', '| desde $400.000 |'],
  ['con un «Desde» en mayúscula', '| $400.000 |', '| Desde $400.000 |'],
  ['con otra cifra de montaje', 'el montaje se cotiza según tu negocio |', 'montaje desde $ 490.000 |'],
  ['con una cifra sin signo', 'el montaje se cotiza según tu negocio |', 'montaje de 490.000 pesos |'],
  ['sin una fila', '| Argos |', '| Otro |'],
  ['con una fila repetida', '| Hermes | WhatsApp', '| Hermes | Chatbot | desde $490.000 |\n| Hermes | WhatsApp'],
  ['con otro precio del año', '$299.000 al año;', '$290.000 al año;'],
  ['sin el «(próximamente)» de Kairós', '| Kairós (próximamente) |', '| Kairós |'],
]) {
  test(`PR3. Los términos ${cambio} ya no coinciden con la página`, () => {
    const documento = 'src/content/legal/terminos/v1.md';
    const texto = leer(documento);
    expect(texto.split(antes)).toHaveLength(2);
    const filas = filasDe(texto.replace(antes, () => despues));
    expect(filas.length).toBeGreaterThanOrEqual(10);
    expect(filas).not.toEqual(filasEsperadas(documento));
  });
}

test('PR4. El precio con Kairós es el mismo en la página y en los documentos', () => {
  const frase = /Kairós,(?: son)? \$15\.000(?: al |\/)mes/;
  const nostos = gruposPlanes.flatMap((grupo) => grupo.planes).find((plan) => plan.id === 'nostos');
  expect(nostos?.nota).toMatch(frase);
  for (const documento of Object.keys(DOCUMENTOS)) expect(leer(documento)).toMatch(frase);
});

test('PR5. Nada promete recordatorios, y solo Kairós se anuncia sin venderse', () => {
  const textos = [
    JSON.stringify(gruposPlanes),
    leer('src/content/legal/terminos/v1.md'),
    leer('src/lib/formulario.json'),
  ].join('\n');
  expect(textos).not.toMatch(/recordatorio/i);
  const sinVender = gruposPlanes.flatMap((grupo) => grupo.planes).filter((plan) => plan.proximamente);
  expect(sinVender.map((plan) => plan.id)).toEqual(['kairos']);
  const terminos = leer('src/content/legal/terminos/v1.md').replace(/\s+/g, ' ');
  expect(terminos).toContain(
    '**Kairós** todavía no está disponible: no se puede contratar y no te cobramos nada por él.',
  );
});
