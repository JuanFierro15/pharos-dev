import { test, expect, type Page } from '@playwright/test';

// La tarjeta de Nostos que se prueba en la página (issue #80): qué se descarga
// y cuándo, las tres lavadas hasta el premio y todo lo que puede salir mal.

const CELULAR = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const AL_EMPEZAR = 'Lleva 1 de 4. La quinta lavada es gratis.';
const EN_DOS = 'Lleva 2 de 4. La quinta lavada es gratis.';
const AL_COMPLETAR = 'Completó las 4. La quinta lavada es gratis.';

const boton = (page: Page) => page.locator('[data-boton]');
const estado = (page: Page) => page.locator('[data-estado]');
const caja = (page: Page) => page.locator('[data-caja]');
const puestos = (page: Page) => page.locator('.nostos__sellos li.puesto');
const opcion = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });

async function acercarse(page: Page) {
  await page.locator('[data-nostos]').evaluate((nodo) => {
    scrollTo({ top: nodo.getBoundingClientRect().top + scrollY - 60, behavior: 'instant' });
  });
  await expect(page.locator('[data-nostos]')).toHaveClass(/\bcerca\b/);
}

/** Pone un sello y espera a que termine de lavarse solo. */
async function lavar(page: Page, texto: string) {
  await boton(page).click();
  await expect(estado(page)).toHaveText(texto, { timeout: 15_000 });
  await expect(boton(page)).toHaveAttribute('aria-disabled', 'false', { timeout: 15_000 });
}

async function lavarTodo(page: Page, { esperarPremio = true } = {}) {
  for (const texto of [EN_DOS, EN_DOS.replace('2', '3')]) await lavar(page, texto);
  if (esperarPremio) return lavar(page, AL_COMPLETAR);
  await boton(page).click();
  await expect(estado(page)).toHaveText(AL_COMPLETAR, { timeout: 15_000 });
}

test.describe('en el celular', () => {
  test.use(CELULAR);

  for (const escena of ['Moto', 'Carro']) {
    test(`N1. ${escena}: nada al entrar, una foto al acercarse, las capas con el sello y el video al final`, async ({
      page,
    }) => {
      test.slow(); // cuatro lavadas, a unos ocho segundos cada una
      const pedidas: string[] = [];
      page.on('request', (peticion) => {
        if (/escenas/.test(peticion.url())) pedidas.push(new URL(peticion.url()).pathname);
      });
      await page.goto('/', { waitUntil: 'networkidle' });
      expect(pedidas).toEqual([]);

      await acercarse(page);
      await expect.poll(() => pedidas).toEqual(['/escenas/moto/1-4.webp']);
      await opcion(page, escena).check();
      const id = escena.toLowerCase();
      await expect(page.locator(`[data-credito="${id}"]`)).toBeVisible();
      await expect(page.locator('[data-credito]:visible')).toHaveCount(1);
      await expect(page.locator(`[data-credito="${id}"] a`)).toHaveCount(2);

      const foto = page.locator('[data-foto]');
      const vehiculo = { Moto: 'Una moto deportiva', Carro: 'Una camioneta' }[escena];
      await expect(foto).toHaveAttribute('alt', `${vehiculo} cubierta de barro, con la primera parte ya lavada.`);
      await lavar(page, EN_DOS);
      await expect(foto).toHaveAttribute('alt', `${vehiculo} con barro, lavada hasta la mitad.`);
      await expect(page.locator('[data-lienzo]')).toHaveClass(/\bver\b/);
      await lavar(page, EN_DOS.replace('2', '3'));
      await expect(foto).toHaveAttribute('alt', `${vehiculo} casi limpia, con barro en la última parte.`);
      expect(pedidas.filter((ruta) => ruta.endsWith('.mp4')), 'el video, solo al completar').toEqual([]);
      await lavar(page, AL_COMPLETAR);
      await expect(puestos(page)).toHaveCount(5);
      await expect(foto).toHaveAttribute('alt', `${vehiculo} limpia y brillante.`);
      await expect.poll(() => pedidas.some((ruta) => ruta === `/escenas/${id}/premio.mp4`)).toBe(true);

      // Otra tarjeta desde el principio, sin volver a cargar.
      await boton(page).click();
      await expect(estado(page)).toHaveText(AL_EMPEZAR);
      await expect(puestos(page)).toHaveCount(1);
      await lavar(page, EN_DOS);
    });
  }

  test('N2. El dedo baja la página en reposo y solo la detiene mientras lava', async ({ page }) => {
    await page.goto('/');
    await acercarse(page);
    const cdp = await page.context().newCDPSession(page);
    const desliza = async () => {
      const antes = await page.evaluate(() => scrollY);
      const { x, y } = (await caja(page).boundingBox())!;
      const toque = (type: 'touchStart' | 'touchMove' | 'touchEnd', paso: number) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: x + 200, y: y + 260 - paso * 15 }],
        });
      await toque('touchStart', 0);
      for (let paso = 1; paso <= 12; paso++) {
        await toque('touchMove', paso);
        await page.waitForTimeout(16);
      }
      await toque('touchEnd', 12);
      await page.waitForTimeout(300);
      return (await page.evaluate(() => scrollY)) - antes;
    };
    expect(await desliza(), 'en reposo se sigue bajando').toBeGreaterThan(100);
    await expect(estado(page), 'deslizar no pone un sello').toHaveText(AL_EMPEZAR);

    await acercarse(page);
    await boton(page).tap();
    await expect(caja(page)).toHaveClass(/\bactiva\b/, { timeout: 15_000 });
    expect(await desliza(), 'lavando, la página no se mueve').toBe(0);
    await expect(estado(page)).toHaveText(EN_DOS, { timeout: 15_000 });
    expect(await desliza(), 'al terminar se vuelve a bajar').toBeGreaterThan(100);
  });

  for (const [caso, ruta] of [
    ['el código de la escena', /_astro\/escenas\.[^/]*\.js/],
    ['las capas', /\/(sucio|limpio|espuma|mapa|normal)\.webp/],
  ] as const) {
    test(`N3. Si no llegan ${caso}, la tarjeta se completa con fotos fijas`, async ({ page }) => {
      test.slow();
      const errores: string[] = [];
      page.on('pageerror', (error) => errores.push(String(error)));
      await page.route(ruta, (peticion) => peticion.abort());
      await page.goto('/');
      await acercarse(page);
      await lavarTodo(page);
      await expect(page.locator('[data-foto]')).toHaveAttribute('src', '/escenas/moto/premio.webp');
      expect(errores).toEqual([]);
    });
  }

  test('N4. Sin aceleración gráfica la tarjeta también avanza', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
        return /webgl/.test(tipo) ? null : Reflect.apply(original, this, [tipo, ...resto]);
      } as typeof original;
    });
    await page.goto('/');
    await acercarse(page);
    await lavar(page, EN_DOS);
    await expect(page.locator('[data-foto]')).toHaveAttribute('src', '/escenas/moto/1-2.webp');
  });

  test('N11. Si se cae la red, la tarjeta avanza con la última foto que llegó', async ({ page }) => {
    await page.goto('/');
    await acercarse(page);
    const foto = page.locator('[data-foto]');
    const seVe = () => foto.evaluate((nodo: HTMLImageElement) => nodo.complete && nodo.naturalWidth > 0);
    await expect.poll(seVe).toBe(true);
    await page.context().setOffline(true);
    await lavar(page, EN_DOS);
    await expect(foto).toHaveAttribute('src', /\/escenas\/moto\/1-4\.webp$/);
    await expect.poll(seVe).toBe(true);
  });

  test('N5. Cambiar de escena a mitad del lavado empieza otra tarjeta, y un doble toque pone un solo sello', async ({
    page,
  }) => {
    await page.goto('/');
    await acercarse(page);
    await boton(page).click();
    await expect(caja(page)).toHaveClass(/\bactiva\b/, { timeout: 15_000 });
    for (const escena of ['Carro', 'Moto', 'Carro']) await opcion(page, escena).check();
    await expect(estado(page)).toHaveText(AL_EMPEZAR);
    await expect(page.locator('[data-foto]')).toHaveAttribute('src', '/escenas/carro/1-4.webp');
    await boton(page).dblclick();
    await expect(estado(page)).toHaveText(EN_DOS, { timeout: 15_000 });
    await page.waitForTimeout(1000);
    await expect(puestos(page)).toHaveCount(2);
    await expect(estado(page)).toHaveText(EN_DOS);
  });

  test('N10. Cambiar de escena durante el video del premio no tapa el lavado nuevo', async ({ page }) => {
    test.slow();
    // En un equipo lento el video no arranca y queda la foto. Aquí arranca siempre.
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = () => Promise.resolve();
    });
    await page.goto('/');
    await acercarse(page);
    await lavarTodo(page, { esperarPremio: false });
    await expect(page.locator('[data-video]')).toHaveClass(/\bver\b/, { timeout: 15_000 });
    await opcion(page, 'Carro').check();
    await boton(page).click();
    // Desde aquí la caja es del carro: la escena de la moto ya se cerró.
    await caja(page).evaluate((nodo) => {
      new MutationObserver(() => {
        if (nodo.classList.contains('con-premio')) nodo.setAttribute('data-tapada', '');
      }).observe(nodo, { attributeFilter: ['class'] });
    });
    // El temporizador de la moto vence antes de 3 s.
    await page.waitForTimeout(4000);
    await expect(caja(page)).not.toHaveAttribute('data-tapada');
    await expect(estado(page)).toHaveText(EN_DOS, { timeout: 15_000 });
    await expect(caja(page)).not.toHaveClass(/con-premio/);
  });
});

test('N6. Con el teclado se pone el sello, se conserva el foco y se cambia de escena', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await acercarse(page);
  await boton(page).focus();
  await page.keyboard.press('Enter');
  await expect(estado(page)).toHaveText(EN_DOS, { timeout: 15_000 });
  await expect(boton(page)).toBeFocused();
  // También si se enjuaga con el teclado, aunque ese botón se esconda.
  await page.keyboard.press('Enter');
  const pista = page.locator('[data-pista]');
  await expect(pista).toHaveClass(/\bver\b/, { timeout: 15_000 });
  await pista.focus();
  await page.keyboard.press('Enter');
  await expect(boton(page)).toBeFocused();
  await expect(estado(page)).toHaveText(EN_DOS.replace('2', '3'), { timeout: 15_000 });
  // Y si se queda ahí sin tocar nada, cuando la escena termina sola.
  await expect(boton(page)).toHaveAttribute('aria-disabled', 'false');
  await page.keyboard.press('Enter');
  await expect(pista).toHaveClass(/\bver\b/, { timeout: 15_000 });
  await pista.focus();
  await expect(estado(page)).toHaveText(AL_COMPLETAR, { timeout: 15_000 });
  await expect(boton(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(opcion(page, 'Moto')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(opcion(page, 'Carro')).toBeChecked();
  await expect(estado(page)).toHaveText(AL_EMPEZAR);
});

test('N7. Con menos movimiento se completa y no se descarga el video', async ({ page }) => {
  test.slow();
  const videos: string[] = [];
  page.on('request', (peticion) => {
    if (peticion.url().endsWith('.mp4')) videos.push(peticion.url());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await acercarse(page);
  await lavarTodo(page);
  expect(videos.filter((url) => url.includes('/escenas/'))).toEqual([]);
});

test('N8. Sin JavaScript quedan la foto, el crédito, el precio y los dos enlaces', async ({ browser }) => {
  const contexto = await browser.newContext({ ...CELULAR, javaScriptEnabled: false });
  try {
    const page = await contexto.newPage();
    await page.goto('/');
    await expect(page.locator('[data-foto]')).toBeVisible();
    await expect(page.locator('[data-credito="moto"]')).toBeVisible();
    await expect(boton(page)).toBeHidden();
    await expect(page.locator('.nostos__opciones')).toBeHidden();
    await expect(page.locator('.nostos .plan__precio')).toHaveCount(2);
    await expect(page.locator('.nostos .plan__accion a')).toHaveCount(2);
  } finally {
    await contexto.close();
  }
});

for (const ancho of [320, 390, 768, 1024, 1440]) {
  test(`N9. A ${ancho} px la sección cabe y la tarjeta no salta al cambiar el texto`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.goto('/');
    await acercarse(page);
    const alto = async () => (await page.locator('.nostos__tarjeta').boundingBox())!.height;
    const antes = await alto();
    for (const texto of ['Preparando el agua…', 'Sello puesto. Ahora se lava la moto.', AL_COMPLETAR]) {
      await estado(page).evaluate((nodo, nuevo) => (nodo.textContent = nuevo), texto);
      expect(await alto(), texto).toBe(antes);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
