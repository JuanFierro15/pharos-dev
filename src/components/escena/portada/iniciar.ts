// Pone en marcha la portada realista encima de la pintada. Si algo no da, la
// pintada queda como estaba: aquí no hay nada que la persona necesite.
import horizontal from '../../../assets/portada/horizontal.bin?url';
import vertical from '../../../assets/portada/vertical.bin?url';
import { motivoParaLaPintada, OBLIGADA, PANTALLA, VERTICAL, type Motivo } from './decidir';
import { leerPaquete, type Paquete } from './paquete';
import { Pintor, unCuadro } from './pintor';
import { encajar, Recorrido, toma, type Partes } from './recorrido';

/** Si en este tiempo no llegó lo necesario, se deja de intentar. */
const PLAZO = 20_000;
/** Lo que puede tardar un dibujo. Si se pasa, se prueba con menos píxeles. */
const MS_POR_DIBUJO = 14;
const NITIDECES = [1, 0.7, 0.5];

function buscarPartes(): Partes | null {
  const escena = document.querySelector<HTMLElement>('.escena');
  const de = <T extends HTMLElement>(selector: string) => escena?.querySelector<T>(selector) ?? null;
  const marco = de('.escena__marco');
  const escenario = de('.escena__escenario');
  const lienzo = de<HTMLCanvasElement>('.escena__lienzo');
  const texto = de('.escena__cel--texto');
  const pausa = de<HTMLButtonElement>('.escena__pausa');
  const velo = de('.escena__velo');
  if (!escena || !marco || !escenario || !lienzo || !texto || !pausa || !velo) return null;
  return { escena, marco, escenario, lienzo, texto, pausa, velo, encabezado: document.querySelector('.encabezado') };
}

/**
 * La mayor nitidez con que este equipo dibuja sin trabarse, o null si con
 * ninguna. Se mide en la mitad del recorrido, donde hay más por dibujar.
 */
async function nitidezPosible(partes: Partes, pintor: Pintor, anchoFoto: number, signal: AbortSignal): Promise<number | null> {
  for (const nitidez of NITIDECES) {
    const ms = pintor.medir(toma(0.6, encajar(partes, anchoFoto, nitidez)));
    partes.escena.dataset.ms = ms.toFixed(1);
    if (ms <= MS_POR_DIBUJO) return nitidez;
    await unCuadro();
    if (signal.aborted) return null;
  }
  return null;
}

/**
 * Dice si alguien acaba de tocar un enlace que lleva más abajo y la página
 * todavía no se movió. El salto va a donde la sección está en ese momento: si
 * la escena crece antes de que arranque, se queda corto.
 */
function vigilarSaltos(signal: AbortSignal): () => boolean {
  let saltando = false;
  document.addEventListener(
    'click',
    (e) => {
      const enlace = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href*="#"]') : null;
      if (!enlace || enlace.pathname !== location.pathname || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (document.getElementById(enlace.hash.slice(1))) saltando = true;
    },
    { signal },
  );
  window.addEventListener('scroll', () => (saltando &&= window.scrollY <= 2), { passive: true, signal });
  return () => saltando;
}

/** Espera a que la persona esté arriba: la escena nunca cambia a la mitad. */
function estarArriba(saltando: () => boolean, signal: AbortSignal): Promise<void> {
  return new Promise((listo) => {
    const mirar = () => {
      if (window.scrollY > 2 || document.hidden || saltando()) return;
      window.removeEventListener('scroll', mirar);
      document.removeEventListener('visibilitychange', mirar);
      listo();
    };
    window.addEventListener('scroll', mirar, { passive: true, signal });
    document.addEventListener('visibilitychange', mirar, { signal });
    signal.addEventListener('abort', () => listo(), { once: true });
    mirar();
  });
}

async function mostrar(partes: Partes, obligada: boolean): Promise<void> {
  const { escena, encabezado, lienzo } = partes;
  const corte = new AbortController();
  const { signal } = corte;
  const saltando = vigilarSaltos(signal);
  let recorrido: Recorrido | null = null;
  let pintor: Pintor | null = null;

  const pintada = (motivo: Motivo) => {
    if (signal.aborted) return;
    const alto = escena.offsetHeight;
    const pasada = escena.getBoundingClientRect().bottom <= 0;
    corte.abort();
    recorrido?.cerrar();
    pintor?.cerrar();
    escena.dataset.portada = 'pintada';
    escena.dataset.motivo = motivo;
    if (encabezado) delete encabezado.dataset.portada;
    // La escena se acorta: quien ya iba más abajo sigue viendo lo mismo.
    // Algunos navegadores ya lo corrigen solos: se apaga para no hacerlo dos veces.
    const pagina = document.documentElement.style;
    pagina.overflowAnchor = 'none';
    const cambio = escena.offsetHeight - alto;
    if (recorrido && pasada && cambio) window.scrollBy({ top: cambio, behavior: 'instant' });
    requestAnimationFrame(() => requestAnimationFrame(() => pagina.removeProperty('overflow-anchor')));
  };

  // Menos movimiento, una ventana más baja o el celular girado.
  const enVertical = matchMedia(VERTICAL);
  for (const medida of [matchMedia(PANTALLA), enVertical]) {
    medida.addEventListener('change', () => pintada('pantalla'), { signal });
  }

  const plazo = setTimeout(() => pintada('demora'), PLAZO);
  try {
    const respuesta = await fetch(enVertical.matches ? vertical : horizontal, { signal, priority: 'low' });
    let avisar!: (p: Paquete) => void;
    const primeros = new Promise<Paquete>((r) => (avisar = r));
    const lectura = leerPaquete(respuesta, (p) => {
      if (p.recibidos >= p.indice.primeros) avisar(p);
    });
    // Con las fotos ya abajo, un corte no daña nada: el agua sigue con los
    // cuadros que alcanzaron a llegar.
    lectura.catch(() => {});
    const paquete = await Promise.race([primeros, lectura.then(() => yaEsta(primeros))]);
    clearTimeout(plazo);
    // Encender la gráfica puede trabar la página un momento: se hace con la
    // persona quieta arriba, no mientras baja.
    await estarArriba(saltando, signal);
    if (signal.aborted) return;

    const { indice } = paquete;
    const [dia, noche, mascara] = (await Promise.all(
      [indice.dia, indice.noche, indice.mascara].map((lugar) => createImageBitmap(paquete.imagen(lugar)!)),
    )) as [ImageBitmap, ImageBitmap, ImageBitmap];
    const anchoFoto = dia.width;
    try {
      if (signal.aborted) return;
      lienzo.addEventListener('webglcontextlost', () => pintada('falla'), { signal });
      pintor = new Pintor(lienzo, indice);
      await pintor.preparar({ dia, noche, mascara }, signal);
    } finally {
      for (const foto of [dia, noche, mascara]) foto.close();
    }
    if (signal.aborted) return;
    const nitidez = (await nitidezPosible(partes, pintor, anchoFoto, signal)) ?? (obligada ? NITIDECES.at(-1)! : null);
    if (signal.aborted) return;
    if (nitidez === null) return pintada('equipo');
    await estarArriba(saltando, signal);
    if (signal.aborted) return;

    // El orden importa: primero el alto nuevo, después se mide y se dibuja.
    escena.dataset.portada = 'real';
    if (encabezado) encabezado.dataset.portada = 'real';
    recorrido = new Recorrido(partes, paquete, pintor, anchoFoto, nitidez);
  } catch {
    pintada('falla');
  } finally {
    clearTimeout(plazo);
  }
}

/** El archivo terminó: o ya estaba lo necesario, o llegó incompleto. */
function yaEsta(primeros: Promise<Paquete>): Promise<Paquete> {
  return Promise.race([primeros, Promise.reject(new Error('El archivo de la portada llegó incompleto'))]);
}

function empezar(): void {
  const partes = buscarPartes();
  if (!partes) return;
  const motivo = motivoParaLaPintada();
  if (motivo) {
    partes.escena.dataset.portada = 'pintada';
    partes.escena.dataset.motivo = motivo;
    return;
  }
  partes.escena.dataset.portada = 'cargando';
  void mostrar(partes, OBLIGADA);
}

function conCalma(): void {
  // Safari no tiene requestIdleCallback.
  if ('requestIdleCallback' in window) requestIdleCallback(empezar, { timeout: 2000 });
  else setTimeout(empezar, 300);
}

function cuandoSeVea(): void {
  if (!document.hidden) return conCalma();
  document.addEventListener('visibilitychange', conCalma, { once: true });
}

if (document.readyState === 'complete') cuandoSeVea();
else window.addEventListener('load', cuandoSeVea, { once: true });
