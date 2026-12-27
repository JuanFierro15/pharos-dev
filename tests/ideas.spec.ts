import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Ideas de diseño del plan Faro: imágenes que se amplían, no páginas que se
// navegan.

const IDEAS = [
  { id: 'la-portada', nombre: 'La portada' },
  { id: 'penumbra', nombre: 'Penumbra' },
  { id: 'palo-de-totumo', nombre: 'El palo de totumo' },
  { id: 'kilometro-0', nombre: 'Kilómetro 0' },
];

const boton = (page: Page, nombre: string) =>
  page.getByRole('button', { name: `Ampliar la idea ${nombre}`, exact: true });

function completasPedidas(page: Page): string[] {
  const pedidas: string[] = [];
  page.on('request', (peticion) => {
    if (/-completa\./.test(peticion.url())) pedidas.push(peticion.url());
  });
  return pedidas;
}

async function cargada(page: Page, selector: string) {
  await expect
    .poll(() =>
      page
        .locator(selector)
        .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
    )
    .toBe(true);
}

test('I1. Las cuatro ideas dicen que son imágenes de negocios ficticios y no llevan enlaces', async ({
  page,
}) => {
  await page.goto('/');
  const ideas = page.locator('.ideas');
  await expect(ideas.locator('.ideas__texto')).toHaveText(
    'En el plan Faro te mostramos dos direcciones de diseño y tú escoges una. Estas las dibujamos para dos negocios ficticios, con fotos de referencia: son imágenes, no páginas en línea.',
  );
  await expect(ideas.locator('figure')).toHaveCount(IDEAS.length);
  await expect(ideas.locator('.idea__nombre')).toHaveText(IDEAS.map(({ nombre }) => nombre));
  await expect(ideas.getByRole('link')).toHaveCount(0);
  await expect(page.locator('dialog.visor a')).toHaveCount(0);
  for (const { nombre } of IDEAS) await expect(boton(page, nombre)).toHaveCount(1);
});

for (const [ancho, alto] of [
  [1440, 900],
  [390, 844],
]) {
  test(`I2. A ${ancho} px cada idea se abre con su imagen completa y solo se descarga al abrirla`, async ({
    page,
  }) => {
    // Sin la animación de entrada, que mueve la ventana mientras se mide.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: ancho, height: alto });
    const pedidas = completasPedidas(page);
    await page.goto('/');
    await page.locator('.ideas').scrollIntoViewIfNeeded();
    for (const { nombre } of IDEAS) await boton(page, nombre).scrollIntoViewIfNeeded();
    await cargada(page, '[data-abre-idea="idea-kilometro-0"] img');
    expect(pedidas, 'nada completo antes de abrir').toEqual([]);

    const version = ancho < 768 ? 'celular' : 'computador';
    for (const [indice, { id, nombre }] of IDEAS.entries()) {
      await boton(page, nombre).click();
      const ventana = page.getByRole('dialog', { name: nombre, exact: true });
      await expect(ventana).toBeVisible();
      await expect(ventana).toContainText('Idea en imagen de un negocio ficticio');
      await cargada(page, `#idea-${id} img`);
      expect(pedidas, 'una sola imagen por idea').toHaveLength(indice + 1);
      expect(pedidas[indice]).toContain(`${id}-${version}-completa.`);

      const caja = (await ventana.boundingBox())!;
      expect(caja.x).toBeGreaterThanOrEqual(0);
      expect(caja.x + caja.width).toBeLessThanOrEqual(ancho);
      expect(caja.y + caja.height).toBeLessThanOrEqual(alto);
      await ventana.getByRole('button', { name: 'Cerrar' }).click();
      await expect(ventana).toBeHidden();
    }
  });
}

for (const [ancho, alto] of [
  [390, 844],
  [1440, 900],
]) {
  test(`I6. A ${ancho} px la primera carga no pide ninguna imagen de ideas ni de trabajos`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    const imagenes: string[] = [];
    page.on('request', (peticion) => {
      if (peticion.resourceType() === 'image') imagenes.push(peticion.url());
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    expect(imagenes.length, 'la portada sí carga').toBeGreaterThan(0);
    expect(
      imagenes.filter((url) =>
        /la-portada|penumbra|totumo|kilometro|bahareque|sportify|convite/.test(url),
      ),
    ).toEqual([]);
  });
}

test('I7. Al bajar por las ideas, ningún título fijo de los planes queda encima ni detrás', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const cruces = await page.evaluate(async () => {
    const ideas = document.querySelector('.ideas')!;
    const titulos = [...document.querySelectorAll('.grupo__titulo')];
    const inicio = ideas.getBoundingClientRect().top + scrollY - innerHeight;
    const fin = ideas.getBoundingClientRect().bottom + scrollY;
    const encontrados: string[] = [];
    for (let y = inicio; y <= fin; y += 60) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((listo) => requestAnimationFrame(listo));
      const caja = ideas.getBoundingClientRect();
      for (const titulo of titulos) {
        const t = titulo.getBoundingClientRect();
        if (t.bottom > caja.top && t.top < caja.bottom) {
          encontrados.push(`${titulo.textContent?.trim()} a ${Math.round(y)}px`);
        }
      }
    }
    return encontrados;
  });
  expect(cruces).toEqual([]);
});

for (const ancho of [360, 768, 1440]) {
  test(`I8. A ${ancho} px las cuatro ideas miden lo mismo y van alineadas de a dos`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    const cajas = await page.locator('.idea__abrir').evaluateAll((nodos) =>
      nodos.map((nodo) => {
        const { x, y, width, height } = nodo.getBoundingClientRect();
        return { x, y, width, height };
      }),
    );
    expect(cajas).toHaveLength(4);
    for (const caja of cajas) {
      expect(Math.abs(caja.width - cajas[0].width)).toBeLessThan(1);
      expect(Math.abs(caja.height - cajas[0].height)).toBeLessThan(1);
    }
    expect(Math.abs(cajas[0].y - cajas[1].y)).toBeLessThan(1);
    expect(Math.abs(cajas[2].y - cajas[3].y)).toBeLessThan(1);
    expect(Math.abs(cajas[0].x - cajas[2].x)).toBeLessThan(1);
    expect(Math.abs(cajas[1].x - cajas[3].x)).toBeLessThan(1);
  });
}

test('I3. Con teclado: se abre, se recorre, se cierra con Esc y el foco vuelve a su botón', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  // La segunda y la última, y dos veces cada una.
  for (const { id, nombre } of [IDEAS[1], IDEAS[3], IDEAS[1], IDEAS[3]]) {
    await boton(page, nombre).focus();
    await page.keyboard.press('Enter');
    const ventana = page.locator(`#idea-${id}`);
    await expect(ventana).toBeVisible();
    await cargada(page, `#idea-${id} img`);
    const lienzo = ventana.locator('.visor__lienzo');
    expect(await lienzo.evaluate((nodo) => nodo.scrollTop), 'abre desde arriba').toBe(0);

    await expect(ventana.getByRole('button', { name: 'Cerrar' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(lienzo).toBeFocused();
    await page.keyboard.press('End');
    await expect.poll(() => lienzo.evaluate((nodo) => nodo.scrollTop)).toBeGreaterThan(500);

    await page.keyboard.press('Escape');
    await expect(ventana).toBeHidden();
    await expect(boton(page, nombre)).toBeFocused();
  }
});

test('I9. En un navegador sin <dialog> las ventanas no se ven, no hay errores y nada completo se descarga', async ({
  page,
}) => {
  // Una etiqueta desconocida no trae los estilos ni los métodos de <dialog>.
  await page.route('**/', async (ruta) => {
    const respuesta = await ruta.fetch();
    const html = await respuesta.text();
    await ruta.fulfill({
      response: respuesta,
      body: html.replaceAll('<dialog', '<sin-dialog').replaceAll('</dialog', '</sin-dialog'),
    });
  });
  await page.addInitScript(() => {
    delete (window as { HTMLDialogElement?: unknown }).HTMLDialogElement;
  });
  const errores: string[] = [];
  page.on('pageerror', (error) => errores.push(error.message));
  const pedidas = completasPedidas(page);

  await page.goto('/');
  const ventanas = page.locator('sin-dialog.visor');
  await expect(ventanas).toHaveCount(IDEAS.length);
  for (const { nombre } of IDEAS) {
    await boton(page, nombre).click();
    await expect(boton(page, nombre)).toBeVisible();
  }
  for (const ventana of await ventanas.all()) await expect(ventana).toBeHidden();
  expect(errores).toEqual([]);
  expect(pedidas).toEqual([]);
});

test('I4. Un clic en el fondo cierra la ventana, y uno en la imagen no', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await boton(page, 'La portada').click();
  const ventana = page.locator('#idea-la-portada');
  await cargada(page, '#idea-la-portada img');
  const desplazamiento = await page.evaluate(() => scrollY);
  await page.mouse.move(720, 450);
  await page.mouse.click(720, 450);
  await expect(ventana).toBeVisible();

  // La página de atrás no se mueve mientras la ventana está abierta.
  await page.mouse.move(10, 450);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => scrollY)).toBe(desplazamiento);

  await page.mouse.click(10, 450);
  await expect(ventana).toBeHidden();
});

for (const ancho of [360, 768, 1440]) {
  test(`I5. A ${ancho} px las ideas se ven nítidas, sin saltos ni desborde, y axe no encuentra fallas`, async ({
    browser,
  }) => {
    const contexto = await browser.newContext({
      viewport: { width: ancho, height: 900 },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    try {
      const page = await contexto.newPage();
      await page.goto('/');
      const ideas = page.locator('.ideas');
      const altoAntes = await ideas.evaluate((nodo: HTMLElement) => nodo.offsetHeight);

      for (const { id } of IDEAS) {
        const selector = `[data-abre-idea="idea-${id}"] img`;
        const imagen = page.locator(selector);
        await expect(imagen).toHaveAttribute('loading', 'lazy');
        await imagen.scrollIntoViewIfNeeded();
        await cargada(page, selector);
        const medidas = await imagen.evaluate(async (img: HTMLImageElement) => {
          const datos = await (await fetch(img.currentSrc)).blob();
          return {
            ancho: img.clientWidth,
            pixeles: (await createImageBitmap(datos)).width,
            peso: datos.size,
          };
        });
        expect(medidas.pixeles, `${id}: píxeles para una pantalla 2x`).toBeGreaterThanOrEqual(
          Math.floor(medidas.ancho * 2 * 0.98),
        );
        if (ancho === 360) expect(medidas.peso, `${id}: peso en celular`).toBeLessThan(80_000);
      }
      expect(await ideas.evaluate((nodo: HTMLElement) => nodo.offsetHeight)).toBe(altoAntes);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        ancho,
      );

      await boton(page, 'Kilómetro 0').click();
      await cargada(page, '#idea-kilometro-0 img');
      const abierta = await new AxeBuilder({ page }).include('#idea-kilometro-0').analyze();
      expect(abierta.violations).toEqual([]);
      await page.keyboard.press('Escape');
      const cerrada = await new AxeBuilder({ page }).include('.ideas').analyze();
      expect(cerrada.violations).toEqual([]);
    } finally {
      await contexto.close();
    }
  });
}
