---
name: Pharos Dev
description: Amanecer en capas sobre la costa del faro, para una agencia pequeña de sitios web en Neiva.
colors:
  azul-egeo: "#112f48"
  azul-trazo: "#1f3b50"
  azul-noche: "#0b2236"
  oro-luz: "#f2c86b"
  luz-linterna: "#ffecba"
  oro-pharos: "#c9a45c"
  bronce: "#8a6a2b"
  oro-cielo: "#faebc8"
  marmol: "#fdfbf5"
  marmol-sombra: "#f5f1e6"
  marmol-linea: "#e3dccb"
  marmol-tenue: "#c9d2d8"
  pizarra: "#4f5b63"
  azul-bruma: "#8c9aa3"
  tinta-error: "#8f2d1c"
typography:
  display:
    fontFamily: "Cinzel Variable, Cinzel, Georgia, serif"
    fontSize: "clamp(2.25rem, 1.4rem + 4.2vw, 5.25rem)"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Cinzel Variable, Cinzel, Georgia, serif"
    fontSize: "clamp(2rem, 1.6rem + 1.8vw, 3.25rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "0.02em"
  title:
    fontFamily: "Cinzel Variable, Cinzel, Georgia, serif"
    fontSize: "clamp(1.3125rem, 1.2rem + 0.5vw, 1.625rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "0.02em"
  body:
    fontFamily: "Montserrat Variable, Montserrat, system-ui, sans-serif"
    fontSize: "clamp(1rem, 0.96rem + 0.19vw, 1.0625rem)"
    fontWeight: 400
    lineHeight: 1.6
  lead:
    fontFamily: "Montserrat Variable, Montserrat, system-ui, sans-serif"
    fontSize: "clamp(1.125rem, 1.06rem + 0.3vw, 1.3125rem)"
    fontWeight: 500
    lineHeight: 1.55
  label:
    fontFamily: "Montserrat Variable, Montserrat, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.02em"
rounded:
  sm: "2px"
  boton: "3px"
  md: "4px"
spacing:
  "1": "0.25rem"
  "2": "0.5rem"
  "3": "0.75rem"
  "4": "1rem"
  "5": "1.5rem"
  "6": "2rem"
  "7": "3rem"
  "8": "4rem"
  "9": "6rem"
  seccion: "clamp(4.5rem, 3rem + 6vw, 9rem)"
  margen-lateral: "clamp(1.25rem, 0.5rem + 3.4vw, 4.5rem)"
components:
  boton-oro:
    backgroundColor: "{colors.oro-luz}"
    textColor: "{colors.azul-egeo}"
    typography: "{typography.label}"
    rounded: "{rounded.boton}"
    padding: "0 1.5rem"
    height: "3.25rem"
  boton-oro-hover:
    backgroundColor: "#f6d690"
    textColor: "{colors.azul-egeo}"
  boton-filete:
    backgroundColor: "transparent"
    textColor: "{colors.azul-egeo}"
    typography: "{typography.label}"
    rounded: "{rounded.boton}"
    padding: "0 1.5rem"
    height: "3.25rem"
  boton-filete-sobre-oscuro:
    backgroundColor: "transparent"
    textColor: "{colors.marmol}"
  campo-claro:
    backgroundColor: "{colors.marmol}"
    textColor: "{colors.azul-egeo}"
    padding: "{spacing.seccion}"
  campo-claro-alterno:
    backgroundColor: "{colors.marmol-sombra}"
    textColor: "{colors.azul-egeo}"
    padding: "{spacing.seccion}"
  campo-oscuro:
    backgroundColor: "{colors.azul-egeo}"
    textColor: "{colors.marmol}"
    padding: "{spacing.seccion}"
---

# Design System: Pharos Dev

## Overview

**Creative North Star: "Amanecer en capas"**

El sitio es una costa mediterránea al amanecer pintada en planos de gouache
mate, como un fondo de animación de cel. El visitante baja entre esos planos
hasta la linterna del faro encendida, que es su negocio visto desde lejos.
La marca del cliente (logo de faro y columnas, azul marino y dorado) fija los
colores; el mundo los convierte en mar, piedra y luz.

La densidad es baja y la voz es de cartel: títulos en capitales de Cinzel,
texto en Montserrat, mucho campo alrededor. El dorado se gana su lugar: es la
luz de la linterna y la acción principal, y casi nada más. Los detalles
griegos (greca, columna, olas) son filetes y señales pequeñas, nunca
decoración de relleno.

**Key Characteristics:**
- Escena de cinco planos pintados con profundidad real al bajar.
- Encima, cuando la conexión y el equipo dan, la misma costa en fotografía: el
  agua se mueve y al bajar cae la noche.
- Azul Egeo como tinta y como campo oscuro; Mármol como papel.
- Oro luz reservado para la linterna y el botón de WhatsApp.
- Formas casi rectas (2 a 4 px), filetes de 1 px, sombras teñidas de azul.

## Colors

Una paleta de dos polos, azul de mar profundo y mármol cálido, con un solo
dorado activo que funciona como luz.

### Primary
- **Azul Egeo** (`azul-egeo`): la tinta de todo el texto sobre claro y el
  campo de las secciones oscuras (planes, contacto). Es el color del mar.
- **Azul trazo** (`azul-trazo`): segundo azul, para la propuesta del primer
  viewport y los trazos.
- **Azul noche** (`azul-noche`): el fondo más hondo, bajo el mar; base de las
  sombras.

### Secondary
- **Oro luz** (`oro-luz`): la luz de la linterna, el relleno del botón
  principal y el anillo de foco sobre azul.
- **Luz de linterna** (`luz-linterna`): el centro del halo y el arranque del
  haz, siempre con transparencia; nunca en la interfaz.
- **Oro Pharos** (`oro-pharos`): el dorado del logo; aparece en la marca, no
  en la interfaz.
- **Bronce** (`bronce`): el dorado legible sobre claro: "DEV" del logotipo,
  subrayados, anillo de foco y caret.
- **Oro cielo** (`oro-cielo`): el cielo a media altura; fondo de respaldo del
  primer viewport mientras cargan los planos.

### Neutral
- **Mármol** (`marmol`): el papel. Campo claro y texto sobre azul.
- **Mármol en sombra** (`marmol-sombra`): campo claro alterno, para separar
  dos secciones claras seguidas sin filete.
- **Línea de mármol** (`marmol-linea`): filetes y bordes sobre claro.
- **Mármol tenue** (`marmol-tenue`): texto secundario sobre azul.
- **Pizarra** (`pizarra`): texto secundario sobre claro.
- **Azul bruma** (`azul-bruma`): las islas lejanas; no se usa en texto.
- **Tinta de error** (`tinta-error`): solo los errores del formulario, sobre mármol y
  siempre con su mensaje escrito.

### Named Rules
**The Una Sola Luz Rule.** Oro luz es luz: la linterna y la acción principal.
En el pie la linterna es la de la foto.
Si un segundo elemento de la pantalla pide dorado, usa Bronce sobre claro o
un filete, no Oro luz.

**The Tinta Azul Rule.** Ningún texto ni sombra es negro: el texto es Azul
Egeo o Pizarra, y las sombras son Azul noche o Bronce con transparencia.

## Typography

**Display Font:** Cinzel Variable (con Georgia)
**Body Font:** Montserrat Variable (con system-ui)

**Character:** Cinzel es de capitales talladas, como una inscripción en
piedra; Montserrat es geométrica y limpia, y carga todo lo que se lee de
corrido. Las dos se sirven desde el propio sitio.

### Hierarchy
- **Display** (600, `texto-cartel`, 1.04): solo el lema del primer viewport.
  En el primer viewport su tamaño también se limita por la altura del marco
  (8.2 % en horizontal, 6.4 % en vertical) para que los botones queden sobre
  el cielo. En el celular (30rem o menos) va por el ancho,
  `clamp(1.75rem, 8.6vw, 2.25rem)`, para que el lema quepa en tres líneas y la
  linterna quede libre debajo de los botones.
- **Headline** (600, `texto-3xl`, 1.08): el título de cada sección, máximo
  22 caracteres de ancho.
- **Title** (600, `texto-xl`, 1.08): títulos dentro de una sección (un paso, un
  trabajo). El nombre de un plan va en `texto-2xl`.
- **Lead** (500, `texto-lg`, 1.55): la propuesta del primer viewport y el
  párrafo bajo cada título de sección, máximo 52 caracteres.
- **Body** (400, `texto-base`, 1.6): todo el texto corrido, máximo 62
  caracteres por línea.
- **Label** (600, 0.9375rem, +0.02em): botones y navegación.

### Named Rules
**The Cinzel No Se Corre Rule.** Cinzel solo va en títulos (h1 a h3), en el
logotipo, en el rótulo de Planes, en los numerales romanos de los pasos y en
el lema del pie, una frase corta de una línea. Un párrafo de verdad, un precio
o un botón en Cinzel se vuelve ilegible.

**The Sin Rótulo Rule.** Nada de rótulos pequeños en mayúsculas encima de un
título: el título en Cinzel ya es la capital. La excepción es Planes: sus
`h2` son los de cada grupo (por SEO) y el de las ideas, y "Planes con el
precio a la vista" es un rótulo dentro del párrafo, en Cinzel al tamaño
`texto-2xl`, no pequeño.

## Layout

Un solo eje de lectura: cada sección es una franja a sangre con su campo
(claro, claro alterno u oscuro), un margen lateral fluido y un contenido de
76rem como máximo. El ritmo vertical es amplio y constante (el espacio de
sección va de 4.5 a 9rem).

Contacto se parte en dos columnas desde 64rem: a la izquierda el título, el
botón de WhatsApp, el teléfono y el correo, que arrancan a la altura del
formulario, y debajo el aviso de privacidad; a la derecha, el formulario. Por debajo de ese ancho van uno debajo
del otro, con el aviso al final.

El primer viewport es un marco de 100svh que contiene un escenario de 16:9
anclado a la derecha, para que el faro nunca se salga del cuadro. Cuando el
marco es más alto que ancho (proporción de 6/5 o menos) cambia a un
escenario vertical de 9:16 anclado abajo, que baja un 14 % (22 % en
pantallas de 700 px de alto o menos) para que la linterna quede debajo de
los botones; el cielo se alarga hacia arriba para cubrir lo que deja libre.
El texto va a la izquierda en su propio cel, a 62 % del ancho como máximo en
horizontal y a todo el ancho en vertical. En horizontal el escenario también
baja para que el párrafo no caiga sobre las islas: un 7 % hasta 50rem de alto, y
un 14 % en una tableta (31/20 o menos) o hasta 40rem de alto.

En el celular (30rem o menos) el botón de WhatsApp ocupa todo el ancho y
"Ver planes" pasa a enlace subrayado. En 52rem o menos, la navegación se
vuelve un menú desplegable.

## Elevation & Depth

La profundidad viene de la escena, no de las tarjetas: cinco planos pintados
(cielo, islas, bruma, mar y acantilado con el faro) que al bajar se mueven a
velocidades distintas, la bruma se abre y el haz del faro barre hacia los
planes. Nada que se mueva con el scroll lleva `filter`, máscara ni mezcla en
vivo: traban los celulares. Con movimiento reducido o sin
animaciones por scroll, la escena queda fija. La interfaz es plana y usa
sombras solo para despegar lo que se toca.

Planes es una sola noche que amanece, con recortes de las fotos del faro y sin
movimiento: arriba el agua oscura con los planes principales, luego el cielo
que aclara con Argos y los extras, y al final el día con las ideas de diseño y
el horizonte. La luz solo sube: después de amanecer no se vuelve al azul plano.
Cada tramo trae su propio fondo, así el contraste no depende del alto de la
página.

Debajo de Planes el día sigue su curso, con las mismas fotos y sin movimiento: es
de día en "Cómo trabajamos" y en los trabajos, atardece al llegar a Contacto y es
de noche en el pie, con el faro encendido como en la portada. Las secciones no se
cortan con una línea: cada una empieza en el color en que termina la anterior.
Todo texto sobre el mar lleva encima la capa azul que le asegura 4.5:1, también
sobre la cresta de una ola.

### Shadow Vocabulary
- **Sombra pequeña** (`0 1px 2px rgb(11 34 54 / 0.12)`): filetes que
  necesitan un poco de peso.
- **Sombra media** (`0 8px 22px -8px rgb(11 34 54 / 0.32)`): paneles que
  flotan, como el menú del celular.
- **Sombra del botón** (`0 10px 24px -10px rgb(138 106 43 / 0.6)`): el botón
  dorado; en hover sube 1 px y la sombra crece. Sobre campo oscuro va en azul
  noche (`0 10px 24px -10px rgb(11 34 54 / 0.7)`, más grande en hover): la
  bronce sobre azul se lee como resplandor.

### Named Rules
**The Profundidad Pintada Rule.** La profundidad la da la escena. Las
secciones no apilan tarjetas con sombra para fingir capas.

## Shapes

Piedra y filete: radios de 2 a 4 px (botones a 3 px), bordes de 1 px y
nunca pastillas ni esquinas muy redondas. Las formas propias de la marca son
la greca (meandro griego como filete sobre Planes y Cómo trabajamos; en
Contacto el filete es el horizonte) y la columna dórica como ícono. Las olas de
filete quedan solo dentro del logo.

## Components

### Buttons
- **Shape:** casi recto (3px), 3.25rem de alto.
- **Primary (Oro):** relleno Oro luz, texto Azul Egeo, borde Bronce mezclado,
  sombra de botón. Es la acción de WhatsApp y solo hay uno por pantalla.
- **Hover / Focus:** el oro se aclara, el botón sube 1 px y la sombra crece;
  el foco es un anillo Bronce (Oro luz sobre azul).
- **Secondary (Filete):** transparente con borde del color del texto;
  en hover, un velo del 8 % de ese color.

### Enlace de WhatsApp
Un botón que es un enlace: abre directo el chat de Pharos con el saludo ya
escrito, que cambia con el plan. Va en oro en la portada y en Contacto, y en
filete en los planes. En Contacto lleva debajo el teléfono y el correo, en dos
filas alineadas.

### Aviso de datos
Lo que se le informa a quien va a escribir por WhatsApp o por correo, en
`texto-xs`, con el enlace a la política. Va una vez por grupo de enlaces: en la
portada, al final de cada grupo de planes, en Contacto y en el pie. Todo enlace
nuevo para escribir necesita uno al lado. En la portada nunca tapa el faro: lleva
fondo de mármol, como "Ver planes"; en un celular alto va a la izquierda de la
linterna, sin fondo, y en uno más bajo, al pie de la pantalla, sobre el mar. El
foco rodea solo las palabras del enlace, no su área para el dedo.

### Navigation
Logo (marca más "PHAROS DEV", con "DEV" en Bronce) a la izquierda y cuatro
enlaces en Montserrat a la derecha, sobre su propio cel en el primer
viewport. En 52rem o menos se vuelve un botón "Menú" con un panel; al tocar un
enlace el panel se cierra.

### Escena multiplano
El componente que define el sistema. Cinco planos con transparencia, en
versión horizontal y vertical, más el halo de la linterna, dibujado en
código, y un solo haz de luz, que es una imagen ya suavizada. El punto de la
linterna está en tokens (77.6 % y 31.2 % del plano en horizontal; 76.8 % y
50.5 % en vertical) y todo lo que gira o crece lo hace desde ese punto.

### Portada realista
La misma costa, con el mismo encuadre, en fotografía. Se funde sobre la pintada
cuando ya cargó la página, y nunca la reemplaza: con ahorro de datos, conexión
lenta, un equipo que no puede o menos movimiento, la pintada es la portada. Son
dos fotos, una de día y otra de noche, y la cámara va de una a la otra. En
reposo solo se mueve el agua. Al bajar se va el texto, la cámara se acerca al
faro, cae la noche y el haz cruza el mar hasta el azul de Planes. El resto de la
página sigue con recortes de las mismas fotos. "Pausar el agua" va abajo a la
izquierda (a la derecha si la pantalla horizontal mide 50rem de alto o menos), en
todo el recorrido, sobre Azul noche con transparencia; en vertical es solo el icono, con área táctil de 44 px. No usa Oro
luz, que es de la linterna y de WhatsApp.

### Plano suelto
Un plano de la escena recortado a su franja útil, para una sección de abajo.
Es decorativo (`alt` vacío), se carga al acercarse y la sección que lo usa le
da el lugar. Lo usa el horizonte del amanecer.

### Ventanas de los pasos
Los cuatro pasos de "Cómo trabajamos" llevan cada uno una ventana de 2:3, todas
iguales, que cortan una sola vista de la costa de día: islas, bahía, mar y, en
"Publicamos", el faro. Desde 72rem van las cuatro lado a lado, como entre las
columnas de un templo; por debajo, la ventana va a la izquierda de su texto. Son
decorativas.

### Formulario
Una hoja de mármol sobre el mar del atardecer, con filete Oro Pharos arriba:
fondo firme, campos blancos con borde Pizarra y texto Azul Egeo. La confirmación
usa la misma hoja. Los errores van en Tinta de error, con borde de 2 px en el
campo o la casilla.

### Captura de trabajo
La imagen de cada proyecto en "Lo que hemos construido": 16:10, con filete
Mármol línea, radio de 4 px y sin sombra. Un sitio web va con su captura tal
cual; una app, con dos pantallas rectas sobre Azul Egeo que salen por el borde
de abajo, sin dibujar el teléfono. Siempre con datos de prueba. Los
trabajos van en dos columnas iguales, todos con el mismo orden (imagen, nombre,
qué es, texto y botones) y cada parte a la misma altura que la de al lado.

### Muestra del plan
Lo que se recibe, encima del nombre de cada plan principal: un escenario de
584:400 (350:262 en el celular) con una foto del faro de fondo y, encima, la
página de muestra o un dibujo en HTML de la tienda, el chat, los pedidos o el
tablero. Todas miden lo mismo. Lo inventado se rotula debajo con "Ejemplo
de…" y sus cuentas cuadran. Es una
ilustración: se describe en texto, nada recibe el foco y sus precios no van a
los buscadores. Carga cuando está a media pantalla de verse. Argos y los extras
van sin muestra, porque pesan menos que los planes principales.

### Tarjeta de Nostos
El segundo grupo de Planes no lleva muestra: se prueba. El mar se apaga hasta
el color del garaje (`#0A171C`) a todo el ancho, y la moto o el carro se
deshacen en él, sin marco. Encima se apoya una tarjeta de mármol con filete Oro
Pharos: selector, estado, cuatro sellos y el regalo, y un botón Azul Egeo; Oro
luz sigue siendo solo de la linterna y del WhatsApp principal. Al acercarse carga
una foto; el código y las capas, con el primer sello; el video, al completar la
tarjeta. El dedo solo bloquea el desplazamiento mientras lava. Sin scripts
quedan la foto, el precio y los enlaces. El crédito del modelo va siempre
visible debajo, porque su licencia lo exige. La escena sale compilada del
repositorio de Nostos con `npm run escenas`: no se edita aquí.

### Precio
Montserrat 600, entre 2.125 y 2.5rem, con "desde" y "/mes" a 1.0625rem. El
concepto va debajo.

### Ideas de diseño
Páginas dibujadas que no se construyeron, después de todos los planes y sobre
el cielo del amanecer, con texto Azul Egeo y Pizarra: el título del negocio
arriba y sus dos ideas debajo, del mismo tamaño y alineadas, con la retícula de
los trabajos. En el celular va la captura de celular. Se distinguen de los
trabajos porque no llevan enlace: llevan debajo la barra "Ampliar" (nunca
encima, para no tapar el diseño), que abre la página completa en una ventana
Azul noche. La imagen completa solo se descarga al abrirla.

### Pie
La costa de noche con el faro encendido, que se deshace en Azul noche antes de los
enlaces; logo en una tinta, el WhatsApp y el correo de Pharos, Neiva, los
enlaces a los documentos legales y el enlace a la SIC.

## Do's and Don'ts

### Do:
- **Do** usar Oro luz solo en la linterna y el botón principal (The Una Sola
  Luz Rule).
- **Do** mantener todo título en Cinzel y todo lo demás en Montserrat.
- **Do** alternar campos (claro, claro alterno, oscuro) para separar
  secciones, con la greca como filete.
- **Do** usar radios de 2 a 4 px y filetes de 1 px.
- **Do** dibujar en código lo que se anima (el haz, el halo) y dejar en los
  planos pintados solo lo que no cambia.

### Don't:
- **Don't** poner rótulos pequeños en mayúsculas sobre los títulos.
- **Don't** usar texto con degradado ni sombras negras.
- **Don't** pintar rayos de sol ni resplandores con rayos en los planos: la
  luz es un halo y un haz.
- **Don't** armar secciones como filas de tarjetas iguales con sombra.
- **Don't** redondear botones en pastilla.
