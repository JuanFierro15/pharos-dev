import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Pruebas del respaldo de popover para navegadores sin la API nativa
// (Safari 16, Firefox 115) y verificación de no interferencia donde sí existe.

const EXTERNOS = [/^https:\/\/wa\.me\//];

const PAGINA_VACIA = {
  status: 200,
  contentType: 'text/html',
  body: '<!doctype html><html><body></body></html>',
};

const SELECTORES_WHATSAPP = [
  {
    id: 'whatsapp-portada',
    plan: null,
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y quiero saber más.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y quiero saber más.',
  },
  {
    id: 'whatsapp-faro',
    plan: 'Faro',
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y me interesa el plan Faro.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y me interesa el plan Faro.',
  },
  {
    id: 'whatsapp-agora',
    plan: 'Ágora',
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y me interesa el plan Ágora.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y me interesa el plan Ágora.',
  },
  {
    id: 'whatsapp-kairos',
    plan: 'Kairós',
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y quiero pedir cupo en Kairós.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y quiero pedir cupo en Kairós.',
  },
  {
    id: 'whatsapp-hermes',
    plan: 'Hermes',
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y me interesa el plan Hermes.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y me interesa el plan Hermes.',
  },
  {
    id: 'whatsapp-dedalo',
    plan: 'Dédalo',
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y me interesa el plan Dédalo.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y me interesa el plan Dédalo.',
  },
  {
    id: 'whatsapp-atenea',
    plan: 'Atenea',
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y me interesa el plan Atenea.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y me interesa el plan Atenea.',
  },
  {
    id: 'whatsapp-argos',
    plan: 'Argos',
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y me interesa el plan Argos.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y me interesa el plan Argos.',
  },
  {
    id: 'whatsapp-contacto',
    plan: null,
    saludoJuan: 'Hola, Juan. Vi la página de Pharos Dev y quiero saber más.',
    saludoMiguel: 'Hola, Miguel. Vi la página de Pharos Dev y quiero saber más.',
  },
] as const;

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
      expect(panelesSinPopover, 'paneles sin popover en el HTML').toBe(10);
      expect(supportsCambiados, 'reglas @supports modificadas').toBeGreaterThanOrEqual(2);
      panelesSinPopover = 0;
      supportsCambiados = 0;
    },
  };
}

test.beforeEach(async ({ context }) => {
  for (const patron of EXTERNOS) {
    await context.route(patron, (ruta) => ruta.fulfill(PAGINA_VACIA));
  }
});

// La ruta de simularSinPopover puede seguir atendiendo peticiones cuando la prueba ya terminó.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('C1. Sin popover, los diez paneles cargan ocultos sin desborde ni errores a 360 y 1440 px', async ({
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
    for (const selector of SELECTORES_WHATSAPP) {
      const panel = page.locator(`#${selector.id}`);
      await expect(panel, `${selector.id} oculto a ${ancho}px`).toBeHidden();
      await expect(panel).not.toHaveAttribute('popover');
      await expect(page.locator(`[popovertarget="${selector.id}"]`)).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    }

    const sinDesborde = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(sinDesborde, `sin desborde a ${ancho}px`).toBe(true);
  }

  expect(erroresConsola, 'errores en consola').toEqual([]);
  expect(erroresPagina, 'errores de página').toEqual([]);
});

test('C2 y C3. Los nueve selectores y el menú abren sus enlaces por encima de la página y caben en la ventana', async ({
  page,
}) => {
  const simulacion = await simularSinPopover(page);

  for (const ancho of [360, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    simulacion.verificar();

    if (ancho === 360) {
      const botonMenu = page.getByRole('button', { name: 'Menú' });
      await botonMenu.click();
      const menu = page.locator('#menu-principal');
      await expect(menu).toBeVisible();

      const cajaMenu = await menu.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          top: r.top,
          left: r.left,
          bottom: r.bottom,
          right: r.right,
          alto: window.innerHeight,
          ancho: window.innerWidth,
        };
      });
      expect(cajaMenu.top).toBeGreaterThanOrEqual(0);
      expect(cajaMenu.left).toBeGreaterThanOrEqual(0);
      expect(cajaMenu.bottom).toBeLessThanOrEqual(cajaMenu.alto);
      expect(cajaMenu.right).toBeLessThanOrEqual(cajaMenu.ancho);

      const enlaces = menu.locator('a');
      await expect(enlaces).toHaveCount(ENLACES_MENU.length);
      for (let i = 0; i < ENLACES_MENU.length; i++) {
        const enlace = enlaces.nth(i);
        await expect(enlace).toHaveText(ENLACES_MENU[i].texto);
        await expect(enlace).toHaveAttribute('href', ENLACES_MENU[i].href);
        const encima = await enlace.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const enCentro = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          const enArriba = document.elementFromPoint(r.left + r.width / 2, r.top + 8);
          return (
            enCentro !== null &&
            (enCentro === el || el.contains(enCentro)) &&
            enArriba !== null &&
            (enArriba === el || el.contains(enArriba))
          );
        });
        expect(encima, `enlace ${ENLACES_MENU[i].texto} visible al frente`).toBe(true);
      }

      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
    }

    for (const selector of SELECTORES_WHATSAPP) {
      const boton = page.locator(`[popovertarget="${selector.id}"]`);
      const panel = page.locator(`#${selector.id}`);

      await boton.click();
      await expect(panel, `${selector.id} visible a ${ancho}px`).toBeVisible();

      if (selector.plan) {
        await expect(boton).toContainText(selector.plan);
      }

      const cajaPanel = await panel.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          top: r.top,
          left: r.left,
          bottom: r.bottom,
          right: r.right,
          alto: window.innerHeight,
          ancho: window.innerWidth,
        };
      });
      expect(cajaPanel.top, `${selector.id} top a ${ancho}px`).toBeGreaterThanOrEqual(0);
      expect(cajaPanel.left, `${selector.id} left a ${ancho}px`).toBeGreaterThanOrEqual(0);
      expect(cajaPanel.bottom, `${selector.id} bottom a ${ancho}px`).toBeLessThanOrEqual(
        cajaPanel.alto,
      );
      expect(cajaPanel.right, `${selector.id} right a ${ancho}px`).toBeLessThanOrEqual(
        cajaPanel.ancho,
      );

      const juan = panel.locator('a[data-persona="juan"]');
      const miguel = panel.locator('a[data-persona="miguel"]');
      await expect(juan).toHaveAttribute(
        'href',
        `https://wa.me/573107740572?text=${encodeURIComponent(selector.saludoJuan)}`,
      );
      await expect(miguel).toHaveAttribute(
        'href',
        `https://wa.me/573203648491?text=${encodeURIComponent(selector.saludoMiguel)}`,
      );

      for (const [nombre, enlace] of [
        ['Juan', juan],
        ['Miguel', miguel],
      ] as const) {
        await expect(enlace).toHaveAttribute('target', '_blank');
        await expect(enlace).toHaveAttribute('rel', 'noopener');
        const encima = await enlace.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const enPunto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return enPunto !== null && (enPunto === el || el.contains(enPunto));
        });
        expect(encima, `${nombre} en ${selector.id} visible al frente a ${ancho}px`).toBe(true);
      }

      await page.keyboard.press('Escape');
      await expect(panel, `${selector.id} cerrado a ${ancho}px`).toBeHidden();
    }
  }

  // En celular bajo (360x568), whatsapp-portada solapa la portada (.escena__cel--texto, z-index: 1).
  await page.setViewportSize({ width: 360, height: 568 });
  await page.goto('/');
  simulacion.verificar();
  await page.locator('[popovertarget="whatsapp-portada"]').click();
  const portadaCelBajo = page.locator('#whatsapp-portada');
  await expect(portadaCelBajo).toBeVisible();
  const encimaPortada = await portadaCelBajo.locator('.eleccion__titulo').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const enPunto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return enPunto !== null && (enPunto === el || el.contains(enPunto));
  });
  expect(encimaPortada, 'whatsapp-portada queda por encima de .escena__cel--texto').toBe(true);

  // En ventana muy baja (360x180), ambos paneles caben en la ventana y permiten llegar al último enlace.
  await page.setViewportSize({ width: 360, height: 180 });
  await page.goto('/');
  simulacion.verificar();

  await page.getByRole('button', { name: 'Menú' }).click();
  const menuBajo = page.locator('#menu-principal');
  await expect(menuBajo).toBeVisible();
  const cajaMenuBajo = await menuBajo.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      top: r.top,
      bottom: r.bottom,
      alto: window.innerHeight,
      desbordaInterno: el.scrollHeight > el.clientHeight,
    };
  });
  expect(cajaMenuBajo.top).toBeGreaterThanOrEqual(0);
  expect(cajaMenuBajo.bottom).toBeLessThanOrEqual(cajaMenuBajo.alto);
  expect(cajaMenuBajo.desbordaInterno).toBe(true);
  const ultimoEnlaceMenu = menuBajo.locator('a').last();
  await ultimoEnlaceMenu.scrollIntoViewIfNeeded();
  const ultimoMenuVisible = await ultimoEnlaceMenu.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const enPunto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return (
      r.top >= 0 &&
      r.bottom <= window.innerHeight &&
      enPunto !== null &&
      (enPunto === el || el.contains(enPunto))
    );
  });
  expect(ultimoMenuVisible, 'último enlace del menú accesible tras desplazar').toBe(true);
  await page.keyboard.press('Escape');

  await page.locator('[popovertarget="whatsapp-portada"]').click();
  const portadaBajo = page.locator('#whatsapp-portada');
  await expect(portadaBajo).toBeVisible();
  const cajaPortadaBajo = await portadaBajo.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      top: r.top,
      bottom: r.bottom,
      alto: window.innerHeight,
      desbordaInterno: el.scrollHeight > el.clientHeight,
    };
  });
  expect(cajaPortadaBajo.top).toBeGreaterThanOrEqual(0);
  expect(cajaPortadaBajo.bottom).toBeLessThanOrEqual(cajaPortadaBajo.alto);
  expect(cajaPortadaBajo.desbordaInterno).toBe(true);
  const ultimoEnlacePortada = portadaBajo.locator('a').last();
  await ultimoEnlacePortada.scrollIntoViewIfNeeded();
  const ultimoPortadaVisible = await ultimoEnlacePortada.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const enPunto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return (
      r.top >= 0 &&
      r.bottom <= window.innerHeight &&
      enPunto !== null &&
      (enPunto === el || el.contains(enPunto))
    );
  });
  expect(ultimoPortadaVisible, 'último enlace del selector accesible tras desplazar').toBe(true);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => {
    const escena = document.querySelector('.escena') as HTMLElement;
    window.scrollTo(0, escena.offsetHeight - window.innerHeight);
  });
  await expect(page.locator('.escena__cel--texto')).toHaveCSS('visibility', 'hidden');
  await expect(portadaBajo).toBeVisible();
  const sigueEncima = await portadaBajo.locator('a[data-persona="juan"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const enPunto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return enPunto !== null && (enPunto === el || el.contains(enPunto));
  });
  expect(sigueEncima, 'whatsapp-portada sigue visible al frente al bajar en la escena').toBe(true);
});

test('C4, C5, C6 y C7. Foco, aria-expanded, Escape, clic fuera/dentro, botón abierto y cambio entre paneles', async ({
  page,
  context,
}) => {
  const simulacion = await simularSinPopover(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  simulacion.verificar();

  const verPlanes = page.locator('.portada__planes');
  await verPlanes.focus();
  await expect(verPlanes).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(verPlanes, 'Escape sin panel abierto no mueve el foco').toBeFocused();

  const botonFaro = page.locator('[popovertarget="whatsapp-faro"]');
  const panelFaro = page.locator('#whatsapp-faro');
  const botonAgora = page.locator('[popovertarget="whatsapp-agora"]');
  const panelAgora = page.locator('#whatsapp-agora');

  // C7 al abrir, otra tecla (Tab) no cierra el panel, y C4 con Escape.
  await botonFaro.click();
  await expect(panelFaro).toBeVisible();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'true');
  await expect(panelFaro.locator('a').first()).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(panelFaro, 'Tab dentro del panel no lo cierra').toBeVisible();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'true');
  await expect(panelFaro.locator('a').nth(1)).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(panelFaro).toBeHidden();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'false');
  await expect(botonFaro).toBeFocused();

  // C6: abrir, cerrar con su botón y volver a abrir el mismo panel.
  await botonFaro.click();
  await expect(panelFaro).toBeVisible();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'true');

  // C5: tocar en el botón del panel abierto (incluso en su span interno) lo cierra y no lo reabre.
  await botonFaro.locator('span').click();
  await expect(panelFaro).toBeHidden();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'false');

  await botonFaro.click();
  await expect(panelFaro).toBeVisible();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'true');

  // C5: tocar dentro en una zona que no es enlace no lo cierra.
  await panelFaro.locator('.eleccion__titulo').click();
  await expect(panelFaro).toBeVisible();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'true');

  // Los enlaces de WhatsApp no cierran el panel.
  const [nueva] = await Promise.all([
    context.waitForEvent('page'),
    panelFaro.locator('a[data-persona="juan"]').click(),
  ]);
  await nueva.waitForLoadState();
  await nueva.close();
  await expect(panelFaro).toBeVisible();

  // C5: tocar fuera del panel tras desplazar la página lo cierra sin devolver el foco ni mover el scroll.
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight - window.innerHeight,
      behavior: 'instant',
    });
  });
  const scrollAntes = await page.evaluate(() => window.scrollY);
  expect(scrollAntes).toBeGreaterThan(2000);
  await page.mouse.click(20, 20);
  await expect(panelFaro).toBeHidden();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'false');
  await expect(botonFaro).not.toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollAntes);

  // C6: abrir A y luego B deja abierto solo B; Escape devuelve el foco al botón de B.
  await botonFaro.click();
  await expect(panelFaro).toBeVisible();
  await botonAgora.click();
  await expect(panelFaro).toBeHidden();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'false');
  await expect(panelAgora).toBeVisible();
  await expect(botonAgora).toHaveAttribute('aria-expanded', 'true');
  await expect(panelAgora.locator('a').first()).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(panelAgora).toBeHidden();
  await expect(botonAgora).toHaveAttribute('aria-expanded', 'false');
  await expect(botonAgora).toBeFocused();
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
  await expect(paneles).toHaveCount(10);

  const enBody = await page.evaluate(() =>
    [...document.querySelectorAll('[popover]')].some((el) => el.parentElement === document.body),
  );
  expect(enBody, 'los paneles no se mueven a body').toBe(false);

  const botonesConAria = await page.evaluate(() =>
    [...document.querySelectorAll('[popovertarget]')].some((b) => b.hasAttribute('aria-expanded')),
  );
  expect(botonesConAria, 'ningún botón tiene aria-expanded').toBe(false);

  const botonFaro = page.locator('[popovertarget="whatsapp-faro"]');
  const panelFaro = page.locator('#whatsapp-faro');
  await botonFaro.click();
  await expect(panelFaro).toBeVisible();
  await expect(panelFaro).not.toHaveAttribute('data-abierto');
  await expect(botonFaro).not.toHaveAttribute('aria-expanded');
  await page.keyboard.press('Escape');
  await expect(panelFaro).toBeHidden();

  await page.evaluate(() => window.scrollTo(0, 0));
  const botonMenu = page.getByRole('button', { name: 'Menú' });
  const menu = page.locator('#menu-principal');
  await botonMenu.click();
  await expect(menu).toBeVisible();
  await expect(menu).not.toHaveAttribute('data-abierto');
  await expect(botonMenu).not.toHaveAttribute('aria-expanded');
  await menu.getByRole('link', { name: 'Planes' }).click();
  await expect(menu).toBeHidden();
});

test('C10. axe no reporta violaciones sin popover con menú abierto a 360 px y selector abierto a 360 y 1440 px', async ({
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
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu-principal')).toBeHidden();

  for (const ancho of [360, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    simulacion.verificar();

    await page.locator('[popovertarget="whatsapp-faro"]').click();
    await expect(page.locator('#whatsapp-faro')).toBeVisible();
    const axeSelector = await new AxeBuilder({ page }).analyze();
    expect(axeSelector.violations, `violaciones con selector abierto a ${ancho} px`).toEqual([]);
  }
});

test('Un botón con popovertarget inexistente no impide abrir los demás paneles', async ({ page }) => {
  const erroresPagina: string[] = [];
  page.on('pageerror', (err) => erroresPagina.push(err.message));

  const simulacion = await simularSinPopover(page, { inyectarHuerfano: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  simulacion.verificar();

  await expect(page.locator('[popovertarget="no-existe"]')).toHaveCount(1);
  await expect(page.locator('[popovertarget="no-existe"]')).not.toHaveAttribute('aria-expanded');

  await page.locator('[popovertarget="whatsapp-faro"]').click();
  await expect(page.locator('#whatsapp-faro')).toBeVisible();
  await expect(page.locator('[popovertarget="whatsapp-faro"]')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(erroresPagina).toEqual([]);
});

test('C5. pointerdown fuera sin mousedown cierra el panel sin enfocar su botón', async ({
  page,
}) => {
  const simulacion = await simularSinPopover(page);
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto('/');
  simulacion.verificar();

  const boton = page.locator('[popovertarget="whatsapp-portada"]');
  const panel = page.locator('#whatsapp-portada');

  await boton.click();
  await expect(panel).toBeVisible();
  await expect(panel.locator('a').first()).toBeFocused();

  // Simula un toque que termina fuera sin mousedown posterior (ej. arrastre táctil).
  await page.evaluate(() => {
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });

  await expect(panel).toBeHidden();
  await expect(boton).toHaveAttribute('aria-expanded', 'false');
  await expect(boton).not.toBeFocused();
});

test('C4. Escape tras desplazar devuelve el foco al botón sin mover el scroll', async ({
  page,
}) => {
  const simulacion = await simularSinPopover(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  simulacion.verificar();

  const botonFaro = page.locator('[popovertarget="whatsapp-faro"]');
  const panelFaro = page.locator('#whatsapp-faro');

  await botonFaro.click();
  await expect(panelFaro).toBeVisible();

  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight - window.innerHeight,
      behavior: 'instant',
    });
  });
  const scrollAntes = await page.evaluate(() => window.scrollY);
  expect(scrollAntes).toBeGreaterThan(2000);

  await page.keyboard.press('Escape');
  await expect(panelFaro).toBeHidden();
  await expect(botonFaro).toHaveAttribute('aria-expanded', 'false');
  await expect(botonFaro).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollAntes);
});
