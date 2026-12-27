import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';

// Muestras de los planes (issue #61): lo que se recibe, dibujado junto a cada
// plan principal, y el amanecer que cierra la sección.

const MUESTRAS = [
  { plan: 'faro', pie: 'Barbería Bahareque, nuestro sitio de muestra' },
  { plan: 'agora', pie: 'Ejemplo de una tienda, con productos inventados' },
  { plan: 'kairos', pie: 'Ejemplo de cómo se pedirá una cita' },
  { plan: 'hermes', pie: 'Ejemplo de una conversación con el chatbot' },
  { plan: 'dedalo', pie: 'Ejemplo de un sistema de pedidos' },
  { plan: 'atenea', pie: 'Ejemplo de un tablero, con datos inventados' },
];
const DE_LA_SECCION = /agua|amanecer|fondo-(noche|roca|alba)|tienda-|bahareque/;

const pesos = (texto: string) => Number(texto.replace(/\D/g, ''));

/** Baja por la sección para que cargue todo lo que espera a verse. */
async function recorrer(page: Page) {
  await page.evaluate(async () => {
    const fin = document.querySelector<HTMLElement>('#como-trabajamos')!.offsetTop;
    for (let y = 0; y <= fin; y += 400) {
      scrollTo({ top: y, behavior: 'instant' });
      // Dos cuadros dibujados: el observador avisa una vez por cuadro.
      await new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo)));
      await new Promise((listo) => setTimeout(listo, 30));
    }
  });
}

test('M1. Cada plan principal tiene su muestra, descrita y rotulada; Argos y los extras no', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.muestra')).toHaveCount(MUESTRAS.length);
  for (const { plan, pie } of MUESTRAS) {
    const muestra = page.locator(`[data-plan="${plan}"] .muestra`);
    await expect(muestra.locator('figcaption')).toHaveText(pie);
    await expect(muestra.locator('figcaption')).toBeVisible();
    await expect(muestra.getByRole('img')).toHaveCount(1);
    await expect(muestra.getByRole('img')).toHaveAccessibleName(/^\S.{60,}\.$/);
  }
});

test('M2. En las muestras nada recibe el foco y sus precios inventados no salen en Google', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.locator('.escenario').locator('a, button, input, select, textarea, [tabindex]'),
  ).toHaveCount(0);
  await expect(page.locator('.escenario[data-nosnippet]')).toHaveCount(MUESTRAS.length);
});

test('M7. En los chats, que son el celular del cliente, lo suyo va a la derecha', async ({ page }) => {
  await page.goto('/');
  await recorrer(page);
  for (const plan of ['kairos', 'hermes']) {
    const lados = await page.locator(`[data-plan="${plan}"] .charla__mensajes`).evaluate((chat) => {
      const caja = chat.getBoundingClientRect();
      return [...chat.children].map((globo) => {
        const { left, right } = globo.getBoundingClientRect();
        return left - caja.left > caja.right - right ? 'derecha' : 'izquierda';
      });
    });
    expect(lados, plan).toEqual(['derecha', 'izquierda', 'derecha', 'izquierda']);
  }
});

test('M3. Las cuentas de las muestras cuadran', async ({ page }) => {
  await page.goto('/');
  const textos = (selector: string) => page.locator(selector).allTextContents();

  const productos = (await textos('[data-plan="agora"] .producto span')).map(pesos);
  const carrito = pesos((await textos('[data-plan="agora"] .tienda__pie b'))[0]);
  expect(productos[0] + productos[1]).toBe(carrito);

  const altos = await page
    .locator('[data-plan="atenea"] .dia i')
    .evaluateAll((barras) => barras.map((barra) => parseFloat((barra as HTMLElement).style.height)));
  const mayor = Number((await textos('[data-plan="atenea"] .dia small')).join(''));
  const total = pesos((await textos('[data-plan="atenea"] .total'))[0]);
  const suma = altos.reduce((s, alto) => s + (alto / Math.max(...altos)) * mayor * 1000, 0);
  expect(Math.abs(suma - total)).toBeLessThan(1000);

  const platos = pesos((await textos('[data-plan="atenea"] .app__pie b'))[0]);
  expect(platos * productos[0], 'el plato más vendido no pasa de la mitad').toBeLessThan(total / 2);
});

for (const [ancho, alto, movimiento] of [
  [390, 844, 'normal'],
  [1440, 900, 'normal'],
  [390, 844, 'reducido'],
  [1440, 900, 'reducido'],
] as const) {
  test(`M4. A ${ancho} px y con movimiento ${movimiento} las muestras y el mar no se piden al entrar, y cargan al acercarse`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    if (movimiento === 'reducido') await page.emulateMedia({ reducedMotion: 'reduce' });
    const pedidas: string[] = [];
    page.on('request', (peticion) => {
      if (peticion.resourceType() === 'image' && DE_LA_SECCION.test(peticion.url())) {
        pedidas.push(peticion.url());
      }
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    expect(pedidas, 'nada de la sección en la primera carga').toEqual([]);

    await recorrer(page);
    await expect(page.locator('.escenario.cerca')).toHaveCount(MUESTRAS.length);
    await expect
      .poll(() =>
        page
          .locator('.escenario img, .horizonte img')
          .evaluateAll((imagenes) =>
            (imagenes as HTMLImageElement[]).filter((img) => !img.complete || !img.naturalWidth).length,
          ),
      )
      .toBe(0);
    expect(pedidas.some((url) => /agua/.test(url)), 'el mar de fondo').toBe(true);
  });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`M9. Al entrar por /#contacto y subir aparecen todas, con movimiento ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/#contacto');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(3000);
    await page.waitForLoadState('networkidle');
    await page.evaluate(async () => {
      for (let y = scrollY; y > 0; y -= 400) {
        scrollTo({ top: y, behavior: 'instant' });
        await new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo)));
      }
    });
    await expect(page.locator('[data-al-acercarse].cerca')).toHaveCount(MUESTRAS.length + 1);
    await expect(page.locator('.tramo--noche')).toHaveCSS('background-image', /agua/);
  });
}

test('M10. Al volver atrás a la mitad de los planes, lo que queda a la vista aparece', async ({
  page,
}) => {
  await page.goto('/');
  const kairos = page.locator('[data-plan="kairos"] .escenario');
  await kairos.evaluate((nodo) => nodo.scrollIntoView({ behavior: 'instant', block: 'center' }));
  await expect(kairos).toHaveClass(/\bcerca\b/);
  await page.goto('/legal/cookies/');
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
  await expect(kairos).toBeInViewport();
  await expect(kairos).toHaveClass(/\bcerca\b/);
  await expect(kairos).toHaveCSS('content-visibility', 'visible');
});

test('M11. Al imprimir desde la portada, sin bajar, salen las muestras y el mar', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const escenarios = page.locator('.escenario');
  await expect(escenarios.first()).toHaveCSS('content-visibility', 'hidden');

  await page.emulateMedia({ media: 'print' });
  for (const escenario of await escenarios.all()) {
    await expect(escenario).toHaveCSS('content-visibility', 'visible');
  }
  await expect(page.locator('.tramo--noche')).toHaveCSS('background-image', /agua/);

  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('[data-al-acercarse].cerca')).toHaveCount(MUESTRAS.length + 1);
});

test('M12. El foco es bronce sobre el amanecer y oro dentro del visor oscuro', async ({ page }) => {
  await page.goto('/');
  const abrir = page.locator('.idea__abrir').first();
  await abrir.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(abrir).toBeFocused();
  await expect(abrir).toHaveCSS('outline-color', 'rgb(138, 106, 43)');
  await page.keyboard.press('Enter');
  const cerrar = page.locator('dialog[open] .visor__cerrar');
  await expect(cerrar).toBeVisible();
  for (let i = 0; i < 4 && !(await cerrar.evaluate((nodo) => nodo.matches(':focus-visible'))); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(cerrar).toBeFocused();
  await expect(cerrar).toHaveCSS('outline-color', 'rgb(242, 200, 107)');
});

test('M5. Sin scripts las muestras y el mar se ven igual', async ({ browser }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await contexto.newPage();
    await page.goto('/');
    const escenario = page.locator('.escenario').last();
    await expect(escenario).toHaveCSS('content-visibility', 'visible');
    await expect(page.locator('.tramo--noche')).toHaveCSS('background-image', /agua/);
  } finally {
    await contexto.close();
  }
});

for (const ancho of [360, 1440]) {
  test(`M6. A ${ancho} px todo el texto se lee sobre el punto menos favorable del fondo`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await recorrer(page);
    await page.waitForLoadState('networkidle');

    // Se anota dónde va cada renglón y su color, se esconde el texto y se
    // compara con cada píxel que queda detrás.
    const renglones = await page.evaluate(() => {
      scrollTo({ top: 0, behavior: 'instant' });
      const lista: { texto: string; caja: number[]; color: number[]; minimo: number }[] = [];
      const paso = document.createTreeWalker(document.querySelector('#planes')!, NodeFilter.SHOW_TEXT);
      while (paso.nextNode()) {
        const nodo = paso.currentNode;
        const padre = nodo.parentElement!;
        if (!nodo.textContent!.trim()) continue;
        if (padre.closest('.escenario, dialog, [popover], .idea__abrir, .boton')) continue;
        const rango = document.createRange();
        rango.selectNodeContents(nodo);
        const estilo = getComputedStyle(padre);
        for (const r of rango.getClientRects()) {
          if (r.width < 4) continue;
          lista.push({
            texto: nodo.textContent!.trim().slice(0, 40),
            caja: [r.x + scrollX, r.y + scrollY, r.width, r.height],
            color: estilo.color.match(/[\d.]+/g)!.slice(0, 3).map(Number),
            minimo: parseFloat(estilo.fontSize) >= 24 ? 3 : 4.5,
          });
        }
      }
      for (const nodo of document.querySelectorAll<HTMLElement>('#planes *')) {
        nodo.style.setProperty('color', 'transparent', 'important');
      }
      return lista;
    });
    expect(renglones.length).toBeGreaterThan(60);

    const { data, info } = await sharp(await page.screenshot({ fullPage: true }))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const luz = (r: number, g: number, b: number) => {
      const [x, y, z] = [r, g, b].map((v) =>
        v <= 10.31 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    const flojos: string[] = [];
    for (const { texto, caja, color, minimo } of renglones) {
      const [x0, y0, w, h] = caja.map(Math.floor);
      const tinta = luz(color[0], color[1], color[2]);
      let peor = 21;
      for (let y = y0; y < Math.min(y0 + h, info.height); y++) {
        for (let x = Math.max(x0, 0); x < Math.min(x0 + w, info.width); x++) {
          const i = (y * info.width + x) * 3;
          const fondo = luz(data[i], data[i + 1], data[i + 2]);
          peor = Math.min(peor, (Math.max(tinta, fondo) + 0.05) / (Math.min(tinta, fondo) + 0.05));
        }
      }
      if (peor < minimo) flojos.push(`${texto}: ${peor.toFixed(2)}`);
    }
    expect(flojos).toEqual([]);
  });
}

test('M8. El velo que une la portada con los planes solo va en la pintada', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const velo = () =>
    page.locator('#planes').evaluate((nodo) => getComputedStyle(nodo, '::before').display);
  expect(await velo()).toBe('block');
  await page.locator('.escena').evaluate((nodo: HTMLElement) => {
    nodo.dataset.portada = 'real';
  });
  expect(await velo(), 'en la realista taparía «Pausar el agua»').toBe('none');
});
