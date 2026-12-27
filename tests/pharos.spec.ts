import { test, expect, type Page } from '@playwright/test';

// Pruebas del primer viewport y los componentes propios de Pharos Dev, con la
// portada pintada. La realista, que se le pone encima, va en portada.spec.ts:
// con ahorro de datos no se intenta.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) });
  });
});

async function bajarAlFinalDeLaEscena(page: Page) {
  await page.evaluate(() => {
    const escena = document.querySelector('.escena') as HTMLElement;
    window.scrollTo(0, escena.offsetHeight - window.innerHeight);
  });
  await page.waitForTimeout(300);
}

test('P1. El selector de la portada abre WhatsApp de Juan y de Miguel', async ({ page }) => {
  await page.goto('/');
  await page.locator('[popovertarget="whatsapp-portada"]').click();
  const panel = page.locator('#whatsapp-portada');
  await expect(panel).toBeVisible();

  const juan = panel.locator('a[data-persona="juan"]');
  const miguel = panel.locator('a[data-persona="miguel"]');
  await expect(juan).toHaveAttribute(
    'href',
    'https://wa.me/573107740572?text=Hola%2C%20Juan.%20Vi%20la%20p%C3%A1gina%20de%20Pharos%20Dev%20y%20quiero%20saber%20m%C3%A1s.',
  );
  await expect(miguel).toHaveAttribute(
    'href',
    'https://wa.me/573203648491?text=Hola%2C%20Miguel.%20Vi%20la%20p%C3%A1gina%20de%20Pharos%20Dev%20y%20quiero%20saber%20m%C3%A1s.',
  );
  for (const enlace of [juan, miguel]) {
    await expect(enlace).toHaveAttribute('target', '_blank');
    await expect(enlace).toHaveAttribute('rel', 'noopener');
  }

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});

test('P2. En el celular, el menú se abre y se cierra al tocar un enlace', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const menu = page.locator('#menu-principal');

  // El encabezado no es fijo: cada vuelta empieza arriba, donde está el botón.
  for (const vuelta of [1, 2]) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Menú' }).click();
    await expect(menu, `vuelta ${vuelta}`).toBeVisible();
    await menu.getByRole('link', { name: vuelta === 1 ? 'Planes' : 'Contacto' }).click();
    await expect(menu, `vuelta ${vuelta}`).toBeHidden();
  }
  await expect(page).toHaveURL(/#contacto$/);
});

test('P3. Con movimiento reducido la escena queda fija y el texto visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  const alto = await page.locator('.escena').evaluate((e) => (e as HTMLElement).offsetHeight);
  expect(alto).toBe(768);

  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(300);
  await expect(page.locator('.escena__cel--texto')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.escena__cel--texto')).toHaveCSS('opacity', '1');
});

test('P4. En una pantalla más baja que el marco, el texto no se desvanece', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, 200));
  await page.waitForTimeout(300);
  await expect(page.locator('.escena__cel--texto')).toHaveCSS('opacity', '1');
  await page.locator('[popovertarget="whatsapp-portada"]').scrollIntoViewIfNeeded();
  await expect(page.locator('[popovertarget="whatsapp-portada"]')).toBeInViewport();
  await expect(page.locator('.escena__cel--texto')).toHaveCSS('opacity', '1');
});

// La escena anima solo si el marco cabe: 36rem (576 px) de alto en
// horizontal y 40rem (640 px) en vertical.
for (const [ancho, alto, anima] of [
  [1024, 575, false],
  [1024, 576, true],
  [360, 639, false],
  [360, 640, true],
  // 720x600 es justo 6/5 (vertical, pide 640); 721x600 ya es horizontal.
  [720, 600, false],
  [721, 600, true],
] as const) {
  test(`P7. A ${ancho}x${alto} la escena ${anima ? 'anima' : 'queda fija'}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    await expect(page.locator('.escena__cel--texto')).toHaveCSS(
      'animation-name',
      anima ? 'alejar-texto' : 'none',
    );
  });
}

test('P5. Al final de la escena, los botones ocultos no reciben foco', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  const boton = page.locator('[popovertarget="whatsapp-portada"]');
  await expect(boton).toHaveCSS('visibility', 'visible');

  await bajarAlFinalDeLaEscena(page);
  await expect(boton).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('.encabezado')).toHaveCSS('visibility', 'hidden');

  await page.locator('#planes').evaluate((e) => {
    const ancla = document.createElement('a');
    ancla.href = '#planes';
    ancla.id = 'punto-de-partida';
    ancla.textContent = 'x';
    e.prepend(ancla);
  });
  await page.locator('#punto-de-partida').focus();
  await page.keyboard.press('Shift+Tab');
  const enfocado = await page.evaluate(() => document.activeElement?.closest('.escena, .encabezado') !== null);
  expect(enfocado).toBe(false);
});

test('P6. Saltar al contenido lleva al lema, después de la navegación', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('a.saltar')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('[popovertarget="whatsapp-portada"]')).toBeFocused();
  await expect(page.locator('#titulo-portada')).toBeInViewport();
});

async function sePinta(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const panel = document.querySelector(sel) as HTMLElement;
    const r = panel.getBoundingClientRect();
    const punto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return punto !== null && panel.contains(punto);
  }, selector);
}

test('P8. Un panel abierto sigue a la vista al bajar', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  const boton = page.locator('[popovertarget="whatsapp-portada"]');
  await boton.click();
  await bajarAlFinalDeLaEscena(page);
  await expect(boton).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('#whatsapp-portada')).toHaveCSS('visibility', 'visible');
  expect(await sePinta(page, '#whatsapp-portada')).toBe(true);
});

test('P9. El menú abierto sigue a la vista al bajar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menú' }).click();
  await bajarAlFinalDeLaEscena(page);
  await expect(page.locator('.encabezado')).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('#menu-principal')).toHaveCSS('visibility', 'visible');
  expect(await sePinta(page, '#menu-principal')).toBe(true);

  // También por encima de las secciones que siguen a la escena.
  for (const seccion of ['#planes', '#contacto']) {
    await irA(page, seccion);
    expect(await sePinta(page, '#menu-principal'), `menú sobre ${seccion}`).toBe(true);
  }
});

// Issue #7: en celulares, la linterna del faro se ve en el primer viewport y
// ningún botón ni texto de la portada la tapa. 320x568 es el más bajo; 480 y
// 481 px son los dos lados del corte de 30rem, donde el lema cambia de tamaño.
// Mide con Cinzel y no con la fuente de respaldo: si las fuentes no cargan en
// 5 s, la prueba falla en vez de medir otro diseño.
async function esperarFuentes(page: Page) {
  const estado = await page.evaluate(() =>
    Promise.race([
      document.fonts.ready.then(() =>
        [...document.fonts].some((f) => f.family.includes('Cinzel') && f.status === 'loaded') ? 'cinzel' : 'sin-cinzel',
      ),
      new Promise((r) => setTimeout(() => r('tope'), 5000)),
    ]),
  );
  expect(estado, 'fuentes cargadas').toBe('cinzel');
}

for (const [ancho, alto] of [
  [320, 568], [360, 640], [360, 740], [375, 667], [390, 844], [412, 915], [480, 854], [481, 854],
]) {
  test(`P10. A ${ancho}x${alto} la linterna queda a la vista y libre`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    await esperarFuentes(page);
    const r = await page.evaluate(() => {
      const linterna = document.querySelector('.linterna')!.getBoundingClientRect();
      const tapan = [...document.querySelectorAll('.portada__acciones > *, .portada__lema, .portada__propuesta')]
        .filter((e) => {
          const b = e.getBoundingClientRect();
          return b.left < linterna.right && b.right > linterna.left && b.top < linterna.bottom && b.bottom > linterna.top;
        })
        .map((e) => e.className);
      const { top, bottom, left, right, width, height } = linterna;
      return { tapan, top, bottom, left, right, width, height, ancho: innerWidth, alto: innerHeight };
    });
    expect(r.tapan, 'elementos encima de la linterna').toEqual([]);
    expect(r.width, 'la linterna tiene tamaño').toBeGreaterThan(10);
    expect(r.height).toBeGreaterThan(10);
    expect(r.top).toBeGreaterThanOrEqual(0);
    expect(r.left).toBeGreaterThanOrEqual(0);
    expect(r.bottom).toBeLessThanOrEqual(r.alto);
    expect(r.right).toBeLessThanOrEqual(r.ancho);
  });
}

// Issue #61: el título del grupo va arriba y, desde 768 px (48rem), sus planes
// en dos columnas iguales; en el celular van uno debajo del otro.
for (const ancho of [768, 1024, 1440]) {
  test(`P11. A ${ancho} px los planes de un grupo van lado a lado e iguales, debajo del título`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    const caja = async (s: string) => (await page.locator(s).boundingBox())!;
    for (const [primero, segundo] of [['faro', 'agora'], ['kairos', 'hermes'], ['dedalo', 'atenea']]) {
      const a = await caja(`[data-plan="${primero}"]`);
      const b = await caja(`[data-plan="${segundo}"]`);
      expect(Math.abs(a.y - b.y), `${primero} y ${segundo} en la misma fila`).toBeLessThanOrEqual(2);
      expect(b.x, `${segundo} a la derecha de ${primero}`).toBeGreaterThanOrEqual(a.x + a.width);
      expect(Math.abs(a.width - b.width), `${primero} y ${segundo} del mismo ancho`).toBeLessThan(1);
      for (const parte of ['.escenario', '.plan__nombre', '.plan__precio:first-child .plan__valor', '.boton']) {
        const izquierda = await caja(`[data-plan="${primero}"] ${parte}`);
        const derecha = await caja(`[data-plan="${segundo}"] ${parte}`);
        expect(
          Math.abs(izquierda.y - derecha.y),
          `${parte} de ${primero} y ${segundo} a la misma altura`,
        ).toBeLessThan(1);
      }
    }
    const titulo = await caja('#grupo-clientes');
    const faro = await caja('[data-plan="faro"]');
    expect(faro.y).toBeGreaterThanOrEqual(titulo.y + titulo.height);
    expect(Math.abs(faro.x - titulo.x), 'el plan arranca donde el título').toBeLessThanOrEqual(1);
    const argos = await caja('[data-plan="argos"]');
    const extras = await caja('#extras');
    expect(extras.x, 'extras al lado de Argos').toBeGreaterThanOrEqual(argos.x + argos.width);
    expect(Math.abs(extras.y - argos.y)).toBeLessThanOrEqual(2);
  });
}

for (const ancho of [360, 390, 767]) {
  test(`P12. A ${ancho} px los planes de un grupo van uno debajo del otro`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    const faro = (await page.locator('[data-plan="faro"]').boundingBox())!;
    const agora = (await page.locator('[data-plan="agora"]').boundingBox())!;
    expect(agora.y).toBeGreaterThanOrEqual(faro.y + faro.height);
  });
}

// "Ver planes" lleva fondo de mármol sobre el mar desde 481 px; hasta 480 px
// es un enlace sin fondo, también con el cursor (o el toque) encima.
for (const [ancho, conFondo] of [[480, false], [481, true]] as const) {
  test(`P13. A ${ancho} px "Ver planes" ${conFondo ? 'lleva' : 'no lleva'} fondo, también en hover`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 854 });
    await page.goto('/');
    const enlace = page.locator('.portada__planes');
    const fondo = () => enlace.evaluate((e) => getComputedStyle(e).backgroundColor);
    const esperado = conFondo ? 'rgba(253, 251, 245, 0.82)' : 'rgba(0, 0, 0, 0)';
    expect(await fondo()).toBe(esperado);
    await enlace.hover();
    // El color tiene transición: se esperan dos cuadros (para que arranque)
    // y el final de las animaciones del enlace antes de leerlo una sola vez.
    await enlace.evaluate(async (e) => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await Promise.all(e.getAnimations().map((a) => a.finished));
    });
    expect(await fondo()).toBe(conFondo ? 'rgb(253, 251, 245)' : 'rgba(0, 0, 0, 0)');
  });
}

// Issue #9: el encabezado va antes de <main> y se monta sobre la escena, que
// es lo primero de <main>.
async function irA(page: Page, selector: string) {
  await page.locator(selector).evaluate((e) => {
    window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
  });
  await page.waitForTimeout(300);
}

test('P14. El h1 y los botones de la portada van dentro del único main; el encabezado, afuera', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('main h1#titulo-portada')).toHaveCount(1);
  await expect(page.locator('main [popovertarget="whatsapp-portada"]')).toHaveCount(1);
  await expect(page.locator('main .portada__planes')).toHaveCount(1);
  await expect(page.locator('main #contenido h1')).toHaveCount(1);
  await expect(page.getByRole('banner')).toHaveCount(1);
  await expect(page.locator('main .encabezado')).toHaveCount(0);
  await expect(page.locator('.encabezado ~ main')).toHaveCount(1);
});

test('P15. Pasada la escena, el encabezado no se ve ni recibe clics, y vuelve al subir', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  const encabezado = page.locator('.encabezado');
  const planesEnMenu = page.locator('.navegacion a').first();
  const recibeClics = () =>
    page.evaluate(() => document.elementFromPoint(innerWidth / 2, 40)?.closest('.encabezado') != null);

  await expect(encabezado).toHaveCSS('visibility', 'visible');
  await expect(planesEnMenu).toBeInViewport();

  // A mitad de su salida sigue pegado al marco: se fue menos que el scroll.
  await page.evaluate(() => window.scrollTo({ top: 100, behavior: 'instant' }));
  await page.waitForTimeout(300);
  await expect(encabezado).toHaveCSS('visibility', 'visible');
  const corrido = await encabezado.evaluate((e) => e.getBoundingClientRect().top);
  expect(corrido).toBeLessThan(0);
  expect(corrido).toBeGreaterThan(-90);

  for (const seccion of ['#planes', '#contacto', 'footer']) {
    await irA(page, seccion);
    await expect(encabezado, `oculto en ${seccion}`).toHaveCSS('visibility', 'hidden');
    expect(await recibeClics(), `sin clics en ${seccion}`).toBe(false);
  }

  await irA(page, '#contacto');
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
  await expect(encabezado, 'oculto al recargar a media página').toHaveCSS('visibility', 'hidden');

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(encabezado).toHaveCSS('visibility', 'visible');
  await planesEnMenu.click();
  await expect(page).toHaveURL(/#planes$/);
});

async function seVaConElScroll(page: Page) {
  const encabezado = page.locator('.encabezado');
  await expect(encabezado).toHaveCSS('position', 'relative');
  await expect(encabezado).toHaveCSS('animation-name', 'none');
  await page.evaluate(() => window.scrollTo({ top: 60, behavior: 'instant' }));
  await expect.poll(() => encabezado.evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBe(-60);
  await irA(page, '#planes');
  await expect(encabezado).not.toBeInViewport();
}

for (const [caso, ancho, alto, movimiento] of [
  ['con movimiento reducido', 1366, 768, 'reduce'],
  ['en una pantalla más baja que el marco', 844, 390, 'no-preference'],
] as const) {
  test(`P16. El encabezado se va con el scroll ${caso}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: movimiento });
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    await seVaConElScroll(page);
  });
}

test('P17. Sin timeline-scope, la escena anima y el encabezado se va con el scroll', async ({ page }) => {
  let reglas = 0;
  await page.route(/(\.css|\/)$/, async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.text()).replace(/@supports\s*\(timeline-scope:\s*--escena\)/g, () => {
      reglas += 1;
      return '@supports (display: no-existe)';
    });
    await ruta.fulfill({ response: respuesta, body: cuerpo });
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  expect(reglas, 'reglas @supports cambiadas').toBe(1);
  await expect(page.locator('.escena__cel--texto')).toHaveCSS('animation-name', 'alejar-texto');
  await seVaConElScroll(page);
});

// El marco guarda la primera fila con --alto-encabezado: tiene que ser lo que
// mide el encabezado con su contenido. 832 y 833 px son los dos lados del
// corte de 52rem (1664 y 1665 con letra de 32), donde la navegación reemplaza al botón de menú.
for (const letra of [16, 32]) test(`P18. Con letra de ${letra} px, el alto fijado del encabezado es el de su contenido`, async ({ page }) => {
  // El tamaño de letra del navegador, que cambia el rem y los cortes en rem.
  const cdp = await page.context().newCDPSession(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: letra, fixed: letra } });
  await page.goto('/');
  await expect(page.locator('html')).toHaveCSS('font-size', `${letra}px`);
  for (const ancho of [320, 360, 480, 572, 768, 832, 833, 1024, 1440, 1664, 1665, 1920]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    const m = await page.locator('.encabezado').evaluate((e: HTMLElement) => {
      const fijado = e.getBoundingClientRect().height;
      const marco = document.querySelector('.escena__marco')!.getBoundingClientRect().top;
      const texto = document.querySelector('#contenido')!.getBoundingClientRect().top;
      const marca = e.querySelector('.marca')!.getBoundingClientRect().right;
      const siguiente = [...e.querySelectorAll('.navegacion, .menu-boton')]
        .map((x) => x.getBoundingClientRect())
        .find((r) => r.width > 0)!.left;
      e.style.height = 'auto';
      const natural = e.getBoundingClientRect().height;
      e.style.height = '';
      return { fijado, natural, marco, texto, marca, siguiente };
    });
    expect(Math.abs(m.fijado - m.natural), `alto a ${ancho} px`).toBeLessThanOrEqual(0.5);
    expect(m.siguiente, `la navegación no se monta en el nombre a ${ancho} px`).toBeGreaterThanOrEqual(m.marca);
    expect(m.marco, `la escena empieza en el borde a ${ancho} px`).toBe(0);
    expect(Math.abs(m.texto - m.fijado), `el texto empieza bajo el encabezado a ${ancho} px`).toBeLessThanOrEqual(0.5);
  }
});

// Issue #30: la escena abre en el inicio de su recorrido y termina donde
// termina su sección, sin que el margen de las anclas (scroll-padding-top) la
// corra.
for (const [ancho, alto] of [[360, 740], [1440, 900]] as const) {
  test(`P19. A ${ancho}x${alto} la animación empieza en 0 y termina con la escena`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    await expect(page.locator('html')).toHaveCSS('scroll-padding-top', '24px');
    const irAlScroll = async (y: number) => {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(300);
    };
    const encabezado = page.locator('.encabezado');
    const texto = page.locator('.escena__cel--texto');

    // La segunda vuelta comprueba que al subir queda otra vez en su lugar.
    for (const vuelta of [1, 2]) {
      // Bajar un poco obliga al navegador a calcular la línea de tiempo.
      await irAlScroll(60);
      await expect(encabezado).not.toHaveCSS('opacity', '1');
      await irAlScroll(0);
      for (const parte of [encabezado, texto]) {
        await expect(parte, `vuelta ${vuelta}`).toHaveCSS('animation-timeline', '--escena');
        await expect(parte, `vuelta ${vuelta}`).toHaveCSS('opacity', '1');
        await expect(parte, `vuelta ${vuelta}`).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
      }
      expect((await encabezado.boundingBox())!.y).toBe(0);
    }

    // El mar llega a su escala final justo cuando el marco se suelta.
    const fin = await page.locator('.escena').evaluate((e: HTMLElement) => e.offsetHeight - innerHeight);
    const escalaMar = () =>
      page.locator('.plano--mar').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
    await irAlScroll(fin - 20);
    expect(await escalaMar()).toBeLessThan(1.219);
    await irAlScroll(fin);
    expect(await escalaMar()).toBeCloseTo(1.22, 2);
    await expect(encabezado).toHaveCSS('visibility', 'hidden');
    await expect(texto).toHaveCSS('visibility', 'hidden');
  });
}
