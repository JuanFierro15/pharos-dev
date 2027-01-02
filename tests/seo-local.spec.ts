import { test, expect } from '@playwright/test';
import sharp from 'sharp';
import { formatearPrecio } from '../src/lib/planes.ts';

// Pruebas del SEO local: JSON-LD del negocio, descripción, íconos y formato de precios.

const DESCRIPCION =
  'Páginas web, Google Maps, citas por WhatsApp, tarjeta de sellos y sistemas a la medida para negocios en Neiva y toda Colombia. Con el precio a la vista.';

const JSON_LD_ESPERADO = {
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name: 'Pharos Dev',
  description: DESCRIPCION,
  url: 'https://ejemplo.com/',
  image: 'https://ejemplo.com/og-costa.jpg',
  telephone: '+57 316 122 3409',
  email: 'pharosdevsas@gmail.com',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Neiva',
    addressRegion: 'Huila',
    addressCountry: 'CO',
  },
  areaServed: [{ '@type': 'Country', name: 'Colombia' }, 'Remoto'],
  currenciesAccepted: 'COP',
  makesOffer: [
    {
      '@type': 'Offer',
      name: 'Faro',
      description:
        'Tu landing page, tu perfil de Google Maps optimizado y SEO local básico, con dominio y hosting el primer año.',
      itemOffered: { '@type': 'Service', name: 'Faro' },
      priceSpecification: [
        { '@type': 'PriceSpecification', price: 400000, priceCurrency: 'COP' },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Ágora',
      description: 'Tu tienda en línea para vender por internet.',
      itemOffered: { '@type': 'Service', name: 'Ágora' },
      priceSpecification: [
        { '@type': 'PriceSpecification', minPrice: 1200000, priceCurrency: 'COP' },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Nostos: Por local, sin pago inicial',
      description:
        'Tarjeta de sellos en una página web para lavaderos, barberías, cafés y tiendas. Tus clientes no instalan nada.',
      itemOffered: { '@type': 'Service', name: 'Nostos: Por local, sin pago inicial' },
      priceSpecification: [
        {
          '@type': 'UnitPriceSpecification',
          price: 29900,
          priceCurrency: 'COP',
          referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
        },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Nostos: Si pagas el año completo',
      description:
        'Tarjeta de sellos en una página web para lavaderos, barberías, cafés y tiendas. Tus clientes no instalan nada.',
      itemOffered: { '@type': 'Service', name: 'Nostos: Si pagas el año completo' },
      priceSpecification: [
        {
          '@type': 'UnitPriceSpecification',
          price: 299000,
          priceCurrency: 'COP',
          referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'ANN' },
        },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Kairós: Con hasta 2 barberos o estilistas',
      description:
        'Citas por WhatsApp para barberías y salones de belleza. Tu cliente escribe, escoge su hora y la cita queda en tu agenda.',
      itemOffered: { '@type': 'Service', name: 'Kairós: Con hasta 2 barberos o estilistas' },
      priceSpecification: [
        {
          '@type': 'UnitPriceSpecification',
          price: 50000,
          priceCurrency: 'COP',
          referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
        },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Kairós: Por cada barbero o estilista adicional',
      description:
        'Citas por WhatsApp para barberías y salones de belleza. Tu cliente escribe, escoge su hora y la cita queda en tu agenda.',
      itemOffered: { '@type': 'Service', name: 'Kairós: Por cada barbero o estilista adicional' },
      priceSpecification: [
        {
          '@type': 'UnitPriceSpecification',
          price: 20000,
          priceCurrency: 'COP',
          referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
        },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Hermes: WhatsApp Business y agendamiento',
      description: 'WhatsApp con agenda o chatbot para restaurantes, tiendas y otros negocios.',
      itemOffered: { '@type': 'Service', name: 'Hermes: WhatsApp Business y agendamiento' },
      priceSpecification: [
        { '@type': 'PriceSpecification', minPrice: 150000, priceCurrency: 'COP' },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Hermes: Chatbot con agenda, que responde 24/7',
      description: 'WhatsApp con agenda o chatbot para restaurantes, tiendas y otros negocios.',
      itemOffered: {
        '@type': 'Service',
        name: 'Hermes: Chatbot con agenda, que responde 24/7',
      },
      priceSpecification: [
        {
          '@type': 'UnitPriceSpecification',
          minPrice: 60000,
          priceCurrency: 'COP',
          referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
        },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Dédalo',
      description: 'Apps y sistemas a la medida: pedidos, inventario y reservas.',
      itemOffered: { '@type': 'Service', name: 'Dédalo' },
      priceSpecification: [
        { '@type': 'PriceSpecification', minPrice: 1800000, priceCurrency: 'COP' },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Atenea',
      description: 'Tableros de datos e informes de tu negocio.',
      itemOffered: { '@type': 'Service', name: 'Atenea' },
      priceSpecification: [
        { '@type': 'PriceSpecification', minPrice: 400000, priceCurrency: 'COP' },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Argos',
      description: 'Mantenimiento y hosting de tu página.',
      itemOffered: { '@type': 'Service', name: 'Argos' },
      priceSpecification: [
        {
          '@type': 'UnitPriceSpecification',
          price: 35000,
          priceCurrency: 'COP',
          referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
        },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Menú digital con QR',
      itemOffered: { '@type': 'Service', name: 'Menú digital con QR' },
      priceSpecification: [
        { '@type': 'PriceSpecification', price: 150000, priceCurrency: 'COP' },
      ],
    },
    {
      '@type': 'Offer',
      name: 'Sección adicional',
      itemOffered: { '@type': 'Service', name: 'Sección adicional' },
      priceSpecification: [
        { '@type': 'PriceSpecification', price: 50000, priceCurrency: 'COP' },
      ],
    },
  ],
};

function capturarError(fn: () => unknown): Error {
  let capturado: unknown;
  try {
    fn();
  } catch (error) {
    capturado = error;
  }
  expect(capturado, 'se esperaba que la función lanzara un Error').toBeInstanceOf(Error);
  return capturado as Error;
}

test('P1. El inicio tiene un solo JSON-LD con el negocio local y las trece ofertas', async ({
  page,
}) => {
  await page.goto('/');

  const scripts = page.locator('script[type="application/ld+json"]');
  await expect(scripts).toHaveCount(1);

  const contenido = await scripts.first().textContent();
  expect(contenido).not.toBeNull();
  const datos = JSON.parse(contenido!) as Record<string, unknown>;
  expect(datos).toEqual(JSON_LD_ESPERADO);
});

test('P2. La meta description es la acordada y coincide con la del JSON-LD', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    DESCRIPCION,
  );
  const contenido = await page.locator('script[type="application/ld+json"]').textContent();
  const datos = JSON.parse(contenido ?? '') as { description?: unknown };
  expect(datos.description).toBe(DESCRIPCION);
});

test('P3. Los íconos se enlazan en inicio y 404, y existen con tipo de imagen', async ({
  page,
  request,
}) => {
  for (const url of ['/', '/no-existe']) {
    await page.goto(url);

    await expect(
      page.locator('link[rel="icon"], link[rel="apple-touch-icon"]'),
      `íconos en ${url}`,
    ).toHaveCount(3);

    const ico = page.locator('link[rel="icon"][href="/favicon.ico"]');
    await expect(ico, `favicon.ico en ${url}`).toHaveCount(1);
    await expect(ico).toHaveAttribute('sizes', '48x48');

    const png = page.locator('link[rel="icon"][href="/favicon.png"]');
    await expect(png, `favicon.png en ${url}`).toHaveCount(1);
    await expect(png).toHaveAttribute('type', 'image/png');
    await expect(png).toHaveAttribute('sizes', '96x96');

    const apple = page.locator('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]');
    await expect(apple, `apple-touch-icon en ${url}`).toHaveCount(1);
  }

  for (const href of ['/favicon.ico', '/favicon.png', '/apple-touch-icon.png']) {
    const respuesta = await request.get(href);
    expect(respuesta.status(), `${href} debe responder 200`).toBe(200);
    const tipo = respuesta.headers()['content-type'] ?? '';
    expect(tipo.toLowerCase(), `content-type de ${href}`).toMatch(/^image\//);
  }
});

test('P4. La imagen para compartir es un JPEG de 1200x630 y og:image usa el origen del sitio', async ({
  page,
  request,
}) => {
  await page.goto('/');

  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://ejemplo.com/og-costa.jpg',
  );
  const respuesta = await request.get('/og-costa.jpg');
  expect(respuesta.status()).toBe(200);
  expect(respuesta.headers()['content-type']).toBe('image/jpeg');
  const imagen = await respuesta.body();
  expect(imagen.length, 'WhatsApp no muestra las pesadas').toBeLessThan(300_000);
  const { width, height } = await sharp(imagen).metadata();
  expect([width, height]).toEqual([1200, 630]);

  // Los enlaces que ya se enviaron siguen usando la imagen anterior.
  expect((await request.get('/og.jpg')).status()).toBe(200);
});

test('P5. formatearPrecio da el texto exacto de cada combinación de precio', () => {
  expect(formatearPrecio({ desde: false, unico: 400000 })).toBe('$400.000');
  expect(formatearPrecio({ desde: true, unico: 1200000 })).toBe('desde $1.200.000');
  expect(formatearPrecio({ desde: false, mensual: 35000 })).toBe('$35.000/mes');
  expect(formatearPrecio({ desde: false, anual: 299000 })).toBe('$299.000/año');
  expect(formatearPrecio({ desde: true, unico: 490000, mensual: 120000 })).toBe(
    'desde $490.000 + $120.000/mes',
  );
  expect(formatearPrecio({ desde: false, unico: 999 })).toBe('$999');
  expect(formatearPrecio({ desde: false, unico: 1000 })).toBe('$1.000');
  expect(formatearPrecio({ desde: false, unico: 1000000 })).toBe('$1.000.000');
  expect(formatearPrecio({ desde: false, unico: 0 })).toBe('$0');
});

test('P6. formatearPrecio lanza Error ante montos inválidos o ausentes y nombra el concepto', () => {
  const sinMontos = capturarError(() => formatearPrecio({ desde: false }));
  expect(sinMontos.message).toContain('debe tener "unico", "mensual" o "anual"');

  const sinMontosConConcepto = capturarError(() =>
    formatearPrecio({ desde: true, concepto: 'WhatsApp Business y agendamiento' }),
  );
  expect(sinMontosConConcepto.message).toContain('WhatsApp Business y agendamiento');

  const negativo = capturarError(() =>
    formatearPrecio({
      desde: false,
      concepto: 'Chatbot con agenda, que responde 24/7',
      unico: -1,
    }),
  );
  expect(negativo.message).toContain('Chatbot con agenda, que responde 24/7');
  expect(negativo.message).toContain('unico');
  expect(negativo.message).toContain('-1');

  const decimal = capturarError(() => formatearPrecio({ desde: false, unico: 1500.5 }));
  expect(decimal.message).toContain('unico');
  expect(decimal.message).toContain('1500.5');

  const noNumero = capturarError(() => formatearPrecio({ desde: false, mensual: Number.NaN }));
  expect(noNumero.message).toContain('mensual');
  expect(noNumero.message).toContain('NaN');

  const anualNegativo = capturarError(() => formatearPrecio({ desde: false, anual: -299000 }));
  expect(anualNegativo.message).toContain('anual');
  expect(anualNegativo.message).toContain('-299000');
});
