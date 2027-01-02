import { test, expect, type Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { agruparServicios } from '../../src/lib/grupos-formulario.ts';
import { extras, gruposPlanes } from '../../src/lib/planes.ts';

const RAIZ = process.cwd();
const FORMULARIO = path.join(RAIZ, 'src', 'lib', 'formulario.json');
const BASE_BUILD = path.join(RAIZ, 'test-results', 'opciones-formulario');

function rutaRelativa(rutaAbsoluta: string): string {
  return path.relative(RAIZ, rutaAbsoluta).split(path.sep).join('/');
}

function ejecutarBuild(
  variables: Record<string, string>,
  salida: string,
): { estado: number | null; salida: string } {
  const env: Record<string, string | undefined> = { ...process.env };
  env.SITIO_URL = 'https://ejemplo.com';
  delete env.SITIO_DEMO;
  delete env.SITIO_PRUEBAS;
  delete env.SITIO_PRUEBA_SEO;
  delete env.SITIO_FINAL;
  delete env.LEGAL_ORIGEN_PRUEBAS;
  for (const clave of Object.keys(env)) {
    if (clave.toUpperCase() === 'FORMULARIO_ORIGEN_PRUEBAS') delete env[clave];
  }
  for (const [clave, valor] of Object.entries(variables)) {
    env[clave] = valor;
  }
  const resultado = spawnSync(`npx astro build --outDir ${rutaRelativa(salida)}`, {
    cwd: RAIZ,
    env,
    encoding: 'utf8',
    timeout: 120_000,
    shell: true,
  });
  return {
    estado: resultado.status,
    salida: `${resultado.stdout ?? ''}\n${resultado.stderr ?? ''}`,
  };
}

interface ResultadoCaso {
  rutaHtml: string;
  estado: number | null;
  salida: string;
}

function compilarConVariable(nombre: string, valorVariable: string): ResultadoCaso {
  const salida = path.join(BASE_BUILD, `${nombre}-dist`);
  rmSync(salida, { recursive: true, force: true });
  const resultado = ejecutarBuild({ FORMULARIO_ORIGEN_PRUEBAS: valorVariable }, salida);
  return {
    rutaHtml: path.join(salida, 'index.html'),
    estado: resultado.estado,
    salida: resultado.salida,
  };
}

function compilarCaso(nombre: string, datos: unknown): ResultadoCaso {
  const archivo = path.join(BASE_BUILD, `${nombre}.json`);
  writeFileSync(archivo, JSON.stringify(datos), 'utf8');
  return compilarConVariable(nombre, rutaRelativa(archivo));
}

async function leerSelector(page: Page, caso: ResultadoCaso) {
  expect(caso.estado, caso.salida).toBe(0);
  await page.setContent(readFileSync(caso.rutaHtml, 'utf8'));
  const form = page.locator('#contacto form');
  await expect(form).toHaveCount(1);
  const select = form.locator('select[name="servicio"]');
  const directas = await select.locator(':scope > option').evaluateAll((opciones) =>
    opciones.map((opcion) => ({
      valor: (opcion as HTMLOptionElement).value,
      texto: opcion.textContent?.trim() ?? '',
    })),
  );
  const grupos = await select.locator('optgroup').evaluateAll((elementos) =>
    elementos.map((grupo) => ({
      etiqueta: grupo.getAttribute('label'),
      opciones: [...grupo.querySelectorAll('option')].map((opcion) => ({
        valor: opcion.value,
        texto: opcion.textContent?.trim() ?? '',
      })),
    })),
  );
  return { form, directas, grupos };
}

const OPCION_PQR = { valor: 'pqr', texto: 'Petición, queja o reclamo' };
const OPCION_DATOS = { valor: 'datos-personales', texto: 'Mis datos personales' };

const DATOS_UNA_OPCION = {
  casillas: {
    terminos: 'Acepto los Términos & <condiciones>',
    datos: 'Autorizo el "tratamiento" de mis datos',
    publicidad: 'Quiero <b>novedades</b> & promociones',
  },
  servicios: {
    'diseno-web': 'Diseño & <web> "pro"',
  },
};

const DATOS_CAMBIADOS = {
  casillas: {
    terminos: 'Acepto los términos',
    datos: 'Autorizo el tratamiento de mis datos',
    publicidad: 'Quiero recibir novedades',
  },
  servicios: {
    'primero-suelto': 'Primero suelto',
    argos: 'Argos',
    faro: 'Faro',
    'seccion-adicional': 'Sección adicional',
    agora: 'Mi tienda en línea',
    'menu-qr': 'Menú QR',
    hermes: 'Hermes',
    dedalo: 'Dédalo',
    atenea: 'Atenea',
    asesoria: 'Aún no sé, quiero asesoría',
    'ultimo-suelto': 'Último suelto',
  },
};

let casoUnaOpcion: ResultadoCaso;
let casoCambiado: ResultadoCaso;
let casoVacio: ResultadoCaso;
let casoEspacios: ResultadoCaso;

test.describe('Opciones del formulario compiladas desde otro archivo', () => {
  test.beforeAll(() => {
    test.setTimeout(300_000);
    rmSync(BASE_BUILD, { recursive: true, force: true });
    mkdirSync(BASE_BUILD, { recursive: true });
    casoUnaOpcion = compilarCaso('una-opcion', DATOS_UNA_OPCION);
    casoCambiado = compilarCaso('cambiado', DATOS_CAMBIADOS);
    casoVacio = compilarConVariable('vacio', '');
    casoEspacios = compilarConVariable('espacios', '   ');
  });

  test.afterAll(() => {
    rmSync(BASE_BUILD, { recursive: true, force: true });
  });

  test('P1. Con una sola opción que no es plan ni extra, el HTML la escapa, no publica grupos vacíos y muestra los textos del archivo', async ({
    page,
  }) => {
    const { form, directas, grupos } = await leerSelector(page, casoUnaOpcion);
    expect(directas).toEqual([{ valor: '', texto: 'Elige una opción' }]);
    expect(grupos).toEqual([
      {
        etiqueta: 'Otras solicitudes',
        opciones: [
          { valor: 'diseno-web', texto: 'Diseño & <web> "pro"' },
          OPCION_PQR,
          OPCION_DATOS,
        ],
      },
    ]);

    await expect(form.locator('web, b')).toHaveCount(0);
    await expect(form).toHaveAttribute(
      'data-texto-terminos',
      'Acepto los Términos & <condiciones>',
    );
    await expect(form).toHaveAttribute(
      'data-texto-datos',
      'Autorizo el "tratamiento" de mis datos',
    );
    await expect(form).toHaveAttribute(
      'data-texto-publicidad',
      'Quiero <b>novedades</b> & promociones',
    );
    await expect(form.locator('label[for="form-terminos"]')).toHaveText(
      'Acepto los Términos & <condiciones>',
    );
    await expect(form.locator('label[for="form-datos"]')).toHaveText(
      'Autorizo el "tratamiento" de mis datos',
    );
    await expect(form.locator('label[for="form-publicidad"]')).toHaveText(
      'Quiero <b>novedades</b> & promociones',
    );
  });

  test('C2. Los nombres y el orden dentro de cada grupo salen del archivo, no de planes.ts', async ({
    page,
  }) => {
    const { grupos } = await leerSelector(page, casoCambiado);
    expect(grupos).toEqual([
      {
        etiqueta: 'Planes',
        opciones: [
          { valor: 'argos', texto: 'Argos' },
          { valor: 'faro', texto: 'Faro' },
          { valor: 'agora', texto: 'Mi tienda en línea' },
          { valor: 'hermes', texto: 'Hermes' },
          { valor: 'dedalo', texto: 'Dédalo' },
          { valor: 'atenea', texto: 'Atenea' },
        ],
      },
      {
        etiqueta: 'Extras',
        opciones: [
          { valor: 'seccion-adicional', texto: 'Sección adicional' },
          { valor: 'menu-qr', texto: 'Menú QR' },
        ],
      },
      {
        etiqueta: 'Otras solicitudes',
        opciones: [
          { valor: 'primero-suelto', texto: 'Primero suelto' },
          { valor: 'asesoria', texto: 'Aún no sé, quiero asesoría' },
          { valor: 'ultimo-suelto', texto: 'Último suelto' },
          OPCION_PQR,
          OPCION_DATOS,
        ],
      },
    ]);
  });

  test('P6. Con FORMULARIO_ORIGEN_PRUEBAS vacía o solo espacios, el HTML publicado usa las opciones de Pharos', async ({
    page,
  }) => {
    for (const [nombre, caso] of [
      ['vacía', casoVacio],
      ['solo espacios', casoEspacios],
    ] as const) {
      const { form, directas, grupos } = await leerSelector(page, caso);
      expect(directas, nombre).toEqual([{ valor: '', texto: 'Elige una opción' }]);
      expect(grupos, nombre).toEqual([
        {
          etiqueta: 'Planes',
          opciones: [
            { valor: 'faro', texto: 'Faro' },
            { valor: 'agora', texto: 'Ágora' },
            { valor: 'nostos', texto: 'Nostos' },
            { valor: 'kairos', texto: 'Kairós (próximamente)' },
            { valor: 'hermes', texto: 'Hermes' },
            { valor: 'dedalo', texto: 'Dédalo' },
            { valor: 'atenea', texto: 'Atenea' },
            { valor: 'argos', texto: 'Argos' },
          ],
        },
        {
          etiqueta: 'Extras',
          opciones: [
            { valor: 'menu-qr', texto: 'Menú digital con QR' },
            { valor: 'seccion-adicional', texto: 'Sección adicional' },
          ],
        },
        {
          etiqueta: 'Otras solicitudes',
          opciones: [
            { valor: 'asesoria', texto: 'Aún no sé, quiero asesoría' },
            OPCION_PQR,
            OPCION_DATOS,
          ],
        },
      ]);
      await expect(form, nombre).toHaveAttribute(
        'data-texto-terminos',
        'Leí y acepto los Términos y condiciones',
      );
      await expect(form, nombre).toHaveAttribute(
        'data-texto-datos',
        'Autorizo el tratamiento de mis datos según la Política de tratamiento de datos personales y privacidad',
      );
      await expect(form, nombre).toHaveAttribute(
        'data-texto-publicidad',
        'Quiero recibir novedades y promociones de Pharos Dev por WhatsApp',
      );
      await expect(form.locator('label[for="form-terminos"]'), nombre).toHaveText(
        'Leí y acepto los Términos y condiciones',
      );
      await expect(form.locator('label[for="form-datos"]'), nombre).toHaveText(
        'Autorizo el tratamiento de mis datos según la Política de tratamiento de datos personales y privacidad',
      );
      await expect(form.locator('label[for="form-publicidad"]'), nombre).toHaveText(
        'Quiero recibir novedades y promociones de Pharos Dev por WhatsApp',
      );
    }
  });
});

test('P7. Con SITIO_FINAL=1, opcionesFormulario ignora FORMULARIO_ORIGEN_PRUEBAS y lee el archivo real', async () => {
  const { opcionesFormulario } = await import('../../src/lib/opciones-formulario.ts');
  const carpeta = path.join(BASE_BUILD, 'p7');
  mkdirSync(carpeta, { recursive: true });
  const archivo = path.join(carpeta, 'formulario.json');
  writeFileSync(
    archivo,
    JSON.stringify({
      casillas: { terminos: 'T', datos: 'D', publicidad: 'P' },
      servicios: { 'solo-pruebas': 'Solo pruebas' },
    }),
  );
  const antes = {
    origen: process.env.FORMULARIO_ORIGEN_PRUEBAS,
    final: process.env.SITIO_FINAL,
  };
  try {
    process.env.FORMULARIO_ORIGEN_PRUEBAS = archivo;
    delete process.env.SITIO_FINAL;
    expect(Object.keys(opcionesFormulario().servicios)).toEqual(['solo-pruebas']);

    process.env.SITIO_FINAL = '1';
    expect(Object.keys(opcionesFormulario().servicios)).toEqual([
      'faro',
      'agora',
      'nostos',
      'kairos',
      'hermes',
      'dedalo',
      'atenea',
      'argos',
      'menu-qr',
      'seccion-adicional',
      'asesoria',
    ]);
  } finally {
    if (antes.origen === undefined) delete process.env.FORMULARIO_ORIGEN_PRUEBAS;
    else process.env.FORMULARIO_ORIGEN_PRUEBAS = antes.origen;
    if (antes.final === undefined) delete process.env.SITIO_FINAL;
    else process.env.SITIO_FINAL = antes.final;
    rmSync(carpeta, { recursive: true, force: true });
  }
});

const FIJAS = [
  { id: 'pqr', etiqueta: 'Petición, queja o reclamo' },
  { id: 'datos-personales', etiqueta: 'Mis datos personales' },
];

test('agruparServicios reparte en los tres grupos y conserva etiquetas y orden, también al repetir', () => {
  const servicios = {
    suelto: 'Suelto',
    'plan-dos': 'Plan dos',
    'extra-uno': 'Extra uno',
    'plan-uno': 'Plan uno',
    'extra-dos': 'Extra dos',
    final: 'Final',
  };
  const planes = new Set(['plan-uno', 'plan-dos', 'plan-ausente']);
  const idsExtras = new Set(['extra-uno', 'extra-dos']);
  const esperado = [
    {
      etiqueta: 'Planes',
      opciones: [
        { id: 'plan-dos', etiqueta: 'Plan dos' },
        { id: 'plan-uno', etiqueta: 'Plan uno' },
      ],
    },
    {
      etiqueta: 'Extras',
      opciones: [
        { id: 'extra-uno', etiqueta: 'Extra uno' },
        { id: 'extra-dos', etiqueta: 'Extra dos' },
      ],
    },
    {
      etiqueta: 'Otras solicitudes',
      opciones: [{ id: 'suelto', etiqueta: 'Suelto' }, { id: 'final', etiqueta: 'Final' }, ...FIJAS],
    },
  ];
  expect(agruparServicios(servicios, planes, idsExtras)).toEqual(esperado);
  expect(agruparServicios(servicios, planes, idsExtras)).toEqual(esperado);
});

test('agruparServicios no devuelve Planes ni Extras sin opciones', () => {
  const planes = new Set(['plan']);
  const idsExtras = new Set(['extra']);
  expect(agruparServicios({}, planes, idsExtras)).toEqual([
    { etiqueta: 'Otras solicitudes', opciones: FIJAS },
  ]);
  expect(agruparServicios({ plan: 'Plan' }, planes, idsExtras)).toEqual([
    { etiqueta: 'Planes', opciones: [{ id: 'plan', etiqueta: 'Plan' }] },
    { etiqueta: 'Otras solicitudes', opciones: FIJAS },
  ]);
  expect(agruparServicios({ extra: 'Extra' }, planes, idsExtras)).toEqual([
    { etiqueta: 'Extras', opciones: [{ id: 'extra', etiqueta: 'Extra' }] },
    { etiqueta: 'Otras solicitudes', opciones: FIJAS },
  ]);
});

/** Lo que formulario.json y planes.ts no dicen igual, con el id afectado. */
function diferenciasConPlanes(servicios: Record<string, string>): string[] {
  const vendidos: { id: string; nombre: string }[] = [
    // Un plan que todavía no se vende lo dice también en la lista.
    ...gruposPlanes
      .flatMap((grupo) => grupo.planes)
      .map(({ id, nombre, proximamente }) => ({
        id,
        nombre: proximamente ? `${nombre} (próximamente)` : nombre,
      })),
    ...extras,
  ];
  const diferencias: string[] = [];
  for (const { id, nombre } of vendidos) {
    if (!Object.hasOwn(servicios, id)) diferencias.push(`falta ${id}`);
    else if (servicios[id] !== nombre) diferencias.push(`nombre distinto en ${id}`);
  }
  const conocidos = new Set([...vendidos.map((vendido) => vendido.id), 'asesoria']);
  for (const id of Object.keys(servicios)) {
    if (!conocidos.has(id)) diferencias.push(`sobra ${id}`);
  }
  return diferencias;
}

test('C4. formulario.json y planes.ts coinciden, y una copia dañada se detecta con su id', () => {
  const { servicios } = JSON.parse(readFileSync(FORMULARIO, 'utf8')) as {
    servicios: Record<string, string>;
  };
  expect(diferenciasConPlanes(servicios)).toEqual([]);

  const sin = (id: string) =>
    Object.fromEntries(Object.entries(servicios).filter(([clave]) => clave !== id));
  expect(diferenciasConPlanes(sin('faro'))).toEqual(['falta faro']);
  expect(diferenciasConPlanes(sin('agora'))).toEqual(['falta agora']);
  expect(diferenciasConPlanes(sin('argos'))).toEqual(['falta argos']);
  expect(diferenciasConPlanes(sin('menu-qr'))).toEqual(['falta menu-qr']);
  expect(diferenciasConPlanes(sin('seccion-adicional'))).toEqual(['falta seccion-adicional']);
  expect(diferenciasConPlanes({ ...servicios, agora: 'Agora' })).toEqual([
    'nombre distinto en agora',
  ]);
  expect(diferenciasConPlanes({ ...servicios, 'menu-qr': 'Menú QR' })).toEqual([
    'nombre distinto en menu-qr',
  ]);
  expect(diferenciasConPlanes({ ...servicios, zeus: 'Zeus' })).toEqual(['sobra zeus']);
});
