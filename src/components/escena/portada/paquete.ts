// El archivo de la portada realista: un índice y las imágenes WebP seguidas. Se
// lee a medida que llega, para mostrar la escena sin esperar el archivo entero.
// Lo arma scripts/portada.mjs.

/** Dónde empieza y cuánto mide una imagen. */
export type Lugar = [inicio: number, largo: number];

export interface Indice {
  ancho: number;
  alto: number;
  /** Fila donde empieza la franja del agua. */
  franja: number;
  porSegundo: number;
  /** Dónde está la luz en cada foto, en fracciones de la imagen. */
  linterna: { dia: [number, number]; noche: [number, number] };
  /** Dónde queda en la foto de noche cada punto de la de día, fila por fila. */
  malla: { columnas: number; filas: number; puntos: number[] };
  dia: Lugar;
  noche: Lugar;
  /** El mar abierto: en rojo el de la foto de día y en verde el de la de noche. */
  mascara: Lugar;
  /** Bytes que hacen falta para mostrar la escena. */
  primeros: number;
  total: number;
  agua: Lugar[];
}

const MAXIMO = 8_000_000;
const MAXIMO_INDICE = 64_000;

export class Paquete {
  recibidos = 0;
  constructor(
    readonly indice: Indice,
    private readonly datos: Uint8Array<ArrayBuffer>,
  ) {}

  agregar(trozo: Uint8Array): void {
    const cabe = trozo.subarray(0, this.datos.length - this.recibidos);
    this.datos.set(cabe, this.recibidos);
    this.recibidos += cabe.length;
  }

  /** La imagen, o null si todavía no ha llegado. */
  imagen([inicio, largo]: Lugar): Blob | null {
    if (inicio + largo > this.recibidos) return null;
    return new Blob([this.datos.subarray(inicio, inicio + largo)], { type: 'image/webp' });
  }
}

function abrir(cabeza: Uint8Array): { paquete: Paquete; usados: number } | null {
  if (cabeza.length < 4) return null;
  const largo = new DataView(cabeza.buffer, cabeza.byteOffset).getUint32(0, true);
  if (largo > MAXIMO_INDICE) throw new Error('El archivo de la portada no es válido');
  if (cabeza.length < 4 + largo) return null;
  const indice = JSON.parse(new TextDecoder().decode(cabeza.subarray(4, 4 + largo))) as Indice;
  if (!(indice.total > 0 && indice.total <= MAXIMO)) throw new Error('El archivo de la portada no es válido');
  return { paquete: new Paquete(indice, new Uint8Array(indice.total)), usados: 4 + largo };
}

/** Lee el archivo y avisa con cada trozo que llega. */
export async function leerPaquete(
  respuesta: Response,
  alLlegar: (paquete: Paquete) => void,
): Promise<void> {
  if (!respuesta.ok || !respuesta.body) throw new Error('No llegó el archivo de la portada');
  const lector = respuesta.body.getReader();
  let paquete: Paquete | null = null;
  let cabeza = new Uint8Array(0);
  for (;;) {
    const { done, value } = await lector.read();
    if (done) return;
    if (paquete) {
      paquete.agregar(value);
    } else {
      const junta = new Uint8Array(cabeza.length + value.length);
      junta.set(cabeza);
      junta.set(value, cabeza.length);
      cabeza = junta;
      const abierto = abrir(cabeza);
      if (!abierto) continue;
      paquete = abierto.paquete;
      paquete.agregar(cabeza.subarray(abierto.usados));
    }
    alLlegar(paquete);
  }
}
