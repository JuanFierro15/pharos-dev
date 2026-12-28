import { test, expect, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Pruebas del respaldo de popover para navegadores sin la API nativa
// (Safari 16, Firefox 115) y verificación de no interferencia donde sí existe.
// El único panel de la página es el menú del celular.

const ENLACES_MENU = [
  { texto: 'Planes', href: '#planes' },
  { texto: 'Cómo trabajamos', href: '#como-trabajamos' },
  { texto: 'Trabajos', href: '#trabajos' },
  { texto: 'Contacto', href: '#contacto' },
] as const;

async function simularSinPopover(page: Page, opciones?: { inyectarHuerfano?: boolean }) {
  let panelesSinPopover = 0;
  let supportsCambiados = 0;

  await page.addInitScript(() => {
    for (const prop of ['popover', 'showPopover', 'hidePopover', 'togglePopover'] as const) {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>)[prop];
    }
  });

  await page.route('**/*', async (ruta) => {
    const url = ruta.request().url();
    if (!url.startsWith('http://localhost:4321/')) {
      await ruta.continue();
      return;
    }

    const respuesta = await ruta.fetch();
    const tipo = respuesta.headers()['content-type'] ?? '';
    const esHtml = tipo.includes('text/html');
    const esCss = tipo.includes('text/css') || url.endsWith('.css');

    if (!esHtml && !esCss) {
      await ruta.fulfill({ response: respuesta });
      return;
    }

    let cuerpo = await respuesta.text();

    if (esHtml) {
      const patronPopover = /\s+popover(?:="")?(?=[\s>/])/g;
      const hallados = cuerpo.match(patronPopover);
      if (hallados) {
        panelesSinPopover += hallados.length;
        cuerpo = cuerpo.replace(patronPopover, '');
      }
      if (opciones?.inyectarHuerfano) {
        cuerpo = cuerpo.replace(
          '<body>',
          '<body><button type="button" popovertarget="no-existe">Huérfano</button>',
        );
      }
    }

    const patronSupports = /not\s*\(?\s*selector\(\s*:popover-open\s*\)\s*\)?/g;
    const supportsHallados = cuerpo.match(patronSupports);
    if (supportsHallados) {
      supportsCambiados += supportsHallados.length;
      cuerpo = cuerpo.replace(patronSupports, '(display:block)');
    }

    await ruta.fulfill({
      response: respuesta,
      headers: { ...respuesta.headers(), 'cache-control': 'no-store' },
      body: cuerpo,
    });
  });

  return {
    verificar() {
      expect(panelesSinPopover, 'paneles sin popover en el HTML').toBe(1);
      expect(supportsCambiados, 'reglas @supports modificadas').toBeGreaterThanOrEqual(1);
      panelesSinPopover = 0;
      supportsCambiados = 0;
    },
  };
}

// La ruta de simularSinPopover puede seguir atendiendo peticiones cuando la prueba ya terminó.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('C1. Sin popover, el menú carga oculto sin desborde ni errores a 360 y 1440 px', async ({
  page,
}) => {
  const erroresConsola: string[] = [];
  const erroresPagina: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      erroresConsola.push(msg.text());
    }
  });
  page.on('pageerror', (err) => erroresPagina.push(err.message));

  const simulacion = await simularSinPopover(page);

  for (const ancho of [360, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    simulacion.verificar();

    await expect(page.locator('#menu-principal'), `menú oculto a ${ancho}px`).toBeHidden();
    await expect(page.locator('.menu-boton')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#menu-principal')).not.toHaveAttribute('popover');

    const sinDesborde = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(sinDesborde, `sin desborde a ${ancho}px`).toBe(true);
  }

  expect(erroresConsola, 'errores en consola').toEqual([]);
  expect(erroresPagina, 'errores de página').toEqual([]);
});

test('C2 y C3. El menú abre sus enlaces por encima de la página y cabe en la ventana', async ({ page }) => {
  const simulacion = await simularSinPopover(page);
  const menu = page.locator('#menu-principal');
  const caja = () =>
    menu.evaluate((el) => {
      const { top, left, bottom, right } = el.getBoundingClientRect();
      return { top, left, bottom, right, alto: innerHeight, ancho: innerWidth, desborda: el.scrollHeight > el.clientHeight };
    });
  const alFrente = (enlace: Locator) =>
    enlace.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.top + r.height / 2, r.top + 8].every((y) => {
        const punto = document.elementFromPoint(r.left + r.width / 2, y);
        return punto !== null && el.contains(punto);
      });
    });

  // En 180 px de alto el menú no cabe entero: se desplaza por dentro.
  for (const alto of [900, 180]) {
    await page.setViewportSize({ width: 360, height: alto });
    await page.goto('/');
    simulacion.verificar();
    await page.getByRole('button', { name: 'Menú' }).click();
    await expect(menu).toBeVisible();

    const m = await caja();
    expect(m.top).toBeGreaterThanOrEqual(0);
    expect(m.left).toBeGreaterThanOrEqual(0);
    expect(m.bottom).toBeLessThanOrEqual(m.alto);
    expect(m.right).toBeLessThanOrEqual(m.ancho);
    expect(m.desborda, `desplazamiento interno a ${alto}px`).toBe(alto === 180);

    const enlaces = menu.locator('a');
    await expect(enlaces).toHaveCount(ENLACES_MENU.length);
    for (const [i, { texto, href }] of ENLACES_MENU.entries()) {
      const enlace = enlaces.nth(i);
      await expect(enlace).toHaveText(texto);
      await expect(enlace).toHaveAttribute('href', href);
      await enlace.scrollIntoViewIfNeeded();
      expect(await alFrente(enlace), `${texto} al frente a ${alto}px`).toBe(true);
    }
  }

  // Abierto, sigue a la vista aunque la portada se vaya.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const escena = document.querySelector('.escena') as HTMLElement;
    window.scrollTo(0, escena.offsetHeight - window.innerHeight);
  });
  await expect(page.locator('.encabezado')).toHaveCSS('visibility', 'hidden');
  await expect(menu).toBeVisible();
  expect(await alFrente(menu.locator('a').first()), 'al frente al bajar en la escena').toBe(true);
});

test('C4, C5, C6 y C7. Foco, aria-expanded, Escape, clic fuera y dentro, y volver a abrir', async ({ page }) => {
  const simulacion = await simularSinPopover(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  simulacion.verificar();

  const verPlanes = page.locator('.portada__planes');
  await verPlanes.focus();
  await page.keyboard.press('Escape');
  await expect(verPlanes, 'Escape sin panel abierto no mueve el foco').toBeFocused();

  const boton = page.locator('.menu-boton');
  const menu = page.locator('#menu-principal');
  const abrir = async () => {
    await boton.click();
    await expect(menu).toBeVisible();
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    await expect(menu.locator('a').first()).toBeFocused();
  };
  const cerrado = async () => {
    await expect(menu).toBeHidden();
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
  };

  // C7: otra tecla (Tab) no cierra el panel. C4: Escape devuelve el foco.
  await abrir();
  await page.keyboard.press('Tab');
  await expect(menu, 'Tab dentro del panel no lo cierra').toBeVisible();
  await expect(menu.locator('a').nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await cerrado();
  await expect(boton).toBeFocused();

  // C5 y C6: su propio botón lo cierra, no lo reabre, y se puede volver a abrir.
  // El menú lo tapa: se llega a él con el teclado o con un lector de pantalla.
  await abrir();
  await boton.press('Enter');
  await cerrado();
  await abrir();

  // C5: tocar dentro, en una zona que no es enlace, no lo cierra.
  await menu.click({ position: { x: 4, y: 4 } });
  await expect(menu).toBeVisible();

  // C4: Escape tras desplazar devuelve el foco sin mover la página.
  const bajar = () =>
    page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight - innerHeight, behavior: 'instant' });
      return window.scrollY;
    });
  const abajo = await bajar();
  expect(abajo).toBeGreaterThan(2000);
  await page.keyboard.press('Escape');
  await cerrado();
  await expect(boton).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(abajo);

  // C5: tocar fuera tras desplazar lo cierra sin devolver el foco ni mover la página.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await abrir();
  // Se mide otra vez: arriba pudo entrar la portada realista, que alarga la página.
  const otraVezAbajo = await bajar();
  await page.evaluate(() => {
    // Un toque que termina fuera sin mousedown posterior (por ejemplo, un arrastre).
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  await cerrado();
  await expect(boton).not.toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(otraVezAbajo);
});

test('C8. Escoger un enlace del menú lo cierra y lleva a la sección sin devolver foco ni scroll', async ({
  page,
}) => {
  const erroresConsola: string[] = [];
  const erroresPagina: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      erroresConsola.push(msg.text());
    }
  });
  page.on('pageerror', (err) => erroresPagina.push(err.message));

  const simulacion = await simularSinPopover(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  simulacion.verificar();

  const botonMenu = page.getByRole('button', { name: 'Menú' });
  const menu = page.locator('#menu-principal');

  await botonMenu.click();
  await expect(menu).toBeVisible();
  await expect(botonMenu).toHaveAttribute('aria-expanded', 'true');
  await expect(menu.locator('a').first()).toBeFocused();

  await menu.getByRole('link', { name: 'Contacto' }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator('.menu-boton')).toHaveAttribute('aria-expanded', 'false');
  await expect(page).toHaveURL(/#contacto$/);
  await expect(page.locator('#titulo-contacto')).toBeInViewport();
  await expect(page.locator('.menu-boton')).not.toBeFocused();
  expect(
    await page.evaluate(() => document.activeElement?.closest('.menu-boton') !== null),
  ).toBe(false);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500);

  expect(erroresConsola).toEqual([]);
  expect(erroresPagina).toEqual([]);
});

test('C9. Con popover nativo el respaldo no actúa y el menú se cierra al escoger un enlace', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');

  const paneles = page.locator('[popover]');
  await expect(paneles).toHaveCount(1);

  const enBody = await page.evaluate(() =>
    [...document.querySelectorAll('[popover]')].some((el) => el.parentElement === document.body),
  );
  expect(enBody, 'los paneles no se mueven a body').toBe(false);

  const botonesConAria = await page.evaluate(() =>
    [...document.querySelectorAll('[popovertarget]')].some((b) => b.hasAttribute('aria-expanded')),
  );
  expect(botonesConAria, 'ningún botón tiene aria-expanded').toBe(false);

  const botonMenu = page.getByRole('button', { name: 'Menú' });
  const menu = page.locator('#menu-principal');
  await botonMenu.click();
  await expect(menu).toBeVisible();
  await expect(menu).not.toHaveAttribute('data-abierto');
  await expect(botonMenu).not.toHaveAttribute('aria-expanded');
  await menu.getByRole('link', { name: 'Planes' }).click();
  await expect(menu).toBeHidden();
});

test('C10. axe no reporta violaciones sin popover con el menú abierto a 360 px', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const simulacion = await simularSinPopover(page);

  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto('/');
  simulacion.verificar();

  await page.getByRole('button', { name: 'Menú' }).click();
  await expect(page.locator('#menu-principal')).toBeVisible();
  const axeMenu = await new AxeBuilder({ page }).analyze();
  expect(axeMenu.violations, 'violaciones con menú abierto a 360 px').toEqual([]);
});

test('Un botón con popovertarget inexistente no impide abrir el menú', async ({ page }) => {
  const erroresPagina: string[] = [];
  page.on('pageerror', (err) => erroresPagina.push(err.message));

  const simulacion = await simularSinPopover(page, { inyectarHuerfano: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  simulacion.verificar();

  await expect(page.locator('[popovertarget="no-existe"]')).toHaveCount(1);
  await expect(page.locator('[popovertarget="no-existe"]')).not.toHaveAttribute('aria-expanded');

  await page.locator('.menu-boton').click();
  await expect(page.locator('#menu-principal')).toBeVisible();
  await expect(page.locator('.menu-boton')).toHaveAttribute('aria-expanded', 'true');
  expect(erroresPagina).toEqual([]);
});
