import { test, expect, type Page } from '@playwright/test';

// Pruebas del primer viewport y los componentes propios de Pharos Dev.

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
  await expect(page.locator('.escena__cel--arriba')).toHaveCSS('visibility', 'hidden');

  await page.locator('#planes').evaluate((e) => {
    const ancla = document.createElement('a');
    ancla.href = '#planes';
    ancla.id = 'punto-de-partida';
    ancla.textContent = 'x';
    e.prepend(ancla);
  });
  await page.locator('#punto-de-partida').focus();
  await page.keyboard.press('Shift+Tab');
  const enfocado = await page.evaluate(() => document.activeElement?.closest('.escena') !== null);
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
  await expect(page.locator('.escena__cel--arriba')).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('#menu-principal')).toHaveCSS('visibility', 'visible');
  expect(await sePinta(page, '#menu-principal')).toBe(true);
});

// Issue #7: en celulares, la linterna del faro se ve en el primer viewport y
// ningún botón ni texto de la portada la tapa. 320x568 es el más bajo; el
// segundo y el último tamaño cuentan tanto como el primero.
for (const [ancho, alto] of [[320, 568], [360, 640], [360, 740], [375, 667], [390, 844], [412, 915]]) {
  test(`P10. A ${ancho}x${alto} la linterna queda a la vista y libre`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    const resultado = await page.evaluate(() => {
      const linterna = document.querySelector('.linterna')!.getBoundingClientRect();
      const tapan = [...document.querySelectorAll('.portada__acciones > *, .portada__lema, .portada__propuesta')]
        .filter((e) => {
          const b = e.getBoundingClientRect();
          return b.left < linterna.right && b.right > linterna.left && b.top < linterna.bottom && b.bottom > linterna.top;
        })
        .map((e) => e.className);
      return { tapan, abajo: linterna.bottom, alto: window.innerHeight, arriba: linterna.top };
    });
    expect(resultado.tapan, 'elementos encima de la linterna').toEqual([]);
    expect(resultado.arriba).toBeGreaterThanOrEqual(0);
    expect(resultado.abajo).toBeLessThanOrEqual(resultado.alto);
  });
}

// Issue #7: a 1440 px cada grupo pone el título a la izquierda y sus planes en
// pares; en el celular los planes van uno debajo del otro.
test('P11. A 1440 px los planes de un grupo van lado a lado, a la derecha del título', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const caja = async (s: string) => (await page.locator(s).boundingBox())!;
  for (const [primero, segundo] of [['faro', 'agora'], ['dedalo', 'atenea']]) {
    const a = await caja(`[data-plan="${primero}"]`);
    const b = await caja(`[data-plan="${segundo}"]`);
    expect(Math.abs(a.y - b.y), `${primero} y ${segundo} en la misma fila`).toBeLessThanOrEqual(2);
    expect(b.x, `${segundo} a la derecha de ${primero}`).toBeGreaterThanOrEqual(a.x + a.width);
  }
  const titulo = await caja('#grupo-clientes');
  const faro = await caja('[data-plan="faro"]');
  expect(faro.x).toBeGreaterThanOrEqual(titulo.x + titulo.width);
  const argos = await caja('[data-plan="argos"]');
  const extras = await caja('#extras');
  expect(extras.x, 'extras en la columna de los planes').toBeCloseTo(argos.x, 0);
});

test('P12. En el celular los planes de un grupo van uno debajo del otro', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const faro = (await page.locator('[data-plan="faro"]').boundingBox())!;
  const agora = (await page.locator('[data-plan="agora"]').boundingBox())!;
  expect(agora.y).toBeGreaterThanOrEqual(faro.y + faro.height);
});
