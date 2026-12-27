// Qué decide entre la portada realista y la pintada, antes de bajar nada.

/** Las medidas con que la escena pintada también se anima (Escena.astro). */
export const PANTALLA =
  '(prefers-reduced-motion: no-preference) and (min-height: 36rem) and ((not (max-aspect-ratio: 6/5)) or (min-height: 40rem))';
export const VERTICAL = '(max-aspect-ratio: 6/5)';
const POCOS_DATOS = '(prefers-reduced-data: reduce)';

/**
 * Interruptor: en iPhone y iPad se queda la pintada hasta probar la realista en
 * uno de verdad. Safari cierra la página si gasta mucha memoria, y eso no se ve
 * en ningún simulador. Para activarla, cambiar a true.
 */
export const EN_IPHONE = false;

/** Con ?portada=real se prueba en un equipo o una conexión que la dejaría por fuera. */
export const OBLIGADA = new URLSearchParams(location.search).get('portada') === 'real';

interface Conexion {
  saveData?: boolean;
  effectiveType?: string;
}

/** También el iPad, que se presenta como un Mac con pantalla táctil. */
export function esIphone(equipo: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): boolean {
  return /iPhone|iPad|iPod/.test(equipo.userAgent) || (/Macintosh/.test(equipo.userAgent) && equipo.maxTouchPoints > 1);
}

/** Por qué se queda la pintada; se anota en la escena (data-motivo). */
export type Motivo = 'pantalla' | 'iphone' | 'posicion' | 'equipo' | 'ahorro' | 'red' | 'demora' | 'falla';

/** El motivo para no bajar la realista, o null si conviene mostrarla. */
export function motivoParaLaPintada(): Motivo | null {
  if (!('createImageBitmap' in window) || !matchMedia(PANTALLA).matches) return 'pantalla';
  if (OBLIGADA) return null;
  if (!EN_IPHONE && esIphone(navigator)) return 'iphone';
  if (location.hash !== '' || window.scrollY > 2) return 'posicion';

  const equipo = navigator as Navigator & { connection?: Conexion; deviceMemory?: number };
  // Lo demás del equipo se mide dibujando (iniciar.ts).
  if ((equipo.deviceMemory ?? 8) < 2) return 'equipo';

  // La velocidad que calcula el navegador no cuenta: se queda corta en un wifi
  // normal, y esperar no cuesta nada con la pintada ya a la vista.
  const red = equipo.connection;
  if (red?.saveData || matchMedia(POCOS_DATOS).matches) return 'ahorro';
  return red?.effectiveType && red.effectiveType !== '4g' ? 'red' : null;
}
