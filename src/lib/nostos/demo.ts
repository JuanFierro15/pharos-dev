/** La demo pública de Nostos. */
export const demoNostos = 'https://nostos-demo.pharosdev.workers.dev';

/** Los sellos que completan la tarjeta de muestra. La visita que sigue es la del premio. */
export const TOTAL = 4;
/** La muestra empieza con uno: así se ve de una vez qué hace cada visita. */
export const AL_EMPEZAR = 1;

export type NombreEscena = 'moto' | 'carro';

const FOTOS = ['1-4', '1-2', '3-4', 'premio'];
export const fotoDe = (escena: NombreEscena, sellos: number) =>
  `/escenas/${escena}/${FOTOS[sellos - 1]}.webp`;

const VEHICULOS = { moto: 'Una moto deportiva', carro: 'Una camioneta' };
const LAVADAS = [
  'cubierta de barro, con la primera parte ya lavada',
  'con barro, lavada hasta la mitad',
  'casi limpia, con barro en la última parte',
  'limpia y brillante',
];
/** Lo que se ve en la foto, para quien usa lector de pantalla. */
export const descripcionDe = (escena: NombreEscena, sellos: number) =>
  `${VEHICULOS[escena]} ${LAVADAS[sellos - 1]}.`;

/** Los modelos llevan licencia CC BY: el crédito, con sus enlaces, es obligatorio. */
export const escenas: Record<
  NombreEscena,
  { opcion: string; modelo: string; autor: string; enlace: string; aclaracion?: string }
> = {
  moto: {
    opcion: 'Moto',
    modelo: 'Yamaha R1M',
    autor: 'shindedhirendra780',
    enlace: 'https://sketchfab.com/models/cc5e33e96a6241afa88ec00cd6867b80',
    aclaracion: 'Nostos no tiene relación con la marca.',
  },
  carro: {
    opcion: 'Carro',
    modelo: 'Generic SUV Snow covered wrecked',
    autor: '1d_inc',
    enlace:
      'https://sketchfab.com/3d-models/generic-suv-snow-covered-wrecked-80fa8ee8cb34490390bccd54659d90b3',
  },
};
