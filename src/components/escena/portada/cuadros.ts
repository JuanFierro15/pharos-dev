// Decodifica los cuadros que hacen falta y suelta los demás: cada uno ocupa
// cerca de 4 MB de memoria una vez abierto.
import type { Lugar, Paquete } from './paquete';

const A_LA_VEZ = 4;

export class Cuadros {
  private readonly listos = new Map<number, ImageBitmap>();
  private readonly pendientes = new Set<number>();
  private readonly danados = new Set<number>();
  private querer: number[] = [];
  private cerrado = false;

  constructor(
    private readonly paquete: Paquete,
    private readonly lugares: Lugar[],
    /** Los que nunca se sueltan. */
    private readonly fijos: ReadonlySet<number>,
    private readonly alAbrir: () => void,
  ) {}

  /** Pide estos cuadros, en orden de prisa, y suelta los que ya no hacen falta. */
  pedir(indices: number[]): void {
    this.querer = indices;
    const utiles = new Set(indices);
    for (const [i, mapa] of this.listos) {
      if (!utiles.has(i) && !this.fijos.has(i)) {
        mapa.close();
        this.listos.delete(i);
      }
    }
    this.avanzar();
  }

  private avanzar(): void {
    if (this.cerrado) return;
    for (const i of this.querer) {
      if (this.pendientes.size >= A_LA_VEZ) return;
      if (this.listos.has(i) || this.pendientes.has(i) || this.danados.has(i)) continue;
      const imagen = this.lugares[i] && this.paquete.imagen(this.lugares[i]);
      if (imagen) void this.abrir(i, imagen);
    }
  }

  async abrir(i: number, imagen: Blob): Promise<void> {
    this.pendientes.add(i);
    try {
      const mapa = await createImageBitmap(imagen);
      // Pudo llegar tarde: ya se desmontó o la posición cambió.
      if (this.cerrado || !(this.fijos.has(i) || this.querer.includes(i))) mapa.close();
      else {
        this.listos.set(i, mapa);
        this.alAbrir();
      }
    } catch {
      this.danados.add(i);
    } finally {
      this.pendientes.delete(i);
      this.avanzar();
    }
  }

  tener(i: number): ImageBitmap | undefined {
    return this.listos.get(i);
  }

  /** El cuadro abierto más cercano a esa posición. */
  cercano(posicion: number): ImageBitmap | undefined {
    let mejor: ImageBitmap | undefined;
    let distancia = Infinity;
    for (const [i, mapa] of this.listos) {
      const d = Math.abs(i - posicion);
      if (d < distancia) {
        distancia = d;
        mejor = mapa;
      }
    }
    return mejor;
  }

  cerrar(): void {
    this.cerrado = true;
    for (const mapa of this.listos.values()) mapa.close();
    this.listos.clear();
    this.querer = [];
  }
}
