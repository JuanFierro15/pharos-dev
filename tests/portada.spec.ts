import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// La portada realista (issue #56): cuándo se muestra, qué pasa si falla y que
// nunca estorbe el texto, los botones ni lo que hay más abajo.

interface Opciones {
  red?: { saveData?: boolean; effectiveType?: string; downlink?: number } | null;
  memoria?: number;
  nucleos?: number;
  agente?: string;
  /** Lo que tarda en abrirse cada cuadro de la prueba del equipo. */
  msPorCuadro?: number;
  /** Corta la descarga con un error al llegar a estos bytes, o a esta parte de lo necesario. */
  cortar?: { bytes?: number; trasLoNecesario?: number };
  /** Milisegundos entre trozo y trozo de 64 KB. */
  lentitud?: number;
  /** No termina de llegar hasta que la prueba llame a window.soltar(). */
  retener?: boolean;
  danar?: 'indice' | 'cuadros';
}

/** Fija el equipo y la red, para que la decisión no dependa de dónde corre. */
async function preparar(page: Page, opciones: Opciones = {}) {
  await page.addInitScript((o) => {
    const fijar = (nombre: string, valor: unknown) =>
      Object.defineProperty(navigator, nombre, { configurable: true, get: () => valor });
    fijar('connection', o.red === null ? undefined : { effectiveType: '4g', downlink: 10, saveData: false, ...o.red });
    fijar('deviceMemory', o.memoria ?? 8);
    fijar('hardwareConcurrency', o.nucleos ?? 8);
    if (o.agente) fijar('userAgent', o.agente);

    const abrir = window.createImageBitmap.bind(window) as (b: ImageBitmapSource) => Promise<ImageBitmap>;
    let abiertos = 0;
    window.createImageBitmap = (async (origen: ImageBitmapSource) => {
      if (++abiertos > 4) return abrir(origen);
      // Los cuatro primeros son la prueba del equipo.
      await new Promise((r) => setTimeout(r, o.msPorCuadro ?? 0));
      return abrir(new ImageData(1, 1));
    }) as typeof window.createImageBitmap;

    const pedir = window.fetch.bind(window);
    window.fetch = async (...argumentos: Parameters<typeof fetch>) => {
      const respuesta = await pedir(...argumentos);
      if (!String(argumentos[0]).endsWith('.bin') || !respuesta.ok) return respuesta;
      const datos = new Uint8Array(await respuesta.arrayBuffer());
      const largo = new DataView(datos.buffer).getUint32(0, true);
      const necesarios = 4 + largo + JSON.parse(new TextDecoder().decode(datos.subarray(4, 4 + largo))).primeros;
      if (o.danar === 'indice') datos.fill(255, 0, 4);
      if (o.danar === 'cuadros') datos.fill(0, 4 + largo);
      const corte = o.cortar ? (o.cortar.bytes ?? necesarios + o.cortar.trasLoNecesario!) : Infinity;
      const suelto = new Promise<void>((r) => ((window as unknown as { soltar: () => void }).soltar = r));
      const signal = argumentos[1]?.signal;
      let enviados = 0;
      return new Response(
        new ReadableStream({
          async pull(control) {
            if (signal?.aborted) return control.error(new DOMException('cancelado', 'AbortError'));
            if (o.retener && enviados > 0) await suelto;
            if (o.lentitud) await new Promise((r) => setTimeout(r, o.lentitud));
            if (enviados >= corte) return control.error(new TypeError('se cayó la red'));
            const hasta = Math.min(datos.length, corte, enviados + 65_536);
            control.enqueue(datos.slice(enviados, hasta));
            enviados = hasta;
            if (enviados === datos.length) control.close();
          },
        }),
      );
    };
  }, opciones);
}

const COMPUTADOR = { width: 1366, height: 768 };
const CELULAR = { width: 390, height: 844 };

function contarArchivos(page: Page): string[] {
  const pedidos: string[] = [];
  page.on('request', (r) => r.url().endsWith('.bin') && pedidos.push(r.url()));
  return pedidos;
}

const estado = (page: Page, valor: string) =>
  expect(page.locator('.escena')).toHaveAttribute('data-portada', valor, { timeout: 10_000 });

async function irA(page: Page, avance: number) {
  await page.evaluate((v) => {
    const e = document.querySelector<HTMLElement>('.escena')!;
    window.scrollTo({ top: (e.offsetHeight - innerHeight) * v, behavior: 'instant' });
  }, avance);
  await page.waitForTimeout(700);
}

/** Brillo medio de una franja del canvas, de 0 a 255. */
const brillo = (page: Page, desde: number, hasta: number) =>
  page.evaluate(
    ([a, b]) => {
      const l = document.querySelector<HTMLCanvasElement>('.escena__lienzo')!;
      const d = l.getContext('2d')!.getImageData(0, Math.floor(l.height * a!), l.width, Math.floor(l.height * (b! - a!))).data;
      let suma = 0;
      for (let i = 0; i < d.length; i += 4) suma += (d[i]! + d[i + 1]! + d[i + 2]!) / 3;
      return suma / (d.length / 4);
    },
    [desde, hasta],
  );

for (const [caso, tamano, archivo] of [
  ['computador', COMPUTADOR, /\/horizontal\.[^/]+\.bin$/],
  ['celular', CELULAR, /\/vertical\.[^/]+\.bin$/],
] as const) {
  test(`PR1. En ${caso} se muestra la realista, con un solo archivo y después de cargar`, async ({ page }) => {
    await preparar(page);
    await page.setViewportSize(tamano);
    const pedidos = contarArchivos(page);
    const errores: string[] = [];
    page.on('pageerror', (e) => errores.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#titulo-portada')).toBeVisible();
    await expect(page.locator('[popovertarget="whatsapp-portada"]')).toBeVisible();
    await estado(page, 'real');
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toMatch(archivo);
    const { inicio, carga } = await page.evaluate(() => ({
      inicio: performance.getEntriesByType('resource').find((r) => r.name.endsWith('.bin'))!.startTime,
      carga: (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventStart,
    }));
    expect(inicio, 'no compite con la primera carga').toBeGreaterThanOrEqual(carga);
    // Terminado el fundido, la pintada no se dibuja debajo.
    await expect(page.locator('.escena__escenario')).toHaveCSS('visibility', 'hidden');
    await expect(page.locator('.escena__lienzo')).toHaveCSS('opacity', '1');
    expect(errores).toEqual([]);
  });
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
for (const [caso, opciones, motivo, tamano, movimiento, ruta] of [
  ['con ahorro de datos', { red: { saveData: true } }, 'red'],
  ['con conexión 3g', { red: { effectiveType: '3g' } }, 'red'],
  ['con 4g de 2,9 Mbps', { red: { downlink: 2.9 } }, 'red'],
  ['con 2 GB de memoria', { memoria: 2 }, 'equipo'],
  ['con 2 núcleos', { nucleos: 2 }, 'equipo'],
  ['en un iPhone', { agente: IPHONE }, 'iphone'],
  ['con menos movimiento', {}, 'pantalla', COMPUTADOR, 'reduce'],
  ['en una pantalla baja', {}, 'pantalla', { width: 844, height: 390 }],
  ['al entrar por un ancla', {}, 'posicion', COMPUTADOR, 'no-preference', '/#contacto'],
] as [string, Opciones, string, typeof COMPUTADOR?, ('reduce' | 'no-preference')?, string?][]) {
  test(`PR2. Se queda la pintada y no se descarga nada ${caso}`, async ({ page }) => {
    await preparar(page, opciones);
    await page.emulateMedia({ reducedMotion: movimiento ?? 'no-preference' });
    await page.setViewportSize(tamano ?? COMPUTADOR);
    const pedidos = contarArchivos(page);
    await page.goto(ruta ?? '/');
    await estado(page, 'pintada');
    await expect(page.locator('.escena')).toHaveAttribute('data-motivo', motivo);
    await expect(page.locator('.escena__lienzo')).toBeHidden();
    await expect(page.locator('.escena__pausa')).toBeHidden();
    await page.waitForTimeout(300);
    expect(pedidos).toEqual([]);
  });
}

for (const [caso, opciones, motivo] of [
  ['el equipo tarda en abrir los cuadros', { msPorCuadro: 60 }, 'equipo'],
  ['la red se cae antes de lo necesario', { cortar: { bytes: 300_000 } }, 'falla'],
  ['el índice llega dañado', { danar: 'indice' }, 'falla'],
  ['los cuadros llegan dañados', { danar: 'cuadros' }, 'falla'],
  // Sin datos del navegador, la propia descarga mide: 64 KB cada 400 ms son 1,3 Mbps.
  ['la descarga resulta lenta', { red: null, lentitud: 400 }, 'red'],
] as [string, Opciones, string][]) {
  test(`PR3. Queda la pintada, completa, si ${caso}`, async ({ page }) => {
    await preparar(page, opciones);
    await page.setViewportSize(COMPUTADOR);
    await page.goto('/');
    await estado(page, 'pintada');
    await expect(page.locator('.escena')).toHaveAttribute('data-motivo', motivo);
    await expect(page.locator('.escena__escenario')).toHaveCSS('visibility', 'visible');
    await expect(page.locator('.escena__cel--texto')).toHaveCSS('animation-name', 'alejar-texto');
    await expect(page.locator('.escena__pausa')).toBeHidden();
    expect(await page.locator('.escena').evaluate((e: HTMLElement) => e.offsetHeight / innerHeight)).toBeCloseTo(1.65, 2);
  });
}

test('PR4. Queda la pintada si el archivo no existe', async ({ page }) => {
  await preparar(page);
  await page.route('**/*.bin', (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await estado(page, 'pintada');
  await expect(page.locator('.escena')).toHaveAttribute('data-motivo', 'falla');
});

test('PR5. Si la red se cae a la mitad, el recorrido sigue con lo que llegó', async ({ page }) => {
  await preparar(page, { cortar: { trasLoNecesario: 1000 } });
  await page.setViewportSize(COMPUTADOR);
  await page.goto('/');
  await estado(page, 'real');
  await irA(page, 0.5);
  expect(await brillo(page, 0, 1), 'hay imagen a la mitad').toBeGreaterThan(20);
  await irA(page, 1);
  expect(await brillo(page, 0, 0.3)).toBeLessThan(110);
  await estado(page, 'real');
});

test('PR6. Quien ya bajó no ve el cambio; aparece cuando vuelve arriba', async ({ page }) => {
  await preparar(page, { retener: true });
  await page.setViewportSize(COMPUTADOR);
  await page.goto('/');
  await estado(page, 'cargando');
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
  const alto = await page.locator('.escena').evaluate((e: HTMLElement) => e.offsetHeight);
  await page.waitForFunction(() => 'soltar' in window);
  await page.evaluate(() => (window as unknown as { soltar: () => void }).soltar());
  await page.waitForTimeout(1500);
  await estado(page, 'cargando');
  expect(await page.locator('.escena').evaluate((e: HTMLElement) => e.offsetHeight)).toBe(alto);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await estado(page, 'real');
});

for (const [caso, tamano] of [['computador', COMPUTADOR], ['celular', CELULAR]] as const) {
  test(`PR7. En ${caso} cae la noche al bajar, el texto se va y todo vuelve al subir`, async ({ page }) => {
    await preparar(page);
    await page.setViewportSize(tamano);
    await page.goto('/');
    await estado(page, 'real');
    const boton = page.locator('[popovertarget="whatsapp-portada"]');
    const cielo = await brillo(page, 0, 0.3);
    expect(cielo).toBeGreaterThan(200);
    for (const vuelta of [1, 2]) {
      await irA(page, 1);
      expect(await brillo(page, 0, 0.3), `noche, vuelta ${vuelta}`).toBeLessThan(110);
      for (const parte of [boton, page.locator('.encabezado'), page.locator('.escena__pausa')]) {
        await expect(parte, `vuelta ${vuelta}`).toHaveCSS('visibility', 'hidden');
      }
      await irA(page, 0);
      expect(Math.abs((await brillo(page, 0, 0.3)) - cielo), `día, vuelta ${vuelta}`).toBeLessThan(3);
      for (const parte of [page.locator('.escena__cel--texto'), page.locator('.encabezado')]) {
        await expect(parte, `vuelta ${vuelta}`).toHaveCSS('visibility', 'visible');
        await expect(parte, `vuelta ${vuelta}`).toHaveCSS('opacity', '1');
        await expect(parte, `vuelta ${vuelta}`).toHaveCSS('transform', 'none');
      }
    }
    await boton.click();
    await expect(page.locator('#whatsapp-portada')).toBeVisible();
  });
}

test('PR8. El agua se mueve sola y se puede pausar y reanudar con el teclado', async ({ page }) => {
  await preparar(page);
  await page.setViewportSize(COMPUTADOR);
  await page.goto('/');
  await estado(page, 'real');
  const agua = () =>
    page.evaluate(() => {
      const l = document.querySelector<HTMLCanvasElement>('.escena__lienzo')!;
      return [...l.getContext('2d')!.getImageData(0, Math.floor(l.height * 0.8), 400, 40).data].join();
    });
  const pausa = page.locator('.escena__pausa');
  const antes = await agua();
  await expect.poll(async () => (await agua()) !== antes, 'se mueve sola').toBe(true);

  await pausa.focus();
  await page.keyboard.press('Enter');
  await expect(pausa).toHaveText(/Mover el agua/);
  await page.waitForTimeout(200);
  const quieta = await agua();
  await page.waitForTimeout(500);
  expect(await agua()).toBe(quieta);

  await page.keyboard.press('Enter');
  await expect(pausa).toHaveText(/Pausar el agua/);
  await expect.poll(async () => (await agua()) !== quieta, 'se reanuda').toBe(true);
});

test('PR9. Al pedir menos movimiento desde el formulario, la página no salta', async ({ page }) => {
  await preparar(page);
  await page.setViewportSize(COMPUTADOR);
  await page.goto('/');
  await estado(page, 'real');
  const contacto = page.locator('#contacto');
  await contacto.evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(500);
  const antes = (await contacto.boundingBox())!.y;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await estado(page, 'pintada');
  await page.waitForTimeout(300);
  expect(Math.abs((await contacto.boundingBox())!.y - antes)).toBeLessThanOrEqual(2);
  expect(await page.locator('.escena__lienzo').evaluate((l: HTMLCanvasElement) => l.width), 'suelta la memoria').toBe(0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('.escena__cel--texto')).toHaveCSS('visibility', 'visible');
  await expect(page.locator('.encabezado')).toHaveCSS('visibility', 'visible');
});

test('PR10. Al girar el celular vuelve la pintada', async ({ page }) => {
  await preparar(page);
  await page.setViewportSize(CELULAR);
  await page.goto('/');
  await estado(page, 'real');
  await page.setViewportSize({ width: 844, height: 390 });
  await estado(page, 'pintada');
  await expect(page.locator('.escena__escenario')).toHaveCSS('visibility', 'visible');
  await expect(page.locator('#titulo-portada')).toBeInViewport();
});

// El texto a plena opacidad, contra el píxel más desfavorable que tiene detrás.
for (const [ancho, alto] of [
  [320, 640], [390, 844], [481, 854], [768, 1024], [1024, 576], [1024, 768], [1100, 690], [1180, 820],
  [1280, 720], [1280, 800], [1280, 853], [1366, 768], [1440, 900], [1536, 730], [1920, 1080], [2560, 1300],
] as const) {
  test(`PR11. A ${ancho}x${alto} el texto contrasta con la foto`, async ({ page }) => {
    await preparar(page);
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    await estado(page, 'real');
    await page.evaluate(() => document.fonts.ready);
    for (const instante of [1, 2, 3]) {
      await page.waitForTimeout(700);
      const medidas = await page.evaluate(() => {
        const lienzo = document.querySelector<HTMLCanvasElement>('.escena__lienzo')!;
        const marco = lienzo.getBoundingClientRect();
        const c = lienzo.getContext('2d')!;
        const lum = (rgb: number[]) => {
          const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        // Un color puede venir como rgb() o como color(srgb ...): se lee pintado.
        const prueba = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
        const leer = (color: string) => {
          prueba.clearRect(0, 0, 1, 1);
          prueba.fillStyle = color;
          prueba.fillRect(0, 0, 1, 1);
          const [r, g, b, a] = prueba.getImageData(0, 0, 1, 1).data;
          return [r!, g!, b!, a! / 255] as const;
        };
        const visibles = [...document.querySelectorAll<HTMLElement>(
          '.portada__lema, .portada__propuesta, .portada__planes, .navegacion a, .menu-boton, .marca__nombre',
        )].filter((e) => e.offsetWidth > 0);
        return visibles.map((e) => {
          const estilo = getComputedStyle(e);
          const color = lum(leer(estilo.color).slice(0, 3));
          const [fr, fg, fb, fa] = leer(estilo.backgroundColor);
          const rango = document.createRange();
          rango.selectNodeContents(e);
          let peor = Infinity;
          for (const r of rango.getClientRects()) {
            const k = lienzo.width / marco.width;
            const x = Math.max(0, Math.round((r.left - marco.left) * k));
            const y = Math.max(0, Math.round((r.top - marco.top) * k));
            const { data } = c.getImageData(x, y, Math.max(1, Math.round(r.width * k)), Math.max(1, Math.round(r.height * k)));
            for (let i = 0; i < data.length; i += 4) {
              const fondo = lum([fr, fg, fb].map((v, j) => v * fa + data[i + j]! * (1 - fa)));
              peor = Math.min(peor, (Math.max(fondo, color) + 0.05) / (Math.min(fondo, color) + 0.05));
            }
          }
          return { clase: e.className || e.textContent!, peor, minimo: e.matches('.portada__lema') ? 3 : 4.5 };
        });
      });
      expect(medidas.length).toBeGreaterThanOrEqual(4);
      for (const m of medidas) expect(m.peor, `${m.clase}, instante ${instante}`).toBeGreaterThanOrEqual(m.minimo);
    }
  });
}

for (const [ancho, alto] of [[320, 640], [390, 844], [1366, 768]] as const) {
  test(`PR12. A ${ancho}x${alto} la pausa no tapa el texto ni los botones, y es accesible`, async ({ page }) => {
    await preparar(page);
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    await estado(page, 'real');
    const pausa = (await page.locator('.escena__pausa').boundingBox())!;
    expect(pausa.height).toBeGreaterThanOrEqual(44);
    const texto = (await page.locator('.portada__acciones').boundingBox())!;
    expect(pausa.y).toBeGreaterThanOrEqual(texto.y + texto.height);
    expect(pausa.y + pausa.height).toBeLessThanOrEqual(alto);
    const resultado = await new AxeBuilder({ page }).include('.escena').analyze();
    expect(resultado.violations).toEqual([]);
  });
}

test('PR13. El menú abierto sigue a la vista al bajar por la realista', async ({ page }) => {
  await preparar(page);
  await page.setViewportSize(CELULAR);
  await page.goto('/');
  await estado(page, 'real');
  await page.getByRole('button', { name: 'Menú' }).click();
  await irA(page, 1);
  await expect(page.locator('.encabezado')).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('#menu-principal')).toHaveCSS('visibility', 'visible');
  await expect(page.locator('#menu-principal')).toHaveCSS('opacity', '1');
});

test('PR14. Sin JavaScript, la portada pintada queda completa', async ({ browser }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false, viewport: CELULAR });
  const page = await contexto.newPage();
  await page.goto('/');
  await expect(page.locator('#titulo-portada')).toBeVisible();
  await expect(page.locator('.portada__planes')).toBeVisible();
  await expect(page.locator('.escena__escenario')).toHaveCSS('visibility', 'visible');
  await expect(page.locator('.escena__lienzo')).toBeHidden();
  await expect(page.locator('.escena__pausa')).toBeHidden();
  await contexto.close();
});
