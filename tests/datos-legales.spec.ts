import { expect, test } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { completarDatosLegales } from '../src/lib/datos-legales.ts';
import { borrarSitioTemporal, crearSitioTemporal } from './ayudas/sitio-temporal.ts';

const RAIZ = process.cwd();
const RESULTADOS = path.join(RAIZ, 'test-results');
const DOCUMENTOS = ['terminos', 'datos-personales'] as const;

// Datos inventados. La cédula de Juan va sin puntos y se publica con ellos.
const JUAN = '1234567';
const MIGUEL = '1.000.000.001';
const DIRECCION = 'Calle 0 # 0-00, apto. 101 (Torre Ñ)';
const VALORES = { LEGAL_CEDULA_JUAN: JUAN, LEGAL_CEDULA_MIGUEL: MIGUEL, LEGAL_DIRECCION: DIRECCION };
/** Con el nombre de su dueño: si se cruzan las dos cédulas, no están. */
const PUBLICADOS = [
  'Juan David Fierro Calderón, C. C. 1.234.567;',
  'Miguel Ángel Medina Díaz, C. C. 1.000.000.001.',
  `: ${DIRECCION}.`,
];
/** Como se escriben y como se publican: ninguno puede salir donde no va. */
const SECRETOS = [JUAN, '1.234.567', MIGUEL, '1000000001', DIRECCION];

const MARCA_JUAN = '[[PENDIENTE: cédula de Juan David Fierro Calderón]]';
const MARCA_MIGUEL = '[[PENDIENTE: cédula de Miguel Ángel Medina Díaz]]';
const MARCA_DIRECCION = '[[PENDIENTE: dirección en Neiva]]';

const original = (documento: string, raiz = RAIZ) =>
  readFileSync(path.join(raiz, 'src', 'content', 'legal', documento, 'v1.md'), 'utf8').replace(/\r\n/g, '\n');

/** El texto que se debe publicar, armado a mano y no con la función que se prueba. */
const esperado = (texto: string) =>
  texto
    .replace(MARCA_JUAN, () => 'C. C. 1.234.567')
    .replace(MARCA_MIGUEL, () => 'C. C. 1.000.000.001')
    .replace(MARCA_DIRECCION, () => 'Calle 0 # 0-00, apto. 101 (Torre Ñ)');

function correr(argumentos: string[], variables: Record<string, string> = {}, cwd = RAIZ) {
  const env: NodeJS.ProcessEnv = { ...process.env, SITIO_URL: 'https://ejemplo.com' };
  for (const clave of Object.keys(env)) {
    if (/^(?:SITIO_(?!URL$)|LEGAL_|CF_PAGES)/i.test(clave)) delete env[clave];
  }
  const { status, stdout, stderr } = spawnSync(process.execPath, argumentos, {
    cwd,
    env: { ...env, ...variables },
    encoding: 'utf8',
    timeout: 120_000,
  });
  return { codigo: status, salida: `${stdout}\n${stderr}` };
}

const compilar = (salida: string, variables: Record<string, string>) =>
  correr(['node_modules/astro/bin/astro.mjs', 'build', '--outDir', path.relative(RAIZ, salida)], {
    SITIO_DEMO: '1',
    ...variables,
  });

function sinSecretos(texto: string, donde: string): void {
  // Sin decir cuál: el mensaje de la prueba también queda en un registro.
  expect(SECRETOS.filter((secreto) => texto.includes(secreto)).length, donde).toBe(0);
}

/** Las páginas y el .md de un documento, con su ruta en el sitio. */
function publicados(salida: string, documento: string): Array<[string, string]> {
  const carpeta = path.join(salida, 'legal', documento);
  return readdirSync(carpeta, { recursive: true, encoding: 'utf8' })
    .filter((ruta) => /\.(?:html|md)$/.test(ruta))
    .map((ruta) => [ruta.split(path.sep).join('/'), readFileSync(path.join(carpeta, ruta), 'utf8')]);
}

function comprobar(url: string): Promise<{ codigo: number | null; salida: string }> {
  // Sin spawnSync: el servidor de la prueba corre en este mismo proceso.
  return new Promise((resolver) => {
    const hijo = spawn(process.execPath, ['scripts/comprobar-datos-legales.mjs', url], { cwd: RAIZ });
    let salida = '';
    hijo.stdout.on('data', (texto) => (salida += texto));
    hijo.stderr.on('data', (texto) => (salida += texto));
    hijo.on('close', (codigo) => resolver({ codigo, salida }));
  });
}

async function conServidor<T>(carpeta: string, usar: (url: string) => Promise<T>): Promise<T> {
  const servidor = createServer((peticion, respuesta) => {
    const ruta = path.join(carpeta, peticion.url!.endsWith('/') ? `${peticion.url}index.html` : peticion.url!);
    if (!existsSync(ruta)) respuesta.writeHead(404).end();
    else respuesta.end(readFileSync(ruta));
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  try {
    return await usar(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}`);
  } finally {
    servidor.closeAllConnections();
    servidor.close();
  }
}

test('DL1. Los dos textos llevan las tres marcas, y con los tres datos no queda ninguna', () => {
  for (const documento of DOCUMENTOS) {
    const texto = original(documento);
    for (const marca of [MARCA_JUAN, MARCA_MIGUEL, MARCA_DIRECCION]) {
      expect(texto.split(marca), `${documento}: ${marca}`).toHaveLength(2);
    }
    const completo = completarDatosLegales(texto, VALORES);
    expect(completo).not.toContain('[[');
    for (const dato of PUBLICADOS) expect(completo).toContain(dato);
    expect(completo).toBe(esperado(texto));
    expect(completarDatosLegales(texto, {})).toBe(texto);
  }
});

test('DL2. Si falta un dato queda su marca, y las otras marcas no se tocan', () => {
  const texto = `${MARCA_JUAN} ${MARCA_MIGUEL} ${MARCA_DIRECCION} [[PENDIENTE: otra cosa]]`;
  expect(completarDatosLegales(texto, { LEGAL_CEDULA_JUAN: JUAN, LEGAL_DIRECCION: DIRECCION })).toBe(
    `C. C. 1.234.567 ${MARCA_MIGUEL} ${DIRECCION} [[PENDIENTE: otra cosa]]`,
  );
});

test('DL3. Un dato mal escrito se rechaza con la variable y la regla, sin mostrarlo', () => {
  const malos = {
    LEGAL_CEDULA_JUAN: ['', ' ', ' 1234567', '1234567 ', '1234567\n', '12.34.567', '1.2345.678', '12345', '12345678901', '0123456', 'CC 1234567', '1234567a', '1,234,567'],
    LEGAL_DIRECCION: ['', '  ', ' Calle 8 # 1-20', 'Calle 8 # 1-20 ', 'Calle 8  # 1-20', 'Calle 8\n# 1-20', 'Calle 8', 'Calle ocho norte', 'Calle 8 <b>1</b>', 'Calle [8](x) 1', 'Calle *8* 1-20', 'Calle 8 & 1-20', '# Calle 8 1-20', `Calle ${'8'.repeat(115)}`],
  };
  for (const [variable, valores] of Object.entries(malos)) {
    for (const valor of valores) {
      let mensaje = '';
      try {
        completarDatosLegales('', { [variable]: valor });
      } catch (error) {
        mensaje = (error as Error).message;
      }
      expect(mensaje, JSON.stringify(valor)).toMatch(new RegExp(`^${variable} está mal escrita: se espera la `));
      if (valor.trim() !== '') expect(mensaje).not.toContain(valor.trim());
    }
  }
  expect(() => completarDatosLegales('', { LEGAL_CEDULA_JUAN: JUAN, LEGAL_CEDULA_MIGUEL: '1.234.567' })).toThrow(
    /^LEGAL_CEDULA_MIGUEL repite el valor de otra variable\. Su valor no se muestra/,
  );
  for (const [valor, publicado] of [['123456', 'C. C. 123.456'], ['1000000001', 'C. C. 1.000.000.001']]) {
    expect(completarDatosLegales(MARCA_JUAN, { LEGAL_CEDULA_JUAN: valor })).toBe(publicado);
  }
  // De 8 a 120 caracteres: arriba se rechazan una de 7 y una de 121.
  for (const [direccion, largo] of [['Calle 80', 8], [`Calle ${'8'.repeat(114)}`, 120]] as const) {
    expect(direccion).toHaveLength(largo);
    expect(completarDatosLegales(MARCA_DIRECCION, { LEGAL_DIRECCION: direccion })).toBe(direccion);
  }
  // La misma dirección, con la tilde aparte, da el mismo texto y la misma huella.
  expect(completarDatosLegales(MARCA_DIRECCION, { LEGAL_DIRECCION: DIRECCION.normalize('NFD') })).toBe(DIRECCION);
});

test('DL4. En main salen en las páginas y en el .md, con la misma huella, y no quedan en la caché ni en el registro', async () => {
  test.setTimeout(180_000);
  const salida = path.join(RESULTADOS, 'datos-legales-main');
  const vigentes = path.join(RESULTADOS, 'datos-legales-vigentes.json');
  try {
    const entorno = { ...VALORES, CF_PAGES: '1', CF_PAGES_BRANCH: 'main' };
    const build = compilar(salida, entorno);
    sinSecretos(build.salida, 'registro del build');
    expect(build.codigo).toBe(0);
    const generado = correr(['scripts/vigentes.mjs', '--salida', vigentes], entorno);
    expect(generado).toEqual({ codigo: 0, salida: '\n' });
    const { documentos } = JSON.parse(readFileSync(vigentes, 'utf8'));
    for (const documento of DOCUMENTOS) {
      const archivos = publicados(salida, documento);
      // La página, la que va con su fecha y el .md.
      expect(archivos).toHaveLength(3);
      for (const [ruta, texto] of archivos) {
        for (const dato of PUBLICADOS) expect(texto.includes(dato), `${documento}/${ruta}`).toBe(true);
        expect(texto, `${documento}/${ruta}`).not.toMatch(/\[\[|legal-marca"|undefined/);
      }
      const md = readFileSync(path.join(salida, 'legal', documento, 'v1.md'));
      expect(createHash('sha256').update(md).digest('hex')).toBe(documentos[documento].huella);
    }
    // Lo que Astro guarda para el próximo build, también en Cloudflare.
    for (const cache of ['.astro', path.join('node_modules', '.astro')]) {
      if (!existsSync(path.join(RAIZ, cache))) continue;
      for (const archivo of readdirSync(path.join(RAIZ, cache), { recursive: true, withFileTypes: true })) {
        if (!archivo.isFile() || !/\.(?:json|ts|mjs|js)$/.test(archivo.name)) continue;
        sinSecretos(readFileSync(path.join(archivo.parentPath, archivo.name), 'utf8'), `${cache}/${archivo.name}`);
      }
    }

    const bien = await conServidor(salida, comprobar);
    expect(bien).toEqual({ codigo: 0, salida: 'SÍ: los datos salen en las páginas y en los archivos que se descargan.\n' });
    // Un solo archivo con «Pendiente» basta para el no.
    const md = path.join(salida, 'legal', 'terminos', 'v1.md');
    writeFileSync(md, readFileSync(md, 'utf8').replace('C. C. 1.000.000.001', MARCA_MIGUEL));
    const mal = await conServidor(salida, comprobar);
    expect(mal).toEqual({
      codigo: 1,
      salida: 'NO\n/legal/terminos/v1.md: todavía dice «Pendiente»\n/legal/terminos/v1.md: no están las dos cédulas\n',
    });
  } finally {
    rmSync(salida, { recursive: true, force: true });
    rmSync(vigentes, { force: true });
  }
});

test('DL5. En la vista previa de otra rama sale «Pendiente» aunque las variables existan', async () => {
  test.setTimeout(180_000);
  const salida = path.join(RESULTADOS, 'datos-legales-previa');
  try {
    const build = compilar(salida, { ...VALORES, CF_PAGES: '1', CF_PAGES_BRANCH: 'feat/otra' });
    expect(build.codigo).toBe(0);
    sinSecretos(build.salida, 'registro del build');
    for (const documento of DOCUMENTOS) {
      for (const [ruta, texto] of publicados(salida, documento)) {
        const marca = ruta.endsWith('.md') ? /\[\[PENDIENTE: /g : /<mark class="legal-marca">Pendiente: /g;
        expect(texto.match(marca), `${documento}/${ruta}`).toHaveLength(3);
      }
    }
    for (const ruta of readdirSync(salida, { recursive: true, encoding: 'utf8' })) {
      if (/\.(?:html|md|js|xml|txt|css)$/.test(ruta)) sinSecretos(readFileSync(path.join(salida, ruta), 'utf8'), ruta);
    }
    const comprobacion = await conServidor(salida, comprobar);
    expect(comprobacion.codigo).toBe(1);
    expect(comprobacion.salida).toMatch(/^NO\n\/legal\/terminos\/: todavía dice «Pendiente»\n/);
  } finally {
    rmSync(salida, { recursive: true, force: true });
  }
});

test('DL6. Con un dato mal escrito no hay build ni vigentes.json, y ningún mensaje lo muestra', () => {
  test.setTimeout(240_000);
  const salida = path.join(RESULTADOS, 'datos-legales-mal');
  const vigentes = path.join(RESULTADOS, 'datos-legales-mal.json');
  const casos = { LEGAL_CEDULA_JUAN: '98.76.543', LEGAL_CEDULA_MIGUEL: '7654321 x', LEGAL_DIRECCION: 'Avenida Falsa <123>' };
  try {
    for (const [variable, valor] of Object.entries(casos)) {
      const variables = { ...VALORES, [variable]: valor };
      for (const resultado of [
        compilar(salida, variables),
        correr(['scripts/vigentes.mjs', '--salida', vigentes], variables),
        correr(['scripts/build-final.mjs'], { ...variables, SITIO_DEMO: '' }),
      ]) {
        // En Windows, un build que falla puede cerrar con otro código distinto de cero.
        expect(resultado.codigo).not.toBe(0);
        expect(resultado.salida.includes(`${variable} está mal escrita`), variable).toBe(true);
        expect(resultado.salida.includes(valor), variable).toBe(false);
        sinSecretos(resultado.salida, variable);
      }
      expect(existsSync(vigentes)).toBe(false);
    }
  } finally {
    rmSync(salida, { recursive: true, force: true });
    rmSync(vigentes, { force: true });
  }
});

test('DL7. El build final falla si falta un dato y pasa con los tres, con la huella del texto completo', () => {
  test.setTimeout(240_000);
  const sitio = path.join(RESULTADOS, 'datos-legales-final');
  try {
    crearSitioTemporal(sitio, { borrador: false, vigencia: '2025-01-01' });
    // Los textos de hoy, aprobados y con sus marcas.
    for (const documento of DOCUMENTOS) {
      writeFileSync(
        path.join(sitio, 'src', 'content', 'legal', documento, 'v1.md'),
        original(documento).replace(/^vigencia: .*$/m, 'vigencia: 2025-01-01').replace(/^borrador: .*$/m, 'borrador: false'),
      );
    }
    const { LEGAL_CEDULA_MIGUEL: _, ...sinMiguel } = VALORES;
    const falta = correr(['scripts/build-final.mjs'], sinMiguel, sitio);
    expect(falta.codigo).toBe(1);
    sinSecretos(falta.salida, 'freno');
    for (const documento of DOCUMENTOS) {
      expect(falta.salida).toContain(`src/content/legal/${documento}/v1.md: tiene 1 marca PENDIENTE`);
    }
    expect(existsSync(path.join(sitio, 'dist'))).toBe(false);

    const completo = correr(['scripts/build-final.mjs'], VALORES, sitio);
    sinSecretos(completo.salida, 'registro del build final');
    expect(completo.codigo).toBe(0);
    const { documentos } = JSON.parse(readFileSync(path.join(sitio, 'servidor', 'privado', 'vigentes.json'), 'utf8'));
    for (const documento of DOCUMENTOS) {
      const md = readFileSync(path.join(sitio, 'dist', 'legal', documento, 'v1.md'), 'utf8');
      expect(md).toBe(esperado(original(documento, sitio)));
      expect(createHash('sha256').update(md).digest('hex')).toBe(documentos[documento].huella);
    }
  } finally {
    borrarSitioTemporal(sitio);
  }
});

test('DL8. Sin los datos, vigentes.mjs avisa qué falta', () => {
  const vigentes = path.join(RESULTADOS, 'datos-legales-sin.json');
  try {
    const { codigo, salida } = correr(['scripts/vigentes.mjs', '--salida', vigentes], { LEGAL_CEDULA_JUAN: JUAN });
    expect(codigo).toBe(0);
    for (const documento of DOCUMENTOS) {
      expect(salida).toContain(`Aviso: ${documento} v1 todavía dice «Pendiente»; falta LEGAL_CEDULA_MIGUEL, LEGAL_DIRECCION.`);
    }
  } finally {
    rmSync(vigentes, { force: true });
  }
});
