// Abre los cuadros del agua que hacen falta y suelta los demás.
import type { Lugar, Paquete } from './paquete';

const A_LA_VEZ = 2;

export class Cuadros {
  private readonly listos = new Map<number, ImageBitmap>();
  private readonly pendientes = new Set<number>();
  private readonly danados = new Set<number>();
  private querer: number[] = [];
  private cerrado = false;

  constructor(
    private readonly paquete: Paquete,
    private readonly lugares: Lugar[],
  ) {}

  /** Cuántos cuadros seguidos, desde el primero, ya llegaron. */
  get llegaron(): number {
    const falta = this.lugares.findIndex(([inicio, largo]) => inicio + largo > this.paquete.recibidos);
    return falta < 0 ? this.lugares.length : falta;
  }

  /** Pide estos cuadros, en orden de prisa, y suelta los que ya no hacen falta. */
  pedir(indices: number[]): void {
    this.querer = indices;
    for (const [i, mapa] of this.listos) {
      if (indices.includes(i)) continue;
      mapa.close();
      this.listos.delete(i);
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

  private async abrir(i: number, imagen: Blob): Promise<void> {
    this.pendientes.add(i);
    try {
      const mapa = await createImageBitmap(imagen);
      // Pudo llegar tarde: ya se cerró o el agua siguió de largo.
      if (this.cerrado || !this.querer.includes(i)) mapa.close();
      else this.listos.set(i, mapa);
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

  cerrar(): void {
    this.cerrado = true;
    for (const mapa of this.listos.values()) mapa.close();
    this.listos.clear();
    this.querer = [];
  }
}
