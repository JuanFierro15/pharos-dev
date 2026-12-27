// Pone en marcha la portada realista encima de la pintada. Si algo no da, la
// pintada queda como estaba: aquí no hay nada que la persona necesite.
import horizontal from '../../../assets/portada/horizontal.bin?url';
import vertical from '../../../assets/portada/vertical.bin?url';
import { Cuadros } from './cuadros';
import { MBPS_MINIMO, motivoParaLaPintada, PANTALLA, VERTICAL, type Motivo } from './decidir';
import { leerPaquete, type Lugar, type Paquete } from './paquete';
import { Recorrido, type Partes } from './recorrido';

/** Si en este tiempo no llegó lo necesario, se deja de intentar. */
const PLAZO = 20_000;
/** Con estos bytes ya se puede medir la descarga. */
const MUESTRA = 256_000;
/** Lo que puede tardar en abrirse un cuadro, uno por uno. */
const MS_POR_CUADRO = 35;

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

const abrir = (paquete: Paquete, lugar: Lugar) => createImageBitmap(paquete.imagen(lugar)!);

/**
 * Abre cuatro cuadros, uno por uno: es la prueba de si el equipo puede. El
 * primero no cuenta, porque también paga el arranque; de los otros tres se mira
 * el del medio, para que un tropiezo suelto no decida.
 */
async function elEquipoPuede(paquete: Paquete): Promise<boolean> {
  const tiempos: number[] = [];
  for (const i of paquete.indice.base.slice(0, 4)) {
    const inicio = performance.now();
    (await abrir(paquete, paquete.indice.recorrido[i]!)).close();
    tiempos.push(performance.now() - inicio);
  }
  const [, ...resto] = tiempos;
  return resto.sort((a, b) => a - b)[1]! <= MS_POR_CUADRO;
}

/** Espera a que la persona esté arriba: la escena nunca cambia a la mitad. */
function estarArriba(signal: AbortSignal): Promise<void> {
  return new Promise((listo) => {
    const mirar = () => {
      if (window.scrollY > 2 || document.hidden) return;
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

async function mostrar(partes: Partes): Promise<void> {
  const { escena, encabezado } = partes;
  const corte = new AbortController();
  const { signal } = corte;
  let recorrido: Recorrido | null = null;
  let camino: Cuadros | null = null;

  const pintada = (motivo: Motivo) => {
    if (signal.aborted) return;
    const alto = escena.offsetHeight;
    const pasada = escena.getBoundingClientRect().bottom <= 0;
    corte.abort();
    recorrido?.cerrar();
    camino?.cerrar();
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

  const plazo = setTimeout(() => pintada('red'), PLAZO);
  try {
    const respuesta = await fetch(enVertical.matches ? vertical : horizontal, { signal, priority: 'low' });
    const inicio = performance.now();
    let medida = false;
    const equipo = { prueba: null as Promise<void> | null };
    let avisar!: (p: Paquete) => void;
    const primeros = new Promise<Paquete>((r) => (avisar = r));
    const lectura = leerPaquete(respuesta, (p) => {
      const { base, recorrido: lugares, primeros: necesarios } = p.indice;
      if (!medida && p.recibidos >= MUESTRA) {
        medida = true;
        const mbps = (p.recibidos * 8) / (performance.now() - inicio) / 1000;
        if (mbps < MBPS_MINIMO) return pintada('red');
      }
      const cuarto = lugares[base[3]!]!;
      if (!equipo.prueba && p.recibidos >= cuarto[0] + cuarto[1]) {
        equipo.prueba = elEquipoPuede(p).then((puede) => {
          if (!puede) pintada('equipo');
        });
      }
      if (p.recibidos >= necesarios) avisar(p);
      // Con la escena a la vista, lo que va llegando mejora el recorrido.
      recorrido?.despertar(true);
    });
    // Después de los primeros cuadros, un corte no daña nada: se sigue con los
    // que alcanzaron a llegar.
    lectura.catch(() => {});
    const paquete = await Promise.race([primeros, lectura.then(() => yaEsta(primeros))]);
    await equipo.prueba;
    if (signal.aborted) return;

    const { indice } = paquete;
    camino = new Cuadros(paquete, indice.recorrido, new Set(indice.base), () => recorrido?.despertar(true));
    const [dia, noche, mascara] = await Promise.all([
      abrir(paquete, indice.dia),
      abrir(paquete, indice.noche),
      abrir(paquete, indice.mascara),
      ...indice.base.map((i) => camino!.abrir(i, paquete.imagen(indice.recorrido[i]!)!)),
    ] as [Promise<ImageBitmap>, Promise<ImageBitmap>, Promise<ImageBitmap>]);
    clearTimeout(plazo);
    if (!signal.aborted) await estarArriba(signal);
    if (signal.aborted) {
      for (const f of [dia, noche, mascara]) f.close();
      return;
    }

    // El orden importa: primero el alto nuevo, después se mide y se dibuja.
    escena.dataset.portada = 'real';
    if (encabezado) encabezado.dataset.portada = 'real';
    recorrido = new Recorrido(partes, paquete, camino, { dia, noche, mascara });
    recorrido.despertar(true);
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
  void mostrar(partes);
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
