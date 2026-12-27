// Lleva la portada realista: qué se ve según cuánto se ha bajado por la escena,
// del 0 al 1. Arriba, la costa de día con el agua en movimiento; al bajar, la
// cámara se acerca al faro, cae la noche y el haz barre el mar.
import { Cuadros } from './cuadros';
import type { Paquete } from './paquete';
import type { Pintor, Toma } from './pintor';

/** Hasta aquí la cámara está quieta: mientras tanto se va el texto. */
const SALE = 0.12;
/** Aquí la cámara ya llegó. */
const LLEGA = 0.82;
/** Milisegundos en que el dibujo alcanza al scroll: alisa la rueda del ratón. */
const SUAVIDAD = 90;
/** Si solo se mueve el agua, basta con 30 dibujos por segundo. */
const SOLO_AGUA = 30;

const entre = (v: number, desde: number, hasta: number) => Math.min(1, Math.max(0, (v - desde) / (hasta - desde)));
const suave = (v: number, desde: number, hasta: number) => {
  const t = entre(v, desde, hasta);
  return t * t * (3 - 2 * t);
};

export interface Partes {
  escena: HTMLElement;
  marco: HTMLElement;
  escenario: HTMLElement;
  lienzo: HTMLCanvasElement;
  texto: HTMLElement;
  encabezado: HTMLElement | null;
  pausa: HTMLButtonElement;
  velo: HTMLElement;
}

/** Ajusta el canvas al marco y dice dónde cae la imagen, en fracciones de él. */
export function encajar({ marco, escenario, lienzo }: Partes, anchoFoto: number, nitidez: number): Toma['caja'] {
  const m = marco.getBoundingClientRect();
  const e = escenario.getBoundingClientRect();
  // Más píxeles que la foto no se ven mejor, solo cuestan más.
  const escala = Math.min(window.devicePixelRatio || 1, 2, anchoFoto / e.width) * nitidez;
  const [ancho, alto] = [Math.round(m.width * escala), Math.round(m.height * escala)];
  // Cambiar el tamaño borra el canvas: solo si hace falta.
  if (lienzo.width !== ancho) lienzo.width = ancho;
  if (lienzo.height !== alto) lienzo.height = alto;
  return { x: (e.left - m.left) / m.width, y: (e.top - m.top) / m.height, ancho: e.width / m.width, alto: e.height / m.height };
}

/** Lo que se ve en ese punto del recorrido. */
export function toma(p: number, caja: Toma['caja'], mezcla = 0): Toma {
  const camara = suave(p, SALE, LLEGA);
  return {
    // La escena empieza un poco más abajo que el marco, para dejarle el cielo al
    // texto. Al avanzar, la cámara sube hasta llenar el marco.
    caja: { ...caja, y: caja.y > 0 ? caja.y * (1 - suave(p, SALE, 0.5)) : caja.y },
    camara,
    oscuridad: entre(p, 0.2, 0.7),
    luz: suave(p, 0.38, 0.68),
    rumbo: 190 - 34 * suave(p, 0.42, 1),
    mezcla,
  };
}

export class Recorrido {
  private readonly agua: Cuadros;
  private readonly corte = new AbortController();
  private readonly observadores: { disconnect(): void }[] = [];
  /** Qué cuadro del agua tiene puesto cada textura. */
  private readonly puestos = [-1, -1];
  private caja: Toma['caja'];
  private turno = 0;
  private antes = 0;
  private dibujado = 0;
  private posicion = -1;
  /** En qué cuadro del agua va, y si va o viene. */
  private fase = 0;
  private sentido = 1;
  private pausado = false;
  private aLaVista = true;
  private sucio = true;

  constructor(
    private readonly p: Partes,
    private readonly paquete: Paquete,
    private readonly pintor: Pintor,
    private readonly anchoFoto: number,
    private readonly nitidez: number,
  ) {
    this.agua = new Cuadros(paquete, paquete.indice.agua);
    this.caja = encajar(p, anchoFoto, nitidez);

    const { signal } = this.corte;
    const despertar = () => this.despertar();
    window.addEventListener('scroll', despertar, { passive: true, signal });
    window.addEventListener('pageshow', () => this.despertar(true), { signal });
    document.addEventListener('visibilitychange', despertar, { signal });
    p.pausa.addEventListener('click', () => this.alternarPausa(), { signal });
    const tamano = new ResizeObserver(() => this.despertar(true));
    tamano.observe(p.marco);
    const vista = new IntersectionObserver((cambios) => {
      this.aLaVista = cambios.at(-1)!.isIntersecting;
      if (this.aLaVista) this.despertar();
      else this.salir();
    });
    vista.observe(p.escena);
    this.observadores.push(tamano, vista);
    // El primer dibujo va ya, sin esperar turno: el canvas nunca se ve vacío.
    this.paso(performance.now());
  }

  /** Vuelve a dibujar si hace falta; `sucio` si cambió algo más que el scroll. */
  despertar(sucio = false): void {
    this.sucio ||= sucio;
    if (this.turno || this.corte.signal.aborted || !this.aLaVista || document.hidden) return;
    this.antes = 0;
    this.turno = requestAnimationFrame((t) => this.paso(t));
  }

  /**
   * La escena salió de la vista, quizá de una vez y con el dibujo a medio
   * camino. Se termina aquí: el encabezado, que va pegado arriba, quedaría
   * encima del resto de la página.
   */
  private salir(): void {
    cancelAnimationFrame(this.turno);
    this.turno = 0;
    this.posicion = this.avance();
    this.acompanar();
    // El lienzo quedó con el dibujo de antes: al volver se dibuja de nuevo.
    this.sucio = true;
  }

  private alternarPausa(): void {
    this.pausado = !this.pausado;
    this.p.pausa.querySelector('[data-texto]')!.textContent = this.pausado ? 'Mover el agua' : 'Pausar el agua';
    this.p.pausa.dataset.pausado = String(this.pausado);
    this.despertar();
  }

  private avance(): number {
    const e = this.p.escena.getBoundingClientRect();
    return entre(-e.top, 0, e.height - this.p.marco.offsetHeight);
  }

  private paso(ahora: number): void {
    this.turno = 0;
    const lapso = this.antes ? Math.min(100, ahora - this.antes) : 16;
    this.antes = ahora;

    const meta = this.avance();
    if (this.posicion < 0) this.posicion = meta;
    this.posicion += (meta - this.posicion) * (1 - Math.exp(-lapso / SUAVIDAD));
    const quieto = Math.abs(meta - this.posicion) < 0.0004;
    if (quieto) this.posicion = meta;

    if (!this.pausado) this.correrAgua(lapso);
    if (!quieto || this.sucio || (!this.pausado && ahora - this.dibujado >= SOLO_AGUA)) {
      if (this.sucio) this.caja = encajar(this.p, this.anchoFoto, this.nitidez);
      this.sucio = false;
      this.dibujado = ahora;
      this.pintor.dibujar(toma(this.posicion, this.caja, this.moverAgua()));
      this.acompanar();
    }
    if ((!quieto || !this.pausado) && this.aLaVista && !document.hidden) {
      this.turno = requestAnimationFrame((t) => this.paso(t));
    }
  }

  /** Avanza el agua. Mientras faltan cuadros va y viene entre los que ya están. */
  private correrAgua(lapso: number): void {
    const { agua, porSegundo } = this.paquete.indice;
    const total = this.agua.llegaron;
    this.fase += (this.sentido * lapso * porSegundo) / 1000;
    if (this.fase < 0) {
      this.fase = 0;
      this.sentido = 1;
    } else if (total === agua.length) {
      this.sentido = 1;
      this.fase %= total;
    } else if (this.fase > total - 1.001) {
      this.fase = Math.max(0, total - 1.001);
      this.sentido = -1;
    }
  }

  /** Pone los dos cuadros del agua que tocan y dice cuánto va del segundo. */
  private moverAgua(): number {
    const total = this.agua.llegaron;
    if (total < 2) return 0;
    const t = this.fase;
    const i = Math.floor(t);
    const j = (i + 1) % total;
    this.agua.pedir([i, j, (i + 2) % total, (i + 3) % total, (i + 4) % total, Math.max(0, i - 1)]);
    const uno = this.agua.tener(i);
    const dos = this.agua.tener(j);
    // Si un cuadro no alcanzó a abrirse, queda el agua que ya estaba.
    if (!uno || !dos) return this.ultimaMezcla;
    // Los pares van en una textura y los impares en la otra: así cada cuadro se
    // sube una sola vez.
    const primera = (i % 2) as 0 | 1;
    const otra = (1 - primera) as 0 | 1;
    if (this.puestos[primera] !== i) this.pintor.agua(primera, uno);
    if (this.puestos[otra] !== j) this.pintor.agua(otra, dos);
    this.puestos[primera] = i;
    this.puestos[otra] = j;
    return (this.ultimaMezcla = primera === 0 ? t - i : 1 - (t - i));
  }
  private ultimaMezcla = 0;

  /** El texto y el encabezado se van antes de que caiga la noche. */
  private acompanar(): void {
    const { texto, encabezado, velo } = this.p;
    const irse = suave(this.posicion, 0.03, SALE);
    for (const [parte, corrida] of [[texto, -40], [encabezado, -100]] as const) {
      if (!parte) continue;
      parte.style.opacity = String(1 - irse);
      parte.style.transform = irse > 0 ? `translateY(${irse * corrida}%)` : 'none';
      // Un botón que no se ve no recibe foco ni clics.
      parte.style.visibility = irse >= 1 ? 'hidden' : 'visible';
    }
    velo.style.opacity = String(suave(this.posicion, 0.85, 1));
  }

  cerrar(): void {
    this.corte.abort();
    cancelAnimationFrame(this.turno);
    for (const o of this.observadores) o.disconnect();
    this.agua.cerrar();
    for (const parte of [this.p.texto, this.p.encabezado, this.p.velo]) {
      parte?.style.removeProperty('opacity');
      parte?.style.removeProperty('transform');
      parte?.style.removeProperty('visibility');
    }
  }
}
