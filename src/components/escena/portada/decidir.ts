// Qué decide entre la portada realista y la pintada, antes de bajar nada.

/** Las medidas con que la escena pintada también se anima (Escena.astro). */
export const PANTALLA =
  '(prefers-reduced-motion: no-preference) and (min-height: 36rem) and ((not (max-aspect-ratio: 6/5)) or (min-height: 40rem))';
export const VERTICAL = '(max-aspect-ratio: 6/5)';
const POCOS_DATOS = '(prefers-reduced-data: reduce)';

/** Por debajo de esto, la portada realista tardaría demasiado. */
export const MBPS_MINIMO = 1.5;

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
  downlink?: number;
}

interface Medida {
  transferSize: number;
  startTime: number;
  responseEnd: number;
}

/**
 * Velocidad con que llegó la página, o null si no se puede saber (todo estaba
 * guardado, o fue muy poco). Se cuentan los bytes sobre el tiempo en que hubo
 * algo bajando, porque las imágenes bajan a la vez.
 */
export function velocidad(medidas: Medida[]): number | null {
  const bajadas = medidas
    .filter((m) => m.transferSize > 1000 && m.responseEnd > m.startTime)
    .sort((a, b) => a.startTime - b.startTime);
  let bytes = 0;
  let ocupado = 0;
  let hasta = 0;
  for (const m of bajadas) {
    bytes += m.transferSize;
    ocupado += Math.max(0, m.responseEnd - Math.max(hasta, m.startTime));
    hasta = Math.max(hasta, m.responseEnd);
  }
  if (bytes < 100_000 || ocupado <= 0) return null;
  return (bytes * 8) / ocupado / 1000;
}

/** También el iPad, que se presenta como un Mac con pantalla táctil. */
export function esIphone(equipo: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): boolean {
  return /iPhone|iPad|iPod/.test(equipo.userAgent) || (/Macintosh/.test(equipo.userAgent) && equipo.maxTouchPoints > 1);
}

/** Por qué se queda la pintada; se anota en la escena (data-motivo). */
export type Motivo = 'pantalla' | 'iphone' | 'posicion' | 'equipo' | 'red' | 'falla';

/** El motivo para no bajar la realista, o null si conviene mostrarla. */
export function motivoParaLaPintada(): Motivo | null {
  if (!('createImageBitmap' in window) || !matchMedia(PANTALLA).matches) return 'pantalla';
  if (OBLIGADA) return null;
  if (!EN_IPHONE && esIphone(navigator)) return 'iphone';
  if (location.hash !== '' || window.scrollY > 2) return 'posicion';

  const equipo = navigator as Navigator & { connection?: Conexion; deviceMemory?: number };
  if ((equipo.deviceMemory ?? 8) < 4 || (equipo.hardwareConcurrency ?? 8) < 4) return 'equipo';

  const red = equipo.connection;
  if (red?.saveData || matchMedia(POCOS_DATOS).matches) return 'red';
  if (red?.effectiveType && red.effectiveType !== '4g') return 'red';
  // Manda lo que de verdad tardaron las imágenes: el dato del navegador es una
  // estimación, y se queda corta en un wifi normal. Sin ninguno de los dos se
  // intenta, y la descarga se corta sola si resulta lenta (iniciar.ts).
  const mbps = velocidad(performance.getEntriesByType('resource') as PerformanceResourceTiming[]) ?? red?.downlink;
  return mbps !== undefined && mbps < MBPS_MINIMO ? 'red' : null;
}
