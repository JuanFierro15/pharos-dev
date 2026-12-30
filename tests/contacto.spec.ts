import { test, expect, type Locator } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { avisoDatos } from '../src/lib/contacto.ts';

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

// La política (sección 4) dice que quien va a escribir por WhatsApp o por correo
// ve antes el aviso de datos. Cada grupo de enlaces lleva uno, y uno solo.
const GRUPOS = '.escena, .grupo, .contacto__cabeza, .pie__columna';
const ESCRIBIR = 'a[href^="https://wa.me/"], a[href^="mailto:"]';

for (const [ancho, alto] of [[360, 640], [390, 844], [820, 1180], [1366, 768]]) {
  test(`CO5. A ${ancho}x${alto} y sin JavaScript, cada enlace para escribir tiene su aviso de datos`, async ({ browser }) => {
    const contexto = await browser.newContext({ javaScriptEnabled: false, viewport: { width: ancho, height: alto } });
    try {
      const page = await contexto.newPage();
      for (const ruta of ['/', '/legal/datos-personales']) {
        await page.goto(ruta);
        const enlaces = await page.locator(ESCRIBIR).evaluateAll(
          (nodos, grupos) =>
            nodos
              // El aviso de privacidad y los documentos legales ya informan por sí mismos.
              .filter((a) => !a.closest('.formulario__aviso, .legal-articulo'))
              .map((a) => ({
                enlace: `${a.textContent!.trim()} (${a.getAttribute('href')!.slice(0, 20)})`,
                avisos: a.closest(grupos)?.querySelectorAll('.aviso-datos').length ?? 0,
              })),
          GRUPOS,
        );
        // Portada, siete planes, Contacto (botón y correo) y pie (WhatsApp y correo).
        expect(enlaces, ruta).toHaveLength(ruta === '/' ? 12 : 2);
        expect(enlaces.filter(({ avisos }) => avisos !== 1), `sin su aviso en ${ruta}`).toEqual([]);

        const avisos = page.locator('.aviso-datos');
        await expect(avisos).toHaveCount(ruta === '/' ? 7 : 1);
        for (const aviso of await avisos.all()) {
          await expect(aviso).toHaveText(
            'Al escribirnos, usaremos tu nombre, tu número y lo que nos cuentes para responderte y cotizar. Puedes conocer, corregir o borrar tus datos. Política: tratamiento de datos personales.',
          );
          await expect(aviso.locator('a')).toHaveAttribute('href', '/legal/datos-personales');
          await cabeEntero(aviso, ancho, 'aviso de datos');
        }
      }
    } finally {
      await contexto.close();
    }
  });
}

for (const [ancho, alto] of [[360, 640], [390, 664], [390, 844], [412, 785], [820, 1180], [1366, 768], [1440, 900]]) {
  test(`CO6. A ${ancho}x${alto} el aviso de la portada se ve en la misma pantalla que el botón`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    await expect(page.locator('.portada__acciones .boton--oro')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.portada__aviso .aviso-datos')).toBeInViewport({ ratio: 1 });
  });
}

test('CO7. El saludo automático de la guía dice lo mismo que el aviso de la página', () => {
  const guia = readFileSync('docs/publicar.md', 'utf8').replace(/\s*\n\s*>\s*/g, ' ');
  expect(guia).toContain(`${avisoDatos.texto} Política: https://<dominio>${avisoDatos.politica}`);
});
