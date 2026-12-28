/** El contacto de Pharos Dev, el único que muestra la página. */
export const whatsapp = {
  numero: '573161223409', // con indicativo, sin "+", para wa.me
  visible: '316 122 3409',
} as const;

export const correo = 'pharosdevsas@gmail.com';

/**
 * Enlace de WhatsApp con un saludo ya escrito, que el visitante puede cambiar.
 * Con `cupo`, el plan todavía no se vende y el saludo pide un cupo.
 */
export function enlaceWhatsApp(plan?: string, cupo = false): string {
  let motivo = 'quiero saber más';
  if (plan) motivo = cupo ? `quiero pedir cupo en ${plan}` : `me interesa el plan ${plan}`;
  const saludo = `Hola, Pharos Dev. Vi la página y ${motivo}.`;
  return `https://wa.me/${whatsapp.numero}?text=${encodeURIComponent(saludo)}`;
}
