/** Personas del equipo con WhatsApp. Cada llamado a la acción lleva a una de ellas. */
export interface Persona {
  id: 'juan' | 'miguel';
  nombre: string;
  numero: string; // con indicativo, sin "+", para wa.me
  visible: string;
}

export const equipo: readonly Persona[] = [
  { id: 'juan', nombre: 'Juan', numero: '573107740572', visible: '310 774 0572' },
  { id: 'miguel', nombre: 'Miguel', numero: '573203648491', visible: '320 364 8491' },
];

/** Enlace de WhatsApp con un saludo ya escrito, que la persona puede cambiar. */
export function enlaceWhatsApp(persona: Persona, plan?: string): string {
  const saludo = plan
    ? `Hola, ${persona.nombre}. Vi la página de Pharos Dev y me interesa el plan ${plan}.`
    : `Hola, ${persona.nombre}. Vi la página de Pharos Dev y quiero saber más.`;
  return `https://wa.me/${persona.numero}?text=${encodeURIComponent(saludo)}`;
}
