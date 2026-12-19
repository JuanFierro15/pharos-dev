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
  await expect(page.locator('#titulo-portada')).toHaveCSS('opacity', '1');
});

test('P4. En una pantalla más baja que el marco, el texto no se desvanece', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, 200));
  await page.waitForTimeout(300);
  await expect(page.locator('#titulo-portada')).toHaveCSS('opacity', '1');
  await expect(page.locator('[popovertarget="whatsapp-portada"]')).toBeVisible();
});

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
  await page.goto('/');
  await expect(page.locator('a.saltar')).toHaveAttribute('href', '#contenido');
  await expect(page.locator('#contenido #titulo-portada')).toHaveCount(1);
});
