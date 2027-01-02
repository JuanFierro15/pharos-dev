/** El contacto de Pharos Dev, el único que muestra la página. */
export const whatsapp = {
  numero: '573161223409', // con indicativo, sin "+", para wa.me
  visible: '316 122 3409',
} as const;

export const correo = 'pharosdevsas@gmail.com';

/**
 * Lo que se le informa a quien va a escribir por WhatsApp o por correo. El
 * mismo texto va en el saludo automático de WhatsApp (docs/publicar.md): si
 * cambia aquí, cambia allá.
 */
export const avisoDatos = {
  texto:
    'Al escribirnos, usaremos tu nombre, tu número y lo que nos cuentes para responderte y cotizar. Puedes conocer, corregir o borrar tus datos.',
  enlace: 'tratamiento de datos personales',
  politica: '/legal/datos-personales',
} as const;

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
