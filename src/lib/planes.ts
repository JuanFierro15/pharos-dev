/** Planes y extras de Pharos Dev, con los textos y precios aprobados. */
export interface PrecioPlan {
  concepto?: string;
  valor: string;
}

export interface Plan {
  id: 'faro' | 'agora' | 'hermes' | 'dedalo' | 'atenea' | 'argos';
  nombre: string;
  descripcion?: string;
  precios: readonly PrecioPlan[];
  nota?: string;
}

export interface GrupoPlanes {
  id: string;
  titulo: string;
  planes: readonly Plan[];
}

export interface Extra {
  nombre: string;
  valor: string;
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
        precios: [{ valor: '$400.000' }],
        nota: 'No garantizamos el primer lugar en Google; creamos y optimizamos el perfil.',
      },
      {
        id: 'agora',
        nombre: 'Ágora',
        descripcion: 'Tu tienda en línea para vender por internet.',
        precios: [{ valor: 'desde $1.200.000' }],
        nota: 'Más el plan de la plataforma, que pagas tú directamente.',
      },
    ],
  },
  {
    id: 'whatsapp',
    titulo: 'Ahorra tiempo con respuestas automáticas por WhatsApp',
    planes: [
      {
        id: 'hermes',
        nombre: 'Hermes',
        precios: [
          { concepto: 'WhatsApp Business y agendamiento', valor: 'desde $150.000' },
          {
            concepto: 'Chatbot con agenda y recordatorios, que responde 24/7',
            valor: 'desde $490.000 + $120.000/mes',
          },
        ],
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
        precios: [{ valor: 'desde $1.800.000' }],
      },
      {
        id: 'atenea',
        nombre: 'Atenea',
        descripcion: 'Tableros de datos e informes de tu negocio.',
        precios: [{ valor: 'desde $400.000' }],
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
        precios: [{ valor: '$35.000/mes' }],
      },
    ],
  },
];

export const extras: readonly Extra[] = [
  { nombre: 'Menú digital con QR', valor: '$150.000' },
  { nombre: 'Sección adicional', valor: '$50.000' },
];
