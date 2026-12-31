// Las cédulas y la dirección que la ley pide en los textos legales. El
// repositorio es público: aquí solo van los nombres de las variables. Los
// valores se leen al compilar, y nunca se escriben en un mensaje.

interface DatoLegal {
  /** La marca del .md, sin los corchetes. */
  marca: string;
  regla: string;
  /** El texto que se publica, o null si el valor está mal escrito. */
  leer: (valor: string) => string | null;
}

const CEDULA = /^(?:\d{6,10}|\d{1,3}(?:\.\d{3}){1,3})$/;
// Sin nada que HTML o Markdown puedan leer como suyo.
const DIRECCION = /^(?=.*\d)[\p{L}\d](?:[\p{L}\d.,/()°º-]| (?! )|#(?= ?\d)){6,118}[\p{L}\d)]$/u;

function cedula(marca: string): DatoLegal {
  return {
    marca,
    regla: 'la cédula, de 6 a 10 números, con los puntos de miles o sin ellos',
    leer: (valor) => {
      const digitos = valor.replaceAll('.', '');
      if (!CEDULA.test(valor) || !/^[1-9]\d{5,9}$/.test(digitos)) return null;
      // Siempre con puntos: así la huella no depende de cómo la escribieron.
      return `C. C. ${digitos.replace(/\B(?=(?:\d{3})+$)/g, '.')}`;
    },
  };
}

export const DATOS_LEGALES: Readonly<Record<string, DatoLegal>> = {
  LEGAL_CEDULA_JUAN: cedula('PENDIENTE: cédula de Juan David Fierro Calderón'),
  LEGAL_CEDULA_MIGUEL: cedula('PENDIENTE: cédula de Miguel Ángel Medina Díaz'),
  LEGAL_DIRECCION: {
    marca: 'PENDIENTE: dirección en Neiva',
    regla:
      'la dirección en una línea, de 8 a 120 caracteres y con algún número; solo letras, números, espacios y # - . , ° º / ( )',
    leer: (valor) => {
      const direccion = valor.normalize('NFC');
      return DIRECCION.test(direccion) ? direccion : null;
    },
  },
};

/** Lo que reemplaza a cada marca. Un dato que falta no está: queda su marca. */
function leerDatosLegales(env: NodeJS.ProcessEnv): Map<string, string> {
  const datos = new Map<string, string>();
  // Las vistas previas de cada rama también son públicas: ahí nunca van.
  if (env.CF_PAGES !== undefined && env.CF_PAGES_BRANCH !== 'main') return datos;
  for (const [variable, { marca, regla, leer }] of Object.entries(DATOS_LEGALES)) {
    const valor = env[variable];
    if (valor === undefined) continue;
    const texto = leer(valor);
    if (texto === null) {
      throw new Error(
        `${variable} está mal escrita: se espera ${regla}, sin espacios de más. Su valor no se muestra porque es un dato personal.`,
      );
    }
    if ([...datos.values()].includes(texto)) {
      throw new Error(`${variable} repite el valor de otra variable. Su valor no se muestra porque es un dato personal.`);
    }
    datos.set(marca, texto);
  }
  return datos;
}

/**
 * Pone los datos en el lugar de sus marcas. Lo usan todos los que leen los
 * textos (las páginas, el .md que se descarga, el freno del build final y
 * scripts/vigentes.mjs), para que la huella sea la del texto que se publica.
 */
export function completarDatosLegales(texto: string, env: NodeJS.ProcessEnv = process.env): string {
  let completo = texto;
  for (const [marca, dato] of leerDatosLegales(env)) {
    completo = completo.replaceAll(`[[${marca}]]`, () => dato);
  }
  return completo;
}

/** Las variables que faltan para completar ese texto. */
export function datosLegalesQueFaltan(texto: string): string[] {
  return Object.entries(DATOS_LEGALES)
    .filter(([, { marca }]) => texto.includes(`[[${marca}]]`))
    .map(([variable]) => variable);
}
