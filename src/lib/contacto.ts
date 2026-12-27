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

/**
 * Enlace de WhatsApp con un saludo ya escrito, que la persona puede cambiar.
 * Con `cupo`, el plan todavía no se vende y el saludo pide un cupo.
 */
export function enlaceWhatsApp(persona: Persona, plan?: string, cupo = false): string {
  let motivo = 'quiero saber más';
  if (plan) motivo = cupo ? `quiero pedir cupo en ${plan}` : `me interesa el plan ${plan}`;
  const saludo = `Hola, ${persona.nombre}. Vi la página de Pharos Dev y ${motivo}.`;
  return `https://wa.me/${persona.numero}?text=${encodeURIComponent(saludo)}`;
}
