import { test, expect, type Locator } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

// El único contacto de la página es el de Pharos Dev: ni números ni nombres de
// quienes lo atienden, salvo los nombres donde la ley pide decir quién responde.

const DIST = path.resolve(process.cwd(), 'dist-pruebas');
const NUMERO = '3161223409';
const CORREO = 'pharosdevsas@gmail.com';

/** Un celular colombiano, con o sin indicativo, como se suela escribir. */
const SEPARADOR = String.raw`(?:[\s().-]|&nbsp;|%20)*`;
const CELULAR = new RegExp(
  String.raw`(?<![\d.])(?:57${SEPARADOR})?(3\d{2})${SEPARADOR}(\d{3})${SEPARADOR}(\d{4})(?!\d)`,
  'g',
);
const celularesEn = (texto: string) => [...texto.matchAll(CELULAR)].map(([, a, b, c]) => a + b + c);

const paginas = () =>
  readdirSync(DIST, { recursive: true, encoding: 'utf8' })
    .filter((ruta) => ruta.endsWith('.html'))
    .map((ruta) => ({
      ruta: ruta.split(path.sep).join('/'),
      html: readFileSync(path.join(DIST, ruta), 'utf8'),
    }));

test('CO1. En ningún HTML hay un celular ni un correo que no sea el de Pharos', () => {
  // Números inventados, en las formas en que se suele escribir un celular.
  for (const escrito of [
    '3100000001',
    '310 000 0001',
    '310-000-0001',
    '310.000.0001',
    '(310) 000 0001',
    '(310) 000-0001',
    '+573100000001',
    '+57 310 000 0001',
    '+57.310.000.0001',
    '+57 (310) 000 0001',
    '310&nbsp;000&nbsp;0001',
  ]) {
    expect(celularesEn(`<p>${escrito}</p>`), escrito).toEqual(['3100000001']);
  }

  const todas = paginas();
  expect(todas.length).toBeGreaterThan(5);
  for (const { ruta, html } of todas) {
    // El ejemplo del campo de teléfono (300 000 0000) no es de nadie.
    const celulares = celularesEn(html).filter((numero) => numero !== '3000000000');
    expect([...new Set(celulares)].filter((numero) => numero !== NUMERO), `celulares en ${ruta}`).toEqual([]);

    const chats = [...html.matchAll(/(?:wa\.me|api\.whatsapp\.com)\/([^"?\s]*)/g)].map(([, numero]) => numero);
    expect(chats.filter((numero) => numero !== `57${NUMERO}`), `WhatsApp en ${ruta}`).toEqual([]);

    const correos = html.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi) ?? [];
    expect(correos.filter((correo) => correo !== CORREO), `correos en ${ruta}`).toEqual([]);
  }
  const inicio = todas.find(({ ruta }) => ruta === 'index.html')!.html;
  expect(inicio).toContain('316 122 3409');
  expect(inicio).toContain(`mailto:${CORREO}`);
});

test('CO2. Los nombres de los responsables solo salen en /legal/ y en el aviso del formulario', () => {
  const NOMBRES = /juan|miguel|fierro|medina|calder[oó]n|d[ií]az/i;
  const AVISO = /<aside class="formulario__aviso"[\s\S]*?<\/aside>/g;
  // La cuenta donde vive el código de Convite: es una dirección, no se lee en la página.
  const CODIGO = 'https://github.com/JuanFierro15/convite-app';
  const todas = paginas();

  for (const { ruta, html } of todas.filter(({ ruta }) => !ruta.startsWith('legal/'))) {
    const resto = html.replace(AVISO, '').replaceAll(CODIGO, '');
    expect(resto.match(NOMBRES)?.[0], `nombre en ${ruta}`).toBeUndefined();
  }

  // La ley pide que ahí sí estén los dos, con nombre completo.
  const inicio = todas.find(({ ruta }) => ruta === 'index.html')!.html;
  const avisos: string[] = inicio.match(AVISO) ?? [];
  expect(avisos).toHaveLength(1);
  const legales = ['terminos', 'datos-personales'].map(
    (documento) => todas.find(({ ruta }) => ruta === `legal/${documento}/index.html`)!.html,
  );
  for (const html of [...avisos, ...legales]) {
    const texto = html.replace(/\s+/g, ' ');
    expect(texto).toContain('Juan David Fierro Calderón');
    expect(texto).toContain('Miguel Ángel Medina Díaz');
  }
});

async function cabeEntero(enlace: Locator, ancho: number, nombre: string) {
  await enlace.scrollIntoViewIfNeeded();
  const m = await enlace.evaluate((e) => {
    const { left, right, height } = e.getBoundingClientRect();
    const texto = document.createRange();
    texto.selectNodeContents(e);
    return {
      left,
      right,
      height,
      renglones: new Set([...texto.getClientRects()].map((r) => Math.round(r.top))).size,
      cortado: e.scrollWidth > e.clientWidth && getComputedStyle(e).display !== 'inline',
    };
  });
  expect(m.left, `${nombre} a ${ancho}px`).toBeGreaterThanOrEqual(0);
  expect(m.right, `${nombre} a ${ancho}px`).toBeLessThanOrEqual(ancho);
  expect(m.cortado, `${nombre} sin cortar a ${ancho}px`).toBe(false);
  return m;
}

for (const ancho of [320, 384, 385, 390, 1440]) {
  test(`CO3. A ${ancho} px el contacto cabe, se toca bien y muestra el foco`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.goto('/');

    for (const zona of ['.portada__acciones', '.contacto__luz', '[data-plan="faro"] .plan__accion', '[data-plan="argos"] .plan__accion']) {
      const boton = page.locator(`${zona} a[href^="https://wa.me/"]`);
      const { height } = await cabeEntero(boton, ancho, zona);
      expect(height, `alto del botón de ${zona}`).toBeGreaterThanOrEqual(52);
      expect((await boton.locator('svg').boundingBox())!.width, `ícono de ${zona}`).toBeGreaterThanOrEqual(18);
    }

    for (const enlace of await page.locator('.contacto__datos a').all()) {
      const { height, renglones } = await cabeEntero(enlace, ancho, 'dato de Contacto');
      expect(height).toBeGreaterThanOrEqual(44);
      expect(renglones, 'en un solo renglón').toBe(1);
    }
    const correoPie = page.locator(`footer.pie a[href="mailto:${CORREO}"]`);
    expect((await cabeEntero(correoPie, ancho, 'correo del pie')).renglones).toBe(1);

    // El foco del teclado se ve en el botón y en los dos datos.
    await page.locator('.contacto__luz a').focus();
    for (const selector of ['.contacto__luz a', '.contacto__datos a[href^="tel:"]', '.contacto__datos a[href^="mailto:"]']) {
      const enlace = page.locator(selector);
      await expect(enlace).toBeFocused();
      await expect(enlace).toHaveCSS('outline-style', 'solid');
      await expect(enlace).toHaveCSS('outline-color', 'rgb(242, 200, 107)');
      await page.keyboard.press('Tab');
    }

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('CO4. Sin JavaScript, los botones de WhatsApp abren el chat', async ({ browser }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    await contexto.route(/^https:\/\/wa\.me\//, (ruta) =>
      ruta.fulfill({ contentType: 'text/html', body: '<!doctype html><title>WhatsApp</title>' }),
    );
    const page = await contexto.newPage();
    await page.goto('/');
    const botones = page.locator('main a.boton[href^="https://wa.me/"]');
    await expect(botones).toHaveCount(9);
    for (const boton of [botones.first(), botones.nth(1), botones.last()]) {
      const [nueva] = await Promise.all([contexto.waitForEvent('page'), boton.click()]);
      await nueva.waitForLoadState();
      expect(nueva.url()).toContain(`https://wa.me/57${NUMERO}?text=`);
      await nueva.close();
    }
  } finally {
    await contexto.close();
  }
});
