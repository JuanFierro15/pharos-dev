import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..', '..');
const LEGALES = path.join('src', 'content', 'legal');

// La lista va escrita a mano y no sale de src/lib/legal.ts.
export const DOCUMENTOS_LEGALES = [
  'terminos',
  'datos-personales',
  'cookies',
  'reembolso',
  'aviso-privacidad',
] as const;

export interface EstadoLegal {
  borrador: boolean;
  vigencia: string;
  /** Cuántas marcas PENDIENTE se agregan al final de cada documento. */
  marcas?: Partial<Record<(typeof DOCUMENTOS_LEGALES)[number], number>>;
}

/** Documentos sin aprobar, como estaban al escribir las pruebas del freno. */
export const BORRADOR: EstadoLegal = {
  borrador: true,
  vigencia: '2026-12-19',
  marcas: { terminos: 6, 'datos-personales': 5, cookies: 1, reembolso: 1 },
};

/**
 * Deja en `origen` una sola versión de cada documento, sin marcas y con el
 * estado pedido, sin importar cómo estén hoy los documentos del repositorio.
 */
export function fijarEstadoLegal(origen: string, estado: EstadoLegal): void {
  for (const documento of DOCUMENTOS_LEGALES) {
    const texto = readFileSync(path.join(RAIZ, LEGALES, documento, 'v1.md'), 'utf8')
      .replace(/\r\n/g, '\n')
      .replace(/^vigencia: .*$/m, `vigencia: ${estado.vigencia}`)
      .replace(/^borrador: .*$/m, `borrador: ${String(estado.borrador)}`)
      .replace(/\[\[(?:PENDIENTE|EJEMPLO):\s*([\s\S]*?)\]\]/gi, '$1');
    const extra = '\n- [[PENDIENTE: cédula o NIT]]'.repeat(estado.marcas?.[documento] ?? 0);
    const carpeta = path.join(origen, documento);
    rmSync(carpeta, { recursive: true, force: true });
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(path.join(carpeta, 'v1.md'), extra === '' ? texto : `${texto}${extra}\n`, 'utf8');
  }
}

/**
 * Copia el sitio a `carpeta` con los documentos legales en el estado pedido.
 * build:final siempre lee los documentos de su propio repositorio: para
 * probarlo con otros hace falta otra copia, no una puerta en el freno.
 */
export function crearSitioTemporal(carpeta: string, estado: EstadoLegal): void {
  borrarSitioTemporal(carpeta);
  mkdirSync(carpeta, { recursive: true });
  for (const nombre of [
    'src',
    'pruebas',
    'public',
    'scripts',
    'servidor',
    'astro.config.mjs',
    'package.json',
    'tsconfig.json',
  ]) {
    cpSync(path.join(RAIZ, nombre), path.join(carpeta, nombre), {
      recursive: true,
      // Lo que genera cada equipo no hace parte del repositorio.
      filter: (ruta) =>
        !/[\\/]servidor[\\/]privado[\\/](?:config\.php|vigentes\.json|vendor)$/.test(ruta),
    });
  }
  symlinkSync(path.join(RAIZ, 'node_modules'), path.join(carpeta, 'node_modules'), 'junction');
  fijarEstadoLegal(path.join(carpeta, LEGALES), estado);
}

export function borrarSitioTemporal(carpeta: string): void {
  // Primero el enlace: así nunca se borra a través de él.
  rmSync(path.join(carpeta, 'node_modules'), { force: true });
  rmSync(carpeta, { recursive: true, force: true });
}
