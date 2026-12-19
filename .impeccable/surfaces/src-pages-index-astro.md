---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: []
---

## Alcance

Landing de Pharos Dev (`src/pages/index.astro`), modo Persuade. Una página con
primer viewport, planes, extras, aclaración de Google, cómo trabajamos,
trabajos (proyectos universitarios), contacto con formulario y pie.

## Visitante y acción

Dueños de pymes y emprendedores, con o sin presencia digital, casi siempre en
el celular. Primera idea que deben llevarse: "mi negocio se verá propio".
Acción principal: escribir por WhatsApp a Juan o a Miguel; el formulario
queda en contacto. Debe evitar verse como plantilla genérica o como agencia
corporativa.

## Direction contract

THESIS: La landing es un amanecer en capas sobre la costa del faro: el
visitante baja entre planos pintados hasta la linterna encendida, que es su
negocio visto desde lejos. Rechaza el titular con botón sobre una fila de
tarjetas iguales.

OWN-WORLD: Planos de gouache mate en los azules de la marca (Azul Egeo al
frente; Azul trazo y una bruma pizarra al fondo), cielo de amanecer que va de
Mármol a Oro luz, y la linterna del faro en Oro luz como único acento activo.
Títulos en Cinzel sobre su propio cel transparente, texto en Montserrat en el
plano más cercano, greca fina como filete, olas pintadas en el agua y
columnas como íconos.

STORY: El visitante entiende qué hace Pharos y que su negocio puede verse
propio; lo cree porque los precios están a la vista y porque habla con Juan o
Miguel, que son quienes construyen; escribe por WhatsApp.

FIRST VIEWPORT: Escena a sangre en cinco planos: cielo, islas lejanas, bruma,
mar con olas y el acantilado con el faro a la derecha, a unos dos tercios del
alto, con la linterna encendida. A la izquierda, en el cel más cercano, el
lema en Cinzel a escala de cartel, una línea de propuesta y el botón dorado
"Escríbenos por WhatsApp" con el secundario "Ver planes". Logo y navegación
arriba, en su propio cel. Interacción propia: al bajar, la cámara se hunde
entre los planos a velocidades distintas, el enfoque pasa de un plano a otro,
la bruma se abre y el haz del faro barre hacia los planes; con movimiento
reducido queda la composición fija.

FORM: Animación multiplano de cel, adoptada por elección de Juan y Miguel en
la segunda mano (era un desafiante declinado). seed:bbad63e2aa7102ae

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Pendiente

- Los planos pintados los generó Juan en Gemini con los prompts de
  `revision/prompts-imagenes.md` de la etapa; cada uno lleva su prompt
  incrustado. El fondo magenta y la bruma sobre negro se pasaron a
  transparencia con `revision/p2/procesar-planos.mjs`.
- Falta la revisión de cierre (finish review) con un modelo distinto del que
  construyó, prevista en P5.
