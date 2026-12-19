# Documentos legales

Cada documento vive en su carpeta y cada versión en su propio archivo:

```
src/content/legal/
├── terminos/v1.md
├── datos-personales/v1.md
├── cookies/v1.md
├── reembolso/v1.md
└── aviso-privacidad/v1.md   (texto corto que va debajo del formulario)
```

## Reglas

- **Una versión publicada no se edita.** Un cambio crea `v2.md` (con
  `version: 2` y su nueva `vigencia`) y la anterior sigue publicada en
  `/legal/<documento>/<vigencia>`, porque el registro de cada aceptación apunta
  a la versión que esa persona leyó (id, versión y huella SHA-256 del texto
  publicado).
- La versión vigente es la de número mayor cuya `vigencia` ya llegó.
  `borrador: true` marca que esa versión todavía no está aprobada.
- Front matter de cada archivo:
  - `titulo`: el título visible.
  - `documento`: el id de la carpeta (`terminos`, `datos-personales`,
    `cookies`, `reembolso`, `aviso-privacidad`).
  - `version`: entero, empieza en 1.
  - `vigencia`: fecha `AAAA-MM-DD` desde la que rige (también es la ruta de
    la versión).
  - `borrador`: `true` mientras no la apruebe Juan y la revise la abogada.
- **Marcas:**
  - `[[PENDIENTE: …]]`: un dato que falta y que la ley pide (cédula o NIT,
    dirección, correo, IVA). La demo puede mostrarlas; el sitio final no.
  - `[[EJEMPLO: …]]`: una condición comercial propuesta, para que Juan la
    confirme o la corrija en un borrador.
  - Un build sin `SITIO_DEMO=1` debe fallar si la versión vigente de algún
    documento tiene `borrador: true` o alguna de las dos marcas (lo
    implementa F2).
- Las cédulas no se publican en la demo: van solo en el sitio final.

No es asesoría jurídica: los textos se redactaron con el marco de
`planificacion/etapas/1-piloto-pharos/revision/marco-legal.md` y una abogada
los revisa antes del sitio final.
