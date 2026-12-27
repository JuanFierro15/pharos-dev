// Dibuja la portada realista en el canvas: en reposo, la foto en alta con el
// agua en movimiento; al bajar, los cuadros del video; al final, la foto de
// noche. El recorrido va del 0 al 1 de lo que se baja por la escena.
import { Cuadros } from './cuadros';
import type { Paquete } from './paquete';

/** Hasta aquí la cámara está quieta: mientras tanto se va el texto. */
const SALE = 0.14;
/** Aquí la cámara ya llegó, y entra la foto de noche. */
const LLEGA = 0.93;
/** Milisegundos en que el dibujo alcanza al scroll: alisa la rueda del ratón. */
const SUAVIDAD = 90;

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

export interface Fotos {
  dia: ImageBitmap;
  noche: ImageBitmap;
  mascara: ImageBitmap;
}

export class Recorrido {
  private readonly c: CanvasRenderingContext2D;
  private readonly franja: CanvasRenderingContext2D;
  private readonly agua: Cuadros;
  private readonly corte = new AbortController();
  private readonly observadores: { disconnect(): void }[] = [];
  private turno = 0;
  private antes = 0;
  private posicion = -1;
  private reloj = 0;
  private pausado = false;
  private aLaVista = true;
  private sucio = true;
  // Dónde cae la imagen dentro del canvas, en sus píxeles.
  private caja = { x: 0, y: 0, ancho: 0, alto: 0 };

  constructor(
    private readonly p: Partes,
    private readonly paquete: Paquete,
    private readonly camino: Cuadros,
    private readonly fotos: Fotos,
  ) {
    const { ancho, alto, franja, agua } = paquete.indice;
    this.c = p.lienzo.getContext('2d', { alpha: false })!;
    const suelto = document.createElement('canvas');
    suelto.width = ancho;
    suelto.height = alto - franja;
    this.franja = suelto.getContext('2d')!;
    this.agua = new Cuadros(paquete, agua, new Set(), () => this.despertar(true));
    this.medir();

    const { signal } = this.corte;
    const despertar = () => this.despertar();
    window.addEventListener('scroll', despertar, { passive: true, signal });
    window.addEventListener('pageshow', () => this.despertar(true), { signal });
    document.addEventListener('visibilitychange', despertar, { signal });
    p.pausa.addEventListener('click', () => this.alternarPausa(), { signal });
    const tamano = new ResizeObserver(() => {
      this.medir();
      this.despertar(true);
    });
    tamano.observe(p.marco);
    const vista = new IntersectionObserver(([e]) => {
      this.aLaVista = e!.isIntersecting;
      this.despertar();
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

  private alternarPausa(): void {
    this.pausado = !this.pausado;
    this.p.pausa.querySelector('[data-texto]')!.textContent = this.pausado ? 'Mover el agua' : 'Pausar el agua';
    this.p.pausa.dataset.pausado = String(this.pausado);
    this.despertar();
  }

  private medir(): void {
    const { marco, escenario, lienzo } = this.p;
    const m = marco.getBoundingClientRect();
    const e = escenario.getBoundingClientRect();
    // Más píxeles que la foto no se ven mejor, solo cuestan más.
    const escala = Math.min(window.devicePixelRatio || 1, this.fotos.dia.width / e.width);
    lienzo.width = Math.round(m.width * escala);
    lienzo.height = Math.round(m.height * escala);
    this.caja = {
      x: (e.left - m.left) * escala,
      y: (e.top - m.top) * escala,
      ancho: e.width * escala,
      alto: e.height * escala,
    };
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

    const aguaViva = this.posicion < SALE && !this.pausado;
    if (aguaViva) this.reloj += lapso;
    if (!quieto || aguaViva || this.sucio) {
      this.sucio = false;
      this.dibujar();
      this.acompanar();
    }
    if ((!quieto || aguaViva) && this.aLaVista && !document.hidden) {
      this.turno = requestAnimationFrame((t) => this.paso(t));
    }
  }

  private dibujar(): void {
    const { c } = this;
    const p = this.posicion;
    const { recorrido } = this.paquete.indice;
    const cuadro = entre(p, SALE, LLEGA) * (recorrido.length - 1);
    const i = Math.floor(cuadro);
    this.camino.pedir([i, i + 1, i + 2, i - 1, i + 3, i + 4, i - 2, i + 5, i + 6, i - 3, i + 7, i - 4].filter((n) => n >= 0 && n < recorrido.length));

    // En vertical la escena empieza más abajo que el marco, para dejarle el
    // cielo al texto. Al avanzar, la cámara sube hasta llenar el marco.
    const y = this.caja.y > 0 ? this.caja.y * (1 - suave(p, SALE, 0.5)) : this.caja.y;

    const nitida = 1 - suave(p, 0.05, SALE);
    if (nitida < 1) {
      const uno = this.camino.tener(i);
      const dos = this.camino.tener(i + 1);
      if (uno && dos) {
        this.poner(uno, y, 1);
        this.poner(dos, y, cuadro - i);
      } else {
        const cercano = uno ?? this.camino.cercano(cuadro);
        if (cercano) this.poner(cercano, y, 1);
      }
    }
    if (nitida > 0) {
      this.poner(this.fotos.dia, y, nitida);
      this.ponerAgua(y, nitida);
    } else {
      this.agua.pedir([]);
    }
    const noche = suave(p, LLEGA, 1);
    if (noche > 0) this.poner(this.fotos.noche, y, noche);
    c.globalAlpha = 1;
  }

  private poner(imagen: ImageBitmap, y: number, opacidad: number): void {
    const { c, caja } = this;
    c.globalAlpha = opacidad;
    // Lo que queda libre arriba se llena con el reflejo de ese mismo cielo, que
    // es liso: así no hay corte ni rayas.
    if (y > 0) {
      c.save();
      c.scale(1, -1);
      c.drawImage(imagen, 0, 0, imagen.width, (imagen.height * y) / caja.alto, caja.x, -y - 0.5, caja.ancho, y + 0.5);
      c.restore();
    }
    c.drawImage(imagen, caja.x, y, caja.ancho, caja.alto);
  }

  private ponerAgua(y: number, opacidad: number): void {
    const { alto, franja, agua, porSegundo } = this.paquete.indice;
    const t = ((this.reloj / 1000) * porSegundo) % agua.length;
    const i = Math.floor(t);
    this.agua.pedir([0, 1, 2, 3, 4, 5].map((n) => (i + n) % agua.length));
    const uno = this.agua.tener(i);
    const dos = this.agua.tener((i + 1) % agua.length);
    // Si un cuadro no alcanzó a abrirse, queda el agua que ya estaba.
    if (uno) {
      const f = this.franja;
      const { width, height } = f.canvas;
      f.globalCompositeOperation = 'source-over';
      f.globalAlpha = 1;
      f.clearRect(0, 0, width, height);
      f.drawImage(uno, 0, 0);
      if (dos) {
        f.globalAlpha = t - i;
        f.drawImage(dos, 0, 0);
        f.globalAlpha = 1;
      }
      f.globalCompositeOperation = 'destination-in';
      f.drawImage(this.fotos.mascara, 0, 0, width, height);
    }
    const { caja } = this;
    this.c.globalAlpha = opacidad;
    this.c.drawImage(this.franja.canvas, caja.x, y + (caja.alto * franja) / alto, caja.ancho, (caja.alto * (alto - franja)) / alto);
  }

  /** El texto y el encabezado se van antes de que caiga la noche. */
  private acompanar(): void {
    const { texto, encabezado, pausa, velo } = this.p;
    const irse = suave(this.posicion, 0.04, SALE);
    for (const [parte, corrida] of [[texto, -40], [encabezado, -100], [pausa, 0]] as const) {
      if (!parte) continue;
      parte.style.opacity = String(1 - irse);
      parte.style.transform = irse > 0 && corrida ? `translateY(${irse * corrida}%)` : 'none';
      // Un botón que no se ve no recibe foco ni clics.
      parte.style.visibility = irse >= 1 ? 'hidden' : 'visible';
    }
    velo.style.opacity = String(suave(this.posicion, 0.82, 1));
  }

  cerrar(): void {
    this.corte.abort();
    cancelAnimationFrame(this.turno);
    for (const o of this.observadores) o.disconnect();
    this.agua.cerrar();
    this.camino.cerrar();
    for (const f of Object.values(this.fotos) as ImageBitmap[]) f.close();
    // Safari no suelta la memoria del canvas hasta dejarlo sin tamaño.
    this.p.lienzo.width = this.p.lienzo.height = 0;
    this.franja.canvas.width = this.franja.canvas.height = 0;
    for (const parte of [this.p.texto, this.p.encabezado, this.p.pausa, this.p.velo]) {
      parte?.style.removeProperty('opacity');
      parte?.style.removeProperty('transform');
      parte?.style.removeProperty('visibility');
    }
  }
}
