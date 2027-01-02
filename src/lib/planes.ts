import { demoNostos } from './nostos/demo.ts';

/**
 * Planes y extras de Pharos Dev, con los textos y precios aprobados. El
 * asistente de WhatsApp guarda una copia: si cambias algo aquí, publícalo allá
 * el mismo día.
 */
export interface PrecioPlan {
  concepto?: string;
  /** true cuando el precio es "desde" (un mínimo). */
  desde: boolean;
  /** Pago único, en pesos colombianos. */
  unico?: number;
  /** Pago mensual, en pesos colombianos. */
  mensual?: number;
  /** Pago por un año completo, en pesos colombianos. */
  anual?: number;
}

export interface Plan {
  id: 'faro' | 'agora' | 'nostos' | 'kairos' | 'hermes' | 'dedalo' | 'atenea' | 'argos';
  nombre: string;
  descripcion?: string;
  precios: readonly PrecioPlan[];
  nota?: string;
  /** Aviso que no puede pasar desapercibido: `fuerte` va en negrita. */
  aviso?: { fuerte: string; texto: string };
  /** Dirección de su demostración pública, si la tiene. */
  demo?: string;
  /** Anunciado, pero todavía no se vende: se pide cupo y no se ofrece a los buscadores. */
  proximamente?: true;
}

export interface GrupoPlanes {
  id: string;
  titulo: string;
  planes: readonly Plan[];
}

export interface Extra {
  id: 'menu-qr' | 'seccion-adicional';
  nombre: string;
  unico: number;
}

function formatearMonto(monto: number): string {
  return `$${String(monto).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

function validarMonto(monto: number | undefined, campo: 'unico' | 'mensual' | 'anual', precio: PrecioPlan): void {
  if (monto === undefined) {
    return;
  }
  if (!Number.isInteger(monto) || monto < 0) {
    const concepto = precio.concepto ? ` en "${precio.concepto}"` : '';
    throw new Error(
      `Precio inválido${concepto}: "${campo}" debe ser un entero mayor o igual que 0 y se recibió ${monto}.`,
    );
  }
}

export function formatearPrecio(precio: PrecioPlan): string {
  const { desde, unico, mensual, anual, concepto } = precio;
  if (unico === undefined && mensual === undefined && anual === undefined) {
    const detalle = concepto ? ` en "${concepto}"` : '';
    throw new Error(`Precio inválido${detalle}: debe tener "unico", "mensual" o "anual".`);
  }
  validarMonto(unico, 'unico', precio);
  validarMonto(mensual, 'mensual', precio);
  validarMonto(anual, 'anual', precio);

  const partes: string[] = [];
  if (unico !== undefined) {
    partes.push(formatearMonto(unico));
  }
  if (mensual !== undefined) {
    partes.push(`${formatearMonto(mensual)}/mes`);
  }
  if (anual !== undefined) {
    partes.push(`${formatearMonto(anual)}/año`);
  }
  return `${desde ? 'desde ' : ''}${partes.join(' + ')}`;
}

export const gruposPlanes: readonly GrupoPlanes[] = [
  {
    id: 'clientes',
    titulo: 'Atrae más clientes con tu página web y Google Maps',
    planes: [
      {
        id: 'faro',
        nombre: 'Faro',
        descripcion:
          'Tu landing page, tu perfil de Google Maps optimizado y SEO local básico, con dominio y hosting el primer año.',
        precios: [{ desde: false, unico: 400000 }],
        nota: 'No garantizamos el primer lugar en Google; creamos y optimizamos el perfil.',
      },
      {
        id: 'agora',
        nombre: 'Ágora',
        descripcion: 'Tu tienda en línea para vender por internet.',
        precios: [{ desde: true, unico: 1200000 }],
        nota: 'Más el plan de la plataforma, que pagas tú directamente.',
      },
    ],
  },
  {
    id: 'fidelizacion',
    titulo: 'Haz que tus clientes vuelvan',
    planes: [
      {
        id: 'nostos',
        nombre: 'Nostos',
        descripcion:
          'Tarjeta de sellos en una página web para lavaderos, barberías, cafés y tiendas. Tus clientes no instalan nada.',
        precios: [
          { concepto: 'Por local, sin pago inicial', desde: false, mensual: 29900 },
          { concepto: 'Si pagas el año completo', desde: false, anual: 299000 },
        ],
        demo: demoNostos,
        nota: 'El precio incluye la tarjeta con el diseño de tu negocio, sin límite de clientes. Con Kairós, son $15.000 al mes.',
      },
    ],
  },
  {
    id: 'whatsapp',
    titulo: 'Ahorra tiempo con respuestas automáticas por WhatsApp',
    planes: [
      {
        id: 'kairos',
        nombre: 'Kairós',
        descripcion:
          'Citas por WhatsApp para barberías y salones de belleza. Tu cliente escribe, escoge su hora y la cita queda en tu agenda.',
        precios: [
          { concepto: 'Con hasta 2 barberos o estilistas', desde: false, mensual: 50000 },
          { concepto: 'Por cada barbero o estilista adicional', desde: false, mensual: 20000 },
        ],
        nota: 'Sin pago inicial. Lo que Meta cobre por mensajes va aparte, y solo si lo aceptas antes.',
        aviso: {
          fuerte: 'Todavía no está disponible.',
          texto: 'Pedir cupo no cuesta nada ni te obliga a contratarlo.',
        },
        demo: 'https://kairos-demo.pharosdev.workers.dev',
        proximamente: true,
      },
      {
        id: 'hermes',
        nombre: 'Hermes',
        descripcion: 'WhatsApp con agenda o chatbot para restaurantes, tiendas y otros negocios.',
        precios: [
          { concepto: 'WhatsApp Business y agendamiento', desde: true, unico: 150000 },
          {
            concepto: 'Chatbot con agenda, que responde 24/7',
            desde: true,
            mensual: 60000,
          },
        ],
        aviso: {
          fuerte: 'El chatbot se evalúa con cada cliente.',
          texto:
            'La mensualidad depende de tus citas y mensajes, y el montaje se cotiza según tu negocio.',
        },
      },
    ],
  },
  {
    id: 'sistemas',
    titulo: 'Optimiza tu negocio con sistemas a tu medida',
    planes: [
      {
        id: 'dedalo',
        nombre: 'Dédalo',
        descripcion: 'Apps y sistemas a la medida: pedidos, inventario y reservas.',
        precios: [{ desde: true, unico: 1800000 }],
      },
      {
        id: 'atenea',
        nombre: 'Atenea',
        descripcion: 'Tableros de datos e informes de tu negocio.',
        precios: [{ desde: true, unico: 400000 }],
      },
    ],
  },
  {
    id: 'mantenimiento',
    titulo: 'Mantén tu página al día y suma extras',
    planes: [
      {
        id: 'argos',
        nombre: 'Argos',
        descripcion: 'Mantenimiento y hosting de tu página.',
        precios: [{ desde: false, mensual: 35000 }],
      },
    ],
  },
];

export const extras: readonly Extra[] = [
  { id: 'menu-qr', nombre: 'Menú digital con QR', unico: 150000 },
  { id: 'seccion-adicional', nombre: 'Sección adicional', unico: 50000 },
];
