/** Datos estructurados (JSON-LD) del negocio local, armados desde el catálogo. */
import { gruposPlanes, extras } from './planes';
import type { PrecioPlan } from './planes';
import { correo, whatsapp } from './contacto';

function especificacionesPrecio(precio: PrecioPlan): Record<string, unknown>[] {
  const especificaciones: Record<string, unknown>[] = [];

  if (precio.unico !== undefined) {
    especificaciones.push({
      '@type': 'PriceSpecification',
      ...(precio.desde ? { minPrice: precio.unico } : { price: precio.unico }),
      priceCurrency: 'COP',
    });
  }

  if (precio.mensual !== undefined) {
    especificaciones.push({
      '@type': 'UnitPriceSpecification',
      ...(precio.desde ? { minPrice: precio.mensual } : { price: precio.mensual }),
      priceCurrency: 'COP',
      referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
    });
  }

  if (precio.anual !== undefined) {
    especificaciones.push({
      '@type': 'UnitPriceSpecification',
      ...(precio.desde ? { minPrice: precio.anual } : { price: precio.anual }),
      priceCurrency: 'COP',
      referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'ANN' },
    });
  }

  return especificaciones;
}

export function negocioJsonLd(sitio: URL, descripcion: string): Record<string, unknown> {
  const ofertas: Record<string, unknown>[] = [];

  for (const grupo of gruposPlanes) {
    for (const plan of grupo.planes) {
      // Google solo recibe lo que ya se puede contratar.
      if (plan.proximamente) continue;
      for (const precio of plan.precios) {
        const nombre = precio.concepto ? `${plan.nombre}: ${precio.concepto}` : plan.nombre;
        ofertas.push({
          '@type': 'Offer',
          name: nombre,
          ...(plan.descripcion ? { description: plan.descripcion } : {}),
          itemOffered: { '@type': 'Service', name: nombre },
          priceSpecification: especificacionesPrecio(precio),
        });
      }
    }
  }

  for (const extra of extras) {
    ofertas.push({
      '@type': 'Offer',
      name: extra.nombre,
      itemOffered: { '@type': 'Service', name: extra.nombre },
      priceSpecification: [
        {
          '@type': 'PriceSpecification',
          price: extra.unico,
          priceCurrency: 'COP',
        },
      ],
    });
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: 'Pharos Dev',
    description: descripcion,
    url: new URL('/', sitio).href,
    image: new URL('/og-costa.jpg', sitio).href,
    telephone: `+57 ${whatsapp.visible}`,
    email: correo,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Neiva',
      addressRegion: 'Huila',
      addressCountry: 'CO',
    },
    areaServed: [{ '@type': 'Country', name: 'Colombia' }, 'Remoto'],
    currenciesAccepted: 'COP',
    makesOffer: ofertas,
  };
}
