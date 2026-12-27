import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { medirContraste } from './ayudas/contraste.ts';

// Pruebas de las secciones de la landing, el pie y la accesibilidad.

const EXTERNOS = [
  /^https:\/\/wa\.me\//,
  /^https:\/\/proyecto-sportify\.vercel\.app(\/|$)/,
  /^https:\/\/convite-demo\.pages\.dev(\/|$)/,
  /^https:\/\/barberia-bahareque\.pages\.dev(\/|$)/,
  /^https:\/\/lena-y-totumo\.pages\.dev(\/|$)/,
  /^https:\/\/github\.com\//,
  /^https:\/\/www\.sic\.gov\.co(\/|$)/,
];

const PAGINA_VACIA = {
  status: 200,
  contentType: 'text/html',
  body: '<!doctype html><html><body></body></html>',
};

test.beforeEach(async ({ context }) => {
  await interceptarExternos(context);
});

async function interceptarExternos(context: BrowserContext) {
  for (const patron of EXTERNOS) {
    await context.route(patron, (ruta) => ruta.fulfill(PAGINA_VACIA));
  }
}

function bloquePlan(page: Page, nombre: string): Locator {
  return page
    .locator('#planes article')
    .filter({ has: page.getByRole('heading', { name: nombre, exact: true, level: 3 }) });
}

async function urlDeEnlace(enlace: Locator): Promise<URL> {
  const href = await enlace.getAttribute('href');
  expect(href, 'el enlace debe tener href').not.toBeNull();
  return new URL(href!);
}

test('S1. El título, el h1 y la propuesta de la portada cumplen la regla de SEO', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Páginas web y sistemas en Neiva | Pharos Dev');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    'Páginas web, perfil de Google Maps, WhatsApp con agenda y sistemas a la medida para negocios en Neiva y toda Colombia. Precios a la vista desde $150.000.',
  );

  await expect(page.locator('h1')).toHaveCount(1);
  const h1 = page.locator('#titulo-portada');
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText('Páginas web y sistemas para negocios en Neiva');
  await expect(h1).toHaveClass(/\bportada__lema\b/);

  const propuesta = page.locator('.portada__propuesta');
  await expect(propuesta).toHaveText(
    'Que tu negocio se vea desde lejos. Páginas web, Google Maps, WhatsApp con agenda y sistemas a la medida para tu negocio. Con el precio a la vista y hablando directo con quienes lo construyen.',
  );
  await expect(propuesta).toContainText(/^Que tu negocio se vea desde lejos\./);
});

test('S2. La cabeza de planes es un párrafo y los h2 y h3 van en el orden exacto', async ({
  page,
}) => {
  await page.goto('/');

  const seccionPlanes = page.locator('#planes');
  await expect(seccionPlanes).toHaveAttribute('aria-labelledby', 'titulo-planes');
  const titulo = page.locator('#titulo-planes');
  await expect(titulo).toHaveCount(1);
  await expect(titulo).toHaveJSProperty('tagName', 'SPAN');
  await expect(titulo).toHaveText('Planes con el precio a la vista.');
  const cabeza = page.locator('#planes .seccion__cabeza > p');
  await expect(cabeza).toHaveCount(1);
  await expect(cabeza).toHaveText(
    'Planes con el precio a la vista. Escoge por lo que tu negocio necesita hoy. Son precios de lanzamiento, en pesos colombianos, y el valor final queda escrito en la propuesta antes de empezar.',
  );
  await expect(seccionPlanes).toHaveAccessibleName('Planes con el precio a la vista.');
  await expect(seccionPlanes.locator('.seccion__cabeza h2')).toHaveCount(0);

  await expect(page.locator('#planes h2')).toHaveText([
    'Atrae más clientes con tu página web y Google Maps',
    'Ahorra tiempo con respuestas automáticas por WhatsApp',
    'Optimiza tu negocio con sistemas a tu medida',
    'Mantén tu página al día y suma extras',
    'Un mismo negocio, dos páginas distintas',
  ]);

  await expect(page.locator('#planes h2, #planes h3')).toHaveText([
    'Atrae más clientes con tu página web y Google Maps',
    'Faro',
    'Ágora',
    'Ahorra tiempo con respuestas automáticas por WhatsApp',
    'Kairós',
    'Hermes',
    'Optimiza tu negocio con sistemas a tu medida',
    'Dédalo',
    'Atenea',
    'Mantén tu página al día y suma extras',
    'Argos',
    'Extras',
    'Un mismo negocio, dos páginas distintas',
  ]);

  await expect(page.locator('#planes article')).toHaveCount(7);
});

test('S3. Los siete planes y los extras muestran sus textos y precios exactos', async ({ page }) => {
  await page.goto('/');

  const faro = bloquePlan(page, 'Faro');
  await expect(faro).toHaveCount(1);
  await expect(faro).toBeVisible();
  await expect(
    faro.getByText(
      'Tu landing page, tu perfil de Google Maps optimizado y SEO local básico, con dominio y hosting el primer año.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(faro.getByText('$400.000', { exact: true })).toBeVisible();
  await expect(faro).not.toContainText('desde');
  await expect(faro).not.toContainText('COP');

  const agora = bloquePlan(page, 'Ágora');
  await expect(agora).toHaveCount(1);
  await expect(
    agora.getByText('Tu tienda en línea para vender por internet.', { exact: true }),
  ).toBeVisible();
  await expect(agora.getByText('desde $1.200.000', { exact: true })).toBeVisible();
  await expect(
    agora.getByText('Más el plan de la plataforma, que pagas tú directamente.', { exact: true }),
  ).toBeVisible();

  const kairos = bloquePlan(page, 'Kairós');
  await expect(kairos).toHaveCount(1);
  await expect(kairos.locator('.plan__estado')).toHaveText('Próximamente');
  await expect(kairos.locator('.plan__estado')).toBeVisible();
  await expect(
    kairos.getByText('Citas y agendamiento por WhatsApp para barberías y salones de belleza.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(kairos.locator('.plan__precio')).toHaveText([
    /^\s*\$50\.000\/mes\s*Con hasta 2 barberos o estilistas\s*$/,
    /^\s*\$20\.000\/mes\s*Por cada barbero o estilista adicional\s*$/,
  ]);
  await expect(kairos.locator('.plan__nota')).toHaveText(
    'Todavía no está disponible. Pedir cupo no cuesta nada ni te obliga a contratarlo.',
  );
  // Solo Kairós está por salir.
  await expect(page.locator('.plan__estado')).toHaveCount(1);

  const hermes = bloquePlan(page, 'Hermes');
  await expect(hermes).toHaveCount(1);
  await expect(
    hermes.getByText('WhatsApp con agenda o chatbot para restaurantes, tiendas y otros negocios.', {
      exact: true,
    }),
  ).toBeVisible();
  const evaluacion = hermes.locator('.plan__nota');
  await expect(evaluacion).toHaveText(
    'El chatbot se evalúa con cada cliente. La mensualidad depende de tus citas y mensajes, y el montaje se cotiza según tu negocio.',
  );
  await expect(evaluacion.locator('strong')).toHaveText('El chatbot se evalúa con cada cliente.');
  await expect(
    hermes.getByText('WhatsApp Business y agendamiento', { exact: true }),
  ).toBeVisible();
  await expect(hermes.getByText('desde $150.000', { exact: true })).toBeVisible();
  await expect(
    hermes.getByText('Chatbot con agenda y recordatorios, que responde 24/7', { exact: true }),
  ).toBeVisible();
  await expect(hermes.getByText('desde $60.000/mes', { exact: true })).toBeVisible();

  const dedalo = bloquePlan(page, 'Dédalo');
  await expect(dedalo).toHaveCount(1);
  await expect(
    dedalo.getByText('Apps y sistemas a la medida: pedidos, inventario y reservas.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(dedalo.getByText('desde $1.800.000', { exact: true })).toBeVisible();

  const atenea = bloquePlan(page, 'Atenea');
  await expect(atenea).toHaveCount(1);
  await expect(
    atenea.getByText('Tableros de datos e informes de tu negocio.', { exact: true }),
  ).toBeVisible();
  await expect(atenea.getByText('desde $400.000', { exact: true })).toBeVisible();

  const argos = bloquePlan(page, 'Argos');
  await expect(argos).toHaveCount(1);
  await expect(
    argos.getByText('Mantenimiento y hosting de tu página.', { exact: true }),
  ).toBeVisible();
  await expect(argos.getByText('$35.000/mes', { exact: true })).toBeVisible();
  await expect(argos).not.toContainText('desde');
  await expect(argos).not.toContainText('COP');

  for (const nombre of ['Faro', 'Ágora', 'Kairós', 'Hermes', 'Dédalo', 'Atenea', 'Argos']) {
    await expect(bloquePlan(page, nombre), `${nombre} no debe decir COP`).not.toContainText(
      'COP',
    );
  }

  for (const nombre of ['Faro', 'Ágora', 'Kairós', 'Dédalo', 'Atenea', 'Argos']) {
    await expect(bloquePlan(page, nombre), `${nombre} no debe tener 24/7`).not.toContainText(
      '24/7',
    );
  }
  await expect(hermes).toContainText('24/7');

  const extras = page.locator('#extras');
  await expect(extras).toHaveCount(1);
  await expect(extras.locator('h3')).toHaveText('Extras');
  await expect(extras.locator('li')).toHaveCount(2);
  await expect(extras.locator('li').nth(0)).toContainText('Menú digital con QR');
  await expect(extras.locator('li').nth(0).getByText('$150.000', { exact: true })).toBeVisible();
  await expect(extras.locator('li').nth(1)).toContainText('Sección adicional');
  await expect(extras.locator('li').nth(1).getByText('$50.000', { exact: true })).toBeVisible();
  await expect(extras).not.toContainText('desde');
  await expect(extras).not.toContainText('COP');
  await expect(extras.locator('button, a')).toHaveCount(0);
});

test('S4. La aclaración de Google está visible dentro de Faro sin abrir nada', async ({ page }) => {
  await page.goto('/');
  const faro = bloquePlan(page, 'Faro');
  await expect(
    faro.getByText('No garantizamos el primer lugar en Google; creamos y optimizamos el perfil.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(faro.locator('details')).toHaveCount(0);
  await expect(faro.locator('[hidden]')).toHaveCount(0);
});

test('S5. Cada plan tiene su selector de WhatsApp con Juan y Miguel y el saludo exacto', async ({
  page,
}) => {
  await page.goto('/');

  const planes = [
    { id: 'faro', nombre: 'Faro' },
    { id: 'agora', nombre: 'Ágora' },
    {
      id: 'kairos',
      nombre: 'Kairós',
      boton: 'Pedir cupo en Kairós',
      motivo: 'quiero pedir cupo en Kairós',
    },
    { id: 'hermes', nombre: 'Hermes' },
    { id: 'dedalo', nombre: 'Dédalo' },
    { id: 'atenea', nombre: 'Atenea' },
    { id: 'argos', nombre: 'Argos' },
  ];

  for (const plan of planes) {
    const bloque = bloquePlan(page, plan.nombre);
    const boton = bloque.locator(`[popovertarget="whatsapp-${plan.id}"]`);
    await expect(boton, `botón de ${plan.nombre}`).toHaveCount(1);
    await expect(boton).toHaveText(plan.boton ?? `Pedir el plan ${plan.nombre}`);
    await expect(boton).toHaveClass(/\bboton--filete\b/);
    await expect(boton).not.toHaveClass(/\bboton--oro\b/);

    const panel = page.locator(`#whatsapp-${plan.id}`);
    await expect(panel).toHaveCount(1);
    await expect(panel).toHaveAttribute('popover', '');

    const juan = panel.locator('a[data-persona="juan"]');
    const miguel = panel.locator('a[data-persona="miguel"]');
    await expect(juan).toHaveCount(1);
    await expect(miguel).toHaveCount(1);

    for (const [enlace, nombre, numero] of [
      [juan, 'Juan', '573107740572'],
      [miguel, 'Miguel', '573203648491'],
    ] as const) {
      const url = await urlDeEnlace(enlace);
      expect(url.origin).toBe('https://wa.me');
      expect(url.pathname).toBe(`/${numero}`);
      expect(url.searchParams.get('text')).toBe(
        `Hola, ${nombre}. Vi la página de Pharos Dev y ${plan.motivo ?? `me interesa el plan ${plan.nombre}`}.`,
      );
      await expect(enlace).toHaveAttribute('target', '_blank');
      await expect(enlace).toHaveAttribute('rel', 'noopener');
    }
  }

  await expect(
    page.locator('#planes .boton--oro, #como-trabajamos .boton--oro, #trabajos .boton--oro'),
  ).toHaveCount(0);
});

test('S6. Un enlace de persona abre una sola pestaña y el panel se abre, cierra y reabre', async ({
  page,
  context,
}) => {
  await page.goto('/');
  const boton = page.locator('[popovertarget="whatsapp-faro"]');
  const panel = page.locator('#whatsapp-faro');

  await boton.click();
  await expect(panel).toBeVisible();

  const paginasAntes = context.pages().length;
  const juan = panel.locator('a[data-persona="juan"]');
  const [nueva] = await Promise.all([context.waitForEvent('page'), juan.click()]);
  await nueva.waitForLoadState();
  expect(context.pages().length).toBe(paginasAntes + 1);
  expect(nueva.url()).toContain('https://wa.me/573107740572?text=');
  await nueva.close();

  await boton.click();
  await expect(panel).toBeHidden();

  await boton.click();
  await expect(panel).toBeVisible();
  await expect(page.locator(':popover-open')).toHaveCount(1);
  await expect(page.locator('#whatsapp-faro:popover-open')).toHaveCount(1);
});

test('S7. Cómo trabajamos tiene cuatro pasos ordenados con su columna, título y texto exactos', async ({
  page,
}) => {
  await page.goto('/');

  const lista = page.locator('#como-trabajamos ol');
  await expect(lista).toHaveCount(1);
  const pasos = lista.locator(':scope > li');
  await expect(pasos).toHaveCount(4);

  await expect(pasos.locator('h3')).toHaveText([
    'Nos cuentas de tu negocio',
    'Escoges entre dos direcciones',
    'Construimos y revisas',
    'Publicamos',
  ]);
  await expect(pasos.locator('p')).toHaveText([
    'Respondes unas preguntas y hablamos en una llamada corta: qué vendes, a quién y qué necesitas que haga tu página.',
    'Te mostramos dos propuestas de diseño distintas y eliges la que más se parece a tu negocio.',
    'Armamos tu página y la ves en una dirección de prueba mientras avanza, para pedir cambios antes de publicar.',
    'La subimos con tu dominio, con la estructura que Google necesita para entender qué ofreces y dónde estás.',
  ]);

  for (let indice = 0; indice < 4; indice++) {
    const icono = pasos.nth(indice).locator('svg');
    await expect(icono, `icono del paso ${indice + 1}`).toHaveCount(1);
    await expect(icono).toHaveAttribute('aria-hidden', 'true');
    await expect(icono).toBeVisible();
  }
  await expect(page.locator('#como-trabajamos .boton--oro')).toHaveCount(0);
});

test('S8. Trabajos muestra las dos demos y los dos proyectos universitarios con sus enlaces', async ({
  page,
}) => {
  await page.goto('/');

  const trabajos = page.locator('#trabajos');
  const proyectos = trabajos.locator('article');
  await expect(proyectos).toHaveCount(4);
  await expect(trabajos.locator('h3')).toHaveText([
    'Barbería Bahareque',
    'Leña y Totumo',
    'Sportify',
    'Convite',
  ]);
  await expect(trabajos.locator('.seccion__cabeza > p')).toHaveText(
    'Dos sitios de muestra para negocios ficticios y dos proyectos universitarios, todos publicados: ábrelos y pruébalos. Los de clientes irán apareciendo aquí.',
  );

  // Cada uno dice, a la vista y en el mismo lugar, qué es: ninguno es un cliente.
  await expect(proyectos.locator('.trabajo__tipo')).toHaveText([
    'Sitio de muestra, negocio ficticio',
    'Sitio de muestra, negocio ficticio',
    'Proyecto de la Universidad Surcolombiana',
    'Proyecto de la Universidad Surcolombiana',
  ]);
  await expect(proyectos.locator('.trabajo__texto')).toHaveText([
    'Precios, horario y turnos de una barbería en Neiva: eliges el servicio, el día y la jornada, y el mensaje de WhatsApp queda escrito.',
    'Carta, horario y reservas para grupos de un asadero en Neiva. La página empieza de noche y amanece mientras bajas.',
    'Sitio para reservar canchas de vóley playa, pádel y fútbol. Lo hicimos con React y Foundation en la materia Lenguajes para la Web.',
    'App Android y vista web para eventos familiares: invitaciones con QR, confirmaciones y regalos, con Ionic, Angular y Supabase.',
  ]);
  for (const proyecto of await proyectos.all()) {
    await expect(proyecto.locator('.trabajo__tipo')).toBeVisible();
    await expect(proyecto).not.toContainText('cliente');
  }

  const enlacesEsperados = [
    { texto: 'Ver la barbería', href: 'https://barberia-bahareque.pages.dev' },
    { texto: 'Ver el restaurante', href: 'https://lena-y-totumo.pages.dev' },
    { texto: 'Ver el sitio', href: 'https://proyecto-sportify.vercel.app/' },
    { texto: 'Probar la demo', href: 'https://convite-demo.pages.dev/' },
    { texto: 'Ver el código', href: 'https://github.com/JuanFierro15/convite-app' },
  ];
  const enlaces = trabajos.getByRole('link');
  await expect(enlaces).toHaveCount(5);
  for (const esperado of enlacesEsperados) {
    const enlace = trabajos.getByRole('link', { name: esperado.texto, exact: true });
    await expect(enlace, esperado.texto).toHaveCount(1);
    await expect(enlace).toHaveAttribute('href', esperado.href);
    await expect(enlace).toHaveAttribute('target', '_blank');
    await expect(enlace).toHaveAttribute('rel', 'noopener');
  }

  await expect(trabajos.locator('.boton--oro')).toHaveCount(0);
});

test('S8c. A 832 px, si un nombre ocupa dos renglones, los dos trabajos de la fila siguen alineados', async ({
  page,
}) => {
  await page.setViewportSize({ width: 832, height: 900 });
  await page.goto('/');
  const alturas = (indice: number) =>
    page
      .locator('#trabajos article')
      .nth(indice)
      .evaluate((nodo) =>
        ['h3', '.trabajo__texto', '.boton'].map((parte) =>
          Math.round(nodo.querySelector(parte)!.getBoundingClientRect().y + scrollY),
        ),
      );
  const antes = await alturas(1);
  await page
    .locator('#trabajos h3')
    .first()
    .evaluate((titulo) => (titulo.textContent = 'Barbería Bahareque de los Andaquíes'));
  const [izquierda, derecha] = [await alturas(0), await alturas(1)];
  expect(derecha[1], 'el nombre largo sí ocupa dos renglones').toBeGreaterThan(antes[1] + 10);
  expect(izquierda).toEqual(derecha);
});

for (const ancho of [360, 768, 832, 1024, 1440]) {
  test(`S8b. Cada trabajo lleva su captura 16:10, nítida y sin saltos, a ${ancho}px`, async ({
    browser,
  }) => {
    const contexto = await browser.newContext({
      viewport: { width: ancho, height: 900 },
      deviceScaleFactor: 2,
    });
    try {
      await interceptarExternos(contexto);
      const page = await contexto.newPage();
      await page.goto('/');

      const proyectos = page.locator('#trabajos article');
      await expect(proyectos).toHaveCount(4);
      const alturaAntes = await page.locator('#trabajos').evaluate((nodo: HTMLElement) => nodo.offsetHeight);

      for (const [i, alt] of [
        /^Portada del sitio de Barbería Bahareque: /,
        /^Portada del sitio de Leña y Totumo: /,
        /^Portada del sitio de Sportify: /,
        /^Dos pantallas de Convite /,
      ].entries()) {
        const imagen = proyectos.nth(i).locator('img');
        await expect(imagen).toHaveCount(1);
        await expect(imagen).toHaveAttribute('alt', alt);
        await expect(imagen).toHaveAttribute('loading', 'lazy');
        await expect(imagen).toHaveAttribute('width', '1920');
        await expect(imagen).toHaveAttribute('height', '1200');

        await imagen.scrollIntoViewIfNeeded();
        await expect
          .poll(() => imagen.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
          .toBe(true);
        const medidas = await imagen.evaluate(async (img: HTMLImageElement) => {
          const respuesta = await fetch(img.currentSrc);
          const mapa = await createImageBitmap(await respuesta.clone().blob());
          const caja = img.getBoundingClientRect();
          return {
            ancho: caja.width,
            alto: caja.height,
            pixeles: mapa.width,
            peso: (await respuesta.arrayBuffer()).byteLength,
          };
        });
        expect(medidas.ancho / medidas.alto, 'proporción').toBeCloseTo(1.6, 1);
        expect(medidas.pixeles, 'píxeles para una pantalla 2x').toBeGreaterThanOrEqual(
          Math.floor(medidas.ancho * 2 * 0.98),
        );
        if (ancho === 360) expect(medidas.peso, 'peso en celular').toBeLessThan(80_000);
      }

      expect(
        await page.locator('#trabajos').evaluate((nodo: HTMLElement) => nodo.offsetHeight),
        'la sección no cambia de alto al cargar las imágenes',
      ).toBe(alturaAntes);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);

      if (ancho >= 832) {
        // Dos filas de dos: en cada una, todo a la misma altura y del mismo tamaño.
        const cajas = await proyectos.evaluateAll((nodos) =>
          nodos.map((nodo) =>
            ['img', 'h3', '.trabajo__tipo', '.trabajo__texto', '.boton'].map((parte) => {
              const { x, y, width } = nodo.querySelector(parte)!.getBoundingClientRect();
              return { parte, x, y, width };
            }),
          ),
        );
        for (const [izquierda, derecha] of [[0, 1], [2, 3]]) {
          for (const [i, a] of cajas[izquierda].entries()) {
            const b = cajas[derecha][i];
            expect(Math.abs(a.y - b.y), `${a.parte} a la misma altura`).toBeLessThan(1);
            expect(b.x, `${a.parte} al lado`).toBeGreaterThan(a.x);
          }
          expect(Math.abs(cajas[izquierda][0].width - cajas[derecha][0].width)).toBeLessThan(1);
        }
        expect(Math.abs(cajas[0][0].x - cajas[2][0].x), 'mismas columnas').toBeLessThan(1);
        expect(Math.abs(cajas[0][0].width - cajas[2][0].width), 'mismo tamaño').toBeLessThan(1);
      }
    } finally {
      await contexto.close();
    }
  });
}

test('S9. Contacto conserva el selector, agrega los dos WhatsApp directos y lleva el formulario', async ({
  page,
}) => {
  await page.goto('/');

  const contacto = page.locator('#contacto');
  const selector = contacto.locator('[popovertarget="whatsapp-contacto"]');
  await expect(selector).toHaveCount(1);
  await expect(contacto.locator('#whatsapp-contacto')).toHaveCount(1);

  const cabeza = contacto.locator('.seccion__cabeza');
  const directos = [
    {
      texto: 'Juan · 310 774 0572',
      base: 'https://wa.me/573107740572',
      saludo: 'Hola, Juan. Vi la página de Pharos Dev y quiero saber más.',
    },
    {
      texto: 'Miguel · 320 364 8491',
      base: 'https://wa.me/573203648491',
      saludo: 'Hola, Miguel. Vi la página de Pharos Dev y quiero saber más.',
    },
  ];
  for (const directo of directos) {
    const enlace = cabeza.getByRole('link', { name: directo.texto, exact: true });
    await expect(enlace, directo.texto).toHaveCount(1);
    await expect(enlace).toBeVisible();
    const url = await urlDeEnlace(enlace);
    expect(`${url.origin}${url.pathname}`).toBe(directo.base);
    expect(url.searchParams.get('text')).toBe(directo.saludo);
    await expect(enlace).toHaveText(directo.texto);
    await expect(enlace).toHaveClass(/\bboton--filete\b/);
    await expect(enlace).toHaveAttribute('target', '_blank');
    await expect(enlace).toHaveAttribute('rel', 'noopener');
  }

  const formulario = contacto.locator('div[data-seccion="formulario"]');
  await expect(formulario).toHaveCount(1);
  await expect(formulario.locator('form')).toHaveCount(1);
});

test('S11. El pie identifica a los responsables antes del cierre y conserva enlaces legales y año', async ({
  page,
}) => {
  await page.goto('/');

  const pie = page.locator('footer.pie');
  const textoResponsables =
    'Pharos Dev es atendida por Juan David Fierro Calderón y Miguel Ángel Medina Díaz, personas naturales, en Neiva (Huila).';
  const responsables = pie.getByText(textoResponsables, { exact: true });
  await expect(responsables).toHaveCount(1);
  await expect(responsables).toBeVisible();

  const posicion = await pie.evaluate((raiz) => {
    const parrafo = [...raiz.children].find(
      (hijo) => hijo.tagName === 'P' && hijo.textContent?.includes('Pharos Dev es atendida por'),
    );
    const final = raiz.querySelector('.pie__final');
    if (!parrafo || !final) {
      return null;
    }
    return {
      esAnteriorDirecto: parrafo.nextElementSibling === final,
      texto: parrafo.textContent?.replace(/\s+/g, ' ').trim(),
    };
  });
  expect(posicion).toEqual({
    esAnteriorDirecto: true,
    texto: textoResponsables,
  });

  const legales = [
    { texto: 'Términos y condiciones', href: '/legal/terminos' },
    { texto: 'Tratamiento de datos personales', href: '/legal/datos-personales' },
    { texto: 'Política de cookies', href: '/legal/cookies' },
    { texto: 'Reembolso y retracto', href: '/legal/reembolso' },
  ];
  for (const legal of legales) {
    const enlace = pie.getByRole('link', { name: legal.texto, exact: true });
    await expect(enlace, legal.texto).toHaveCount(1);
    await expect(enlace).toHaveAttribute('href', legal.href);
  }

  const sic = pie.getByRole('link', { name: /Superintendencia de Industria y Comercio/ });
  await expect(sic).toHaveCount(1);
  await expect(sic).toHaveAttribute('href', 'https://www.sic.gov.co');
  await expect(sic).toHaveAttribute('target', '_blank');
  await expect(sic).toHaveAttribute('rel', 'noopener');

  await expect(pie.locator('.pie__costa')).toHaveCount(1);
  await expect(pie.locator('.pie__final')).toHaveText(
    `© ${new Date().getFullYear()} Pharos Dev · Juan David Fierro y Miguel Ángel Medina`,
  );
});

test('S10. Los id de las secciones son únicos y el menú lleva a cada una', async ({ page }) => {
  await page.goto('/');

  for (const id of ['planes', 'extras', 'como-trabajamos', 'trabajos', 'contacto']) {
    await expect(page.locator(`#${id}`), `id ${id}`).toHaveCount(1);
  }

  const enlacesMenu = page.locator('.navegacion a');
  await expect(enlacesMenu).toHaveText(['Planes', 'Cómo trabajamos', 'Trabajos', 'Contacto']);
  const destinos = await enlacesMenu.evaluateAll((enlaces) =>
    enlaces.map((enlace) => {
      const href = enlace.getAttribute('href') ?? '';
      const destino = href.startsWith('#') ? document.querySelector(href) : null;
      return { href, existe: destino !== null };
    }),
  );
  expect(destinos).toEqual([
    { href: '#planes', existe: true },
    { href: '#como-trabajamos', existe: true },
    { href: '#trabajos', existe: true },
    { href: '#contacto', existe: true },
  ]);
});

test('S12. Sin desborde horizontal entre 320 y 1920 px', async ({ page }) => {
  for (const ancho of [320, 360, 768, 1280, 1440, 1920]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    const sinDesborde = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(sinDesborde, `sin desborde a ${ancho}px`).toBe(true);
  }
});

test('S13. axe sin violaciones a 360 y 1440 px con un panel de plan abierto y cerrado', async ({
  page,
}) => {
  // La escena oculta la portada al bajar; con movimiento reducido queda fija
  // y axe revisa la página completa también cuando el foco está en planes.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const ancho of [360, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');

    const cerrado = await new AxeBuilder({ page }).analyze();
    expect(cerrado.violations, `violaciones cerrado a ${ancho}px`).toEqual([]);

    for (const id of ['faro', 'kairos']) {
      await page.locator(`[popovertarget="whatsapp-${id}"]`).click();
      await expect(page.locator(`#whatsapp-${id}`)).toBeVisible();
      const abierto = await new AxeBuilder({ page }).analyze();
      expect(abierto.violations, `violaciones con el panel de ${id} a ${ancho}px`).toEqual([]);

      await page.keyboard.press('Escape');
      await expect(page.locator(`#whatsapp-${id}`)).toBeHidden();
    }
    const cerradoDeNuevo = await new AxeBuilder({ page }).analyze();
    expect(cerradoDeNuevo.violations, `violaciones tras cerrar a ${ancho}px`).toEqual([]);
  }
});

test('S14. Con Tab se llega a los siete botones de plan en orden y Enter abre su panel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const ids = ['faro', 'agora', 'kairos', 'hermes', 'dedalo', 'atenea', 'argos'];

  async function botonEnfocado(): Promise<string | null> {
    return page.evaluate(() => {
      const activo = document.activeElement;
      if (!(activo instanceof HTMLElement)) {
        return null;
      }
      return activo.getAttribute('popovertarget');
    });
  }

  let alcanzoPrimero = false;
  for (let intento = 0; intento < 40; intento++) {
    await page.keyboard.press('Tab');
    if ((await botonEnfocado()) === 'whatsapp-faro') {
      alcanzoPrimero = true;
      break;
    }
  }
  expect(alcanzoPrimero, 'Tab debe llegar al botón de Faro').toBe(true);

  for (let indice = 0; indice < ids.length; indice++) {
    const id = ids[indice];
    expect(await botonEnfocado(), `foco en whatsapp-${id}`).toBe(`whatsapp-${id}`);
    await page.keyboard.press('Enter');
    const panel = page.locator(`#whatsapp-${id}`);
    await expect(panel, `panel de ${id}`).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel, `panel de ${id} cerrado`).toBeHidden();
    if (indice < ids.length - 1) {
      await page.keyboard.press('Tab');
    }
  }

  // Las cuatro ideas de diseño van después de todos los planes.
  for (const idea of ['la-portada', 'penumbra', 'palo-de-totumo', 'kilometro-0']) {
    await page.keyboard.press('Tab');
    await expect(page.locator(`[data-abre-idea="idea-${idea}"]`)).toBeFocused();
  }
});

test('S15. Los paneles de WhatsApp de contacto y portada se leen bien abiertos a 360 y 1440 px', async ({
  page,
}) => {
  for (const ancho of [1440, 360]) {
    await page.setViewportSize({ width: ancho, height: 900 });

    for (const id of ['whatsapp-contacto', 'whatsapp-portada']) {
      await page.goto('/');
      const boton = page.locator(`[popovertarget="${id}"]`);
      const panel = page.locator(`#${id}`);

      await boton.click();
      await expect(panel, `panel ${id} visible a ${ancho}px`).toBeVisible();

      const violaciones = await new AxeBuilder({ page }).include(`#${id}`).analyze();
      expect(violaciones.violations, `violaciones en ${id} a ${ancho}px`).toEqual([]);

      const colorTitulo = await panel
        .locator('.eleccion__titulo')
        .evaluate((titulo) => getComputedStyle(titulo).color);
      expect(colorTitulo, `color del título de ${id} a ${ancho}px`).toBe('rgb(17, 47, 72)');
      const colorNota = await panel
        .locator('.eleccion__nota')
        .evaluate((nota) => getComputedStyle(nota).color);
      expect(colorNota, `color de la nota de ${id} a ${ancho}px`).toBe('rgb(79, 91, 99)');

      await page.keyboard.press('Escape');
      await expect(panel, `panel ${id} cerrado a ${ancho}px`).toBeHidden();
    }

    const colorParrafo = async (selector: string) =>
      page.locator(selector).evaluate((parrafo) => getComputedStyle(parrafo).color);
    expect(
      await colorParrafo('#planes .seccion__cabeza > p'),
      `color de la cabeza de planes a ${ancho}px`,
    ).toBe('rgb(201, 210, 216)');
    expect(
      await colorParrafo('#contacto .seccion__cabeza > p'),
      `color de la cabeza de contacto a ${ancho}px`,
    ).toBe('rgb(201, 210, 216)');
    expect(
      await colorParrafo('#como-trabajamos .seccion__cabeza > p'),
      `color de la cabeza de cómo trabajamos a ${ancho}px`,
    ).toBe('rgb(79, 91, 99)');
  }
});

test('S16. Las fotos de los pasos, del atardecer y del pie cargan al acercarse, son decorativos y no tapan enlaces', async ({
  page,
}) => {
  for (const ancho of [1440, 360]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    for (const [seccion, clase, cuantas] of [
      ['#como-trabajamos', '.paso__ventana', 4],
      ['#contacto', '.contacto__mar', 1],
      ['footer.pie', '.pie__costa', 1],
    ] as const) {
      const imagenes = page.locator(`${seccion} ${clase} img`);
      await expect(imagenes, `${clase} a ${ancho}px`).toHaveCount(cuantas);
      for (const imagen of await imagenes.all()) {
        await expect(imagen).toHaveAttribute('alt', '');
        await expect(imagen).toHaveAttribute('loading', 'lazy');
        await imagen.evaluate((nodo) => nodo.scrollIntoView({ behavior: 'instant' }));
        await expect
          .poll(() => imagen.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), {
            message: `${clase} carga a ${ancho}px`,
          })
          .toBe(true);
      }
    }
    const argos = page.locator('#planes').getByRole('button', { name: 'Pedir el plan Argos' });
    await argos.click({ trial: true });
    await page.locator('[popovertarget="whatsapp-contacto"]').click({ trial: true });
  }
});

test('S17. En computador el formulario va al lado del título de contacto, y en el celular debajo', async ({
  page,
}) => {
  // Las dos cajas se miden a la vez: el desplazamiento suave hacia #contacto sigue
  // en marcha y, medidas por separado, cada una queda con otra posición.
  const cajas = () =>
    page.locator('#contacto').evaluate((contacto) => {
      const caja = (selector: string) => {
        const { x, y, width, height } = contacto.querySelector(selector)!.getBoundingClientRect();
        return { x, y, width, height };
      };
      return { titulo: caja('#titulo-contacto'), formulario: caja('form') };
    });
  for (const ancho of [1024, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/#contacto');
    const { titulo, formulario } = await cajas();
    expect(formulario.x, `a ${ancho}px`).toBeGreaterThan(titulo.x + titulo.width);
    expect(formulario.x + formulario.width, `a ${ancho}px`).toBeLessThanOrEqual(ancho);
  }
  for (const ancho of [360, 1023]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/#contacto');
    const { titulo, formulario } = await cajas();
    expect(formulario.x, `a ${ancho}px`).toBe(titulo.x);
    expect(formulario.y, `a ${ancho}px`).toBeGreaterThan(titulo.y + titulo.height);
  }
});

for (const ancho of [1024, 1440]) {
  test(`S18. A ${ancho} px el título de contacto arranca con el formulario y el aviso sigue en su columna, sin un hueco grande`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    const m = await page.locator('#contacto').evaluate((contacto) => {
      const caja = (selector: string) => contacto.querySelector(selector)!.getBoundingClientRect();
      const [titulo, form, directos, aviso] = [
        '#titulo-contacto',
        'form',
        '.contacto__directos',
        '.formulario__aviso',
      ].map(caja);
      return {
        arranque: Math.abs(titulo.top - form.top),
        columna: Math.abs(aviso.left - titulo.left),
        entreMedio: aviso.top - directos.bottom,
        abajo: form.bottom - aviso.bottom,
      };
    });
    expect(m.arranque).toBeLessThanOrEqual(1);
    expect(m.columna).toBeLessThanOrEqual(1);
    expect(m.entreMedio).toBeLessThanOrEqual(64);
    expect(Math.abs(m.abajo), 'el aviso termina a menos de 140 px del final del formulario').toBeLessThanOrEqual(140);
  });
}

for (const ancho of [360, 1023, 1440]) {
  test(`S19. A ${ancho} px las cuatro ventanas de los pasos miden lo mismo y van alineadas`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/');
    const cajas = await page.locator('.paso__ventana').evaluateAll((ventanas) =>
      ventanas.map((ventana) => {
        const { x, y, width, height } = ventana.getBoundingClientRect();
        return { x, y: y + scrollY, ancho: width, alto: height };
      }),
    );
    expect(cajas).toHaveLength(4);
    for (const caja of cajas) {
      expect(Math.abs(caja.ancho - cajas[0].ancho)).toBeLessThanOrEqual(1);
      expect(Math.abs(caja.alto - cajas[0].alto)).toBeLessThanOrEqual(1);
    }
    const filas = new Set(cajas.map(({ y }) => Math.round(y))).size;
    expect(filas).toBe({ 360: 4, 1023: 2, 1440: 1 }[ancho]);
  });
}

for (const ancho of [320, 360, 1440, 1920]) {
  test(`S20. A ${ancho} px, de los pasos al pie todo se lee, también con errores`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const zonas = ['#como-trabajamos', '#trabajos', '#contacto', 'footer.pie'];
    const cargar = async () => {
      await page.goto('/');
      for (const zona of ['#como-trabajamos .pasos', '#trabajos', '.contacto__mar', 'form', 'footer.pie']) {
        await page.locator(zona).evaluate((nodo) => nodo.scrollIntoView({ behavior: 'instant' }));
        await page.waitForTimeout(150);
      }
      await expect(page.locator('#contacto')).toHaveClass(/\bcerca\b/);
      await page.waitForLoadState('networkidle');
    };

    await cargar();
    const vacio = await medirContraste(page, zonas);
    expect(vacio.renglones).toBeGreaterThan(80);
    expect(vacio.flojos).toEqual([]);

    await cargar();
    await page.locator('[data-enviar]').click();
    await expect(page.locator('[data-error="datos"]')).toBeVisible();
    expect((await medirContraste(page, ['#contacto'])).flojos, 'con errores').toEqual([]);
  });
}

test('S21. El pie de las páginas legales lleva la misma costa y ya no hay olas dibujadas', async ({
  page,
}) => {
  for (const ruta of ['/', '/legal/cookies/']) {
    await page.goto(ruta);
    const costa = page.locator('footer.pie .pie__costa img');
    await costa.evaluate((nodo) => nodo.scrollIntoView({ behavior: 'instant' }));
    await expect
      .poll(() => costa.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    await expect(page.locator('.olas')).toHaveCount(0);
  }
  await page.waitForLoadState('networkidle');
  const { renglones, flojos } = await medirContraste(page, ['footer.pie']);
  expect(renglones).toBeGreaterThan(8);
  expect(flojos).toEqual([]);
});

test('S22. En la hoja clara el foco es bronce en cada control, también en la confirmación', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('[data-confirmacion]').evaluate((nodo: HTMLElement) => {
    nodo.hidden = false;
  });
  await page.locator('#form-nombre').focus();
  const vistos: string[] = [];
  for (let i = 0; i < 20; i++) {
    const foco = await page.evaluate(() => {
      const nodo = document.activeElement as HTMLElement;
      const { outlineColor, outlineStyle } = getComputedStyle(nodo);
      return {
        dentro: Boolean(nodo.closest('[data-formulario], [data-confirmacion]')),
        nombre: nodo.id || nodo.textContent!.trim(),
        contorno: `${outlineStyle} ${outlineColor}`,
      };
    });
    if (!foco.dentro) break;
    expect(foco.contorno, foco.nombre).toBe('solid rgb(138, 106, 43)');
    vistos.push(foco.nombre);
    await page.keyboard.press('Tab');
  }
  for (const nombre of ['form-nombre', 'form-servicio', 'form-terminos', 'Enviar solicitud', 'Enviar otra solicitud']) {
    expect(vistos).toContain(nombre);
  }
});

test('S23. El servicio elegido se lee en su campo y, con errores, campos y casillas llevan borde rojo de 2 px', async ({
  page,
}) => {
  await page.goto('/');
  // El texto de un <select> no lo miden ni axe ni la ayuda de contraste.
  const servicio = page.locator('#form-servicio');
  await expect(servicio).toHaveCSS('color', 'rgb(17, 47, 72)');
  await expect(servicio).toHaveCSS('background-color', 'rgb(255, 255, 255)');

  await page.locator('[data-enviar]').click();
  for (const id of ['form-nombre', 'form-telefono', 'form-servicio', 'form-terminos', 'form-datos']) {
    await expect(page.locator(`#${id}`), id).toHaveCSS('border', '2px solid rgb(143, 45, 28)');
  }
  await expect(page.locator('#form-publicidad')).toHaveCSS('border', '1px solid rgb(79, 91, 99)');
});
