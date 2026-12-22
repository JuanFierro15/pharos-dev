export interface GrupoOpciones {
  etiqueta: 'Planes' | 'Extras' | 'Otras solicitudes';
  opciones: { id: string; etiqueta: string }[];
}

/**
 * Reparte las opciones de formulario.json en los grupos del selector, sin
 * cambiar sus etiquetas ni su orden. `pqr` y `datos-personales` son fijos.
 */
export function agruparServicios(
  servicios: Record<string, string>,
  idsPlanes: ReadonlySet<string>,
  idsExtras: ReadonlySet<string>,
): GrupoOpciones[] {
  const planes: GrupoOpciones = { etiqueta: 'Planes', opciones: [] };
  const extras: GrupoOpciones = { etiqueta: 'Extras', opciones: [] };
  const otras: GrupoOpciones = { etiqueta: 'Otras solicitudes', opciones: [] };
  for (const [id, etiqueta] of Object.entries(servicios)) {
    const grupo = idsPlanes.has(id) ? planes : idsExtras.has(id) ? extras : otras;
    grupo.opciones.push({ id, etiqueta });
  }
  otras.opciones.push(
    { id: 'pqr', etiqueta: 'Petición, queja o reclamo' },
    { id: 'datos-personales', etiqueta: 'Mis datos personales' },
  );
  return [planes, extras, otras].filter((grupo) => grupo.opciones.length > 0);
}
