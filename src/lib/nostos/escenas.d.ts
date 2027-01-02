/** Lo que usa la página de la escena compilada (ver scripts/escenas.mjs). */
export interface Puesto {
  caja: HTMLElement;
  foto: HTMLImageElement;
  lienzo: HTMLCanvasElement;
  particulas: HTMLCanvasElement;
  video: HTMLVideoElement;
  pista: HTMLButtonElement;
  /** La pista se escondió con el foco puesto. */
  alEsconder?: () => void;
}
export interface EscenaViva {
  /** Deja la foto en ese número de sellos, sin animación. */
  poner(sellos: number): void;
  /** Muestra el sello que sigue. `false`: algo lo interrumpió y la foto no avanzó. */
  sellar(): Promise<boolean>;
  /** El remate del premio. */
  celebrar(): Promise<void>;
  quitar(): void;
}
type Abrir = (puesto: Puesto, sellos: number, total: number) => EscenaViva;
export const moto: Abrir;
export const carro: Abrir;
