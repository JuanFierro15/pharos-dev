# Operación: datos personales y documentos legales

Cómo atender a quien pregunta por sus datos, cómo probar una autorización y
cómo cambiar un documento legal. Los plazos y lo que se conserva los fija la
política de tratamiento de datos (secciones 5, 6 y 8): si cambia, manda ella.

Falta el borrado de las solicitudes viejas cuando vence el plazo de la sección
8: está pendiente en JuanFierro15/plantilla-sitios#41.

Los comandos se corren por SSH en la carpeta de inicio del hosting
(`/home/<usuario>`), y las consultas SQL, en **phpMyAdmin** con la base
escogida. Cambia `<radicado>` por el de la solicitud, con la forma
`PH-AAAAMMDD-NNNN`. Las dos cosas dejan ver datos personales: no copies resultados
en issues, en el repositorio ni en chats que no sean con el titular.

## Atender una consulta o un reclamo

| Qué pide | Es | Plazo | Si no alcanzas |
| --- | --- | --- | --- |
| Saber qué datos tenemos, o la prueba de su autorización | consulta | 10 días hábiles | avisar antes de que venza, con el motivo: 5 días hábiles más |
| Corregir, borrar o revocar | reclamo | 15 días hábiles | avisar antes de que venza, con el motivo: 8 días hábiles más |

Si a un reclamo le falta información, se pide en los 5 días siguientes. Si pasan
2 meses sin que la envíe, se entiende que desistió.

### 1. Encontrar sus solicitudes

Con el radicado ya la tienes. Con el teléfono, corre antes la primera línea: sin
ella, el número queda escrito en el historial de la terminal del hosting, aunque
después lo suprimas. Dura hasta que cierres la sesión.

```bash
set +o history
php pharos-servidor/titular.php buscar "300 000 0001"
```

Sale una línea por solicitud: radicado, fecha y hora de Colombia, tipo, servicio
y estado.

- **Un celular colombiano** se busca una sola vez: salen también las solicitudes
  que lo tienen con `+57`, con `57` o con `0057`.
- **Un fijo o un número de otro país** se busca siempre cinco veces, aunque la
  primera ya muestre algo, porque cada persona lo escribe distinto:
  1. con `+` y el código del país: `"+1 300 000 0001"`;
  2. con el código y sin el `+`: `"1 300 000 0001"`;
  3. con `00` y el código: `"00 1 300 000 0001"`;
  4. sin el código: `"300 000 0001"`;
  5. como se marca allá mismo: un fijo, solo con sus 7 dígitos, `"234 5678"`; un
     número de otro país, con el `0` inicial, `"0300 000 0001"`.

  Si una forma responde que el teléfono no es válido, es muy larga y nadie pudo
  guardarla así: sigue con las otras.

Pueden salir solicitudes de otras personas: sin su código, un número de otro país
se ve igual que un celular colombiano, y esa búsqueda muestra también los
guardados con `+57`. Por eso, antes de hacer lo que pide, sigue el paso 2.

Una solicitud suprimida ya no tiene teléfono: esa solo se encuentra por
radicado.

### 2. Confirmar que es el titular

**Si pide no recibir más publicidad, hazlo hoy mismo** (paso 3), sin confirmar nada y
aunque pida algo más. Si no dio el número, pídeselo.

**Nada se muestra, corrige, borra ni entrega sin que lo revisen las dos personas que
atienden,** que son las responsables de los datos según la política.

**Si una no está, el caso la espera.** La otra lee los mensajes de las dos, pide la prueba que
falte y avisa la prórroga. Si ni así alcanza, revisa la lista con el abogado: si se cumple
entera, hace lo que pide; si no, no muestra, cambia ni borra nada, y responde que no se pudo
confirmar. Si se van las dos, una sigue mirando los mensajes y los casos.

**Quien recibe el mensaje,** el mismo día:

1. **Busca.** Mira el teléfono guardado en la solicitud que pide (consulta del paso 3) y
   búscalo como en el paso 1. Si no da un radicado o está suprimida, busca el número que dé
   o, si no, el número desde el que escribe.
2. **Anota el caso** con los radicados que salgan, sin `--radicado` y sin datos personales.
   Si no hay ninguno, anótalo igual. Cambia el canal y lo que pide, y di si es por otra
   persona, si avisa una muerte o si dice que no la hizo. Si quiere saber qué datos tenemos,
   o la prueba, es `consulta` aunque pida algo más, porque vence antes:

   ```bash
   php pharos-servidor/titular.php evento reclamo --canal whatsapp --atendio "Nombre de quien atiende" --detalle "Abierto: pide borrar sus datos. <radicado> <radicado>"
   ```

   **El número que responde al abrirlo es el del caso.** Lo que pase después se anota con
   ese mismo comando, ese número y los radicados:
   `--detalle "Abierto, caso <número>: llegó otro radicado. <radicado>"`.
   Una petición nueva es un caso nuevo.
3. **Manda esta respuesta,** siempre la misma, con la fecha que da la consulta de cada día
   (paso 4); si lo anotaste tarde, réstale esos días. Fuera de la baja de publicidad, no
   contestes nada más por tu cuenta:

   > Recibimos tu petición y te respondemos a más tardar el [fecha de `vence`]. Para cuidar
   > los datos, necesitamos que nos escribas por WhatsApp al [número] desde el teléfono que
   > dejaste en el formulario, con tu nombre y tu apellido. Si no puedes escribir desde ahí o
   > pides por otra persona, dínoslo aquí mismo, con el radicado o ese teléfono. Cómo
   > tratamos los datos: https://[dominio]/legal/datos-personales/

4. **Cuéntaselo a la otra persona:** el número del caso y cuándo vence. Los datos no van por
   chat.

**Revísenlo juntas** cuando vuelva a escribir o, si no escribe, a los 3 días hábiles.
Busquen otra vez (paso 1) y tengan a la vista los chats y correos de las dos, todas las
solicitudes con ese teléfono y los eventos de cada una (paso 4). Se hace lo que pide solo si
se cumple todo:

1. lo pidió o lo confirmó por WhatsApp **desde el teléfono guardado** en cada solicitud que
   se va a mostrar, corregir o borrar;
2. pide por sus propios datos;
3. el **primer** nombre y apellido que dio es el guardado en esas solicitudes;
4. nada de lo anotado o escrito sobre ese teléfono, en este caso o en otro, lo pone en duda:
   otro nombre dado desde ahí, un aviso de que el titular murió, «yo no la hice».

**Si se cumple todo,** háganlo enseguida (paso 3) y respondan en ese chat. Si antes llega
algo más, revisen la lista otra vez.

**Si falta algo,** no se muestra, cambia ni borra nada. Decidan por escrito qué prueba pedir
(en un reclamo, en los 5 días siguientes) y qué responder, sin decir qué falló ni si hay
solicitud. **Si con la prueba las dos quedan seguras, háganlo** y anoten qué las convenció:
esa duda ya no cuenta. Si no hay ninguna solicitud, respondan igual.
La cédula no sirve para comparar: no la tenemos. Pueden escribir o llamar al teléfono
guardado si están seguras de cuál es, sin contar qué datos tenemos. Si no están de acuerdo o
tienen dudas, pregúntenle al abogado y hagan lo que él diga.

**Si va a vencer,** avísenle antes a la persona, con el motivo, y anoten en el caso la fecha
nueva. `vence` no cambia: repítanla en cada anotación que siga.

**Cuando ya tenga la respuesta final,** o pasen 2 meses sin que mande la prueba, anoten
`Cerrado` con los dos nombres, qué pasó y qué decidieron:

```bash
php pharos-servidor/titular.php evento reclamo --canal whatsapp --atendio "Nombre y nombre" --detalle "Cerrado, caso <número>: se cumplió todo y se borraron sus datos. <radicado> <radicado>"
```

Miren después la consulta de cada día: debe faltar solo ese caso.

**El teléfono es el mismo** solo si:

- es un celular colombiano: escribe desde `+57 3…` y el guardado es ese celular, con `57`
  o `0057` delante o sin él; o
- el guardado empieza por `+` o por `00` y el código del país, y es igual, con todos sus
  dígitos.

**El nombre es el mismo** si son iguales un nombre y un apellido, sin mirar tildes; si no se
guardó apellido, todo lo guardado. No se compara con una solicitud que envió después de
pedir. Si no dio un radicado, se hace lo que pide solo en las que tengan ese nombre, y se
le dice en cuáles, sin mencionar las otras. Que haya otra con otro nombre no es una duda.

### 3. Hacer lo que pide

**Consultar.** Lo que se guarda de una solicitud:

```sql
SELECT radicado,
       DATE_SUB(creada_utc, INTERVAL 5 HOUR) AS fecha_colombia,
       servicio, nombre, telefono, mensaje, estado
FROM solicitudes
WHERE radicado = '<radicado>';
```

Además se guarda la prueba de la autorización (más abajo). Respóndele y deja la
constancia:

```bash
php pharos-servidor/titular.php evento consulta --radicado <radicado> --canal whatsapp --atendio "Nombre de quien atiende" --detalle "Se le enviaron sus datos"
```

**Corregir.** Cambia solo el campo que pidió (`nombre` o `telefono`) y deja la
constancia, sin escribir en ella el dato personal. El teléfono va sin espacios,
guiones, puntos ni paréntesis, como lo guarda el formulario: con ellos, `buscar`
no lo vuelve a encontrar.

```sql
UPDATE solicitudes SET telefono = '3000000009'
WHERE radicado = '<radicado>' AND estado <> 'suprimida';
```

Si dice que no cambió ninguna fila, mírala con la consulta de arriba: ya tenía
ese dato, o está suprimida y no hay nada que corregir. Si cambió:

```bash
php pharos-servidor/titular.php evento reclamo --radicado <radicado> --canal whatsapp --atendio "Nombre de quien atiende" --detalle "Se corrigió el teléfono"
```

**No recibir más publicidad.** Saca el número de tu lista de difusión el mismo día, y pídele
a la otra persona que lo saque hoy de la suya. Para esto no pidas nombre ni abras un caso, y hazlo también si piden
sacar otro número: no se muestra ni se borra nada, y se puede deshacer. De esto responde
solo que a ese número no le llegarán más promociones, aparezca o no en `buscar`.

Deja la constancia con cada radicado de ese mismo teléfono (paso 2). `publicidad` no se
cambia, porque es la prueba de lo que escogió ese día:

```bash
php pharos-servidor/titular.php evento baja-publicidad --radicado <radicado> --canal whatsapp --atendio "Nombre de quien atiende"
```

Si no tiene solicitudes, anótalo así, sin escribir el número:

```bash
php pharos-servidor/titular.php evento reclamo --canal whatsapp --atendio "Nombre de quien atiende" --detalle "Cerrado: baja de publicidad de un número sin solicitudes"
```

**Revocar la autorización.** Queda la constancia, pero **no borra nada**: si
también pide borrar, sigue con la supresión.

```bash
php pharos-servidor/titular.php evento revocacion --radicado <radicado> --canal whatsapp --atendio "Nombre de quien atiende"
```

**Borrar.** Quita el nombre, el teléfono y el mensaje, y deja la constancia en
el mismo paso. **No se puede deshacer.** Antes miren si es o fue cliente de alguna de las
dos, y pregúntenle al titular si quiere la prueba de su autorización: después de borrar ya
no hay con qué confirmarlo.

```bash
php pharos-servidor/titular.php suprimir <radicado> --canal whatsapp --atendio "Nombre de quien atiende"
```

**Si es o fue cliente, no corras ese comando.** La sección 8 de la política dice
qué se conserva y por cuánto tiempo, sin usarlo para nada más:

1. Sácalo de la lista de difusión de los dos WhatsApp y registra `evento baja-publicidad`.
2. Borra lo que no haga falta conservar, como el mensaje:

   ```sql
   UPDATE solicitudes SET mensaje = NULL WHERE radicado = '<radicado>';
   ```

3. Registra `evento reclamo` y dile en la respuesta qué se conserva y por qué.

Al suprimir:

- Va solicitud por solicitud: si tiene varias, repítelo con cada radicado.
- Registra antes las otras constancias (revocación, reclamo): después de
  suprimir ya no se aceptan para ese radicado.
- La prueba de la autorización se conserva, sin nombre ni teléfono. Díselo en la
  respuesta, con el motivo.
- Después de responderle, borra también su conversación y su contacto en los dos
  WhatsApp, sácalo de las dos listas de difusión y borra el correo de aviso de esa
  solicitud en todos los buzones que lo reciben: tienen los mismos datos y el comando no
  los toca. Si queda otra solicitud con ese teléfono, anota antes en ella las dudas de ese
  chat, con `evento reclamo --radicado <otro>`; si queda un caso abierto, borra el chat al
  cerrarlo.

Los canales son `whatsapp`, `telefono`, `correo`, `formulario` y `presencial`.

| Respuesta del comando | Qué hacer |
| --- | --- |
| `No existe la solicitud …` | revisa el radicado |
| `La solicitud … ya estaba suprimida.` | si acabas de borrarla, ya quedó; si alguien pregunta por ella, no le digas que está suprimida: revísenlo entre las dos (paso 2) |
| `Error: …` y el uso | falta un dato o está mal escrito; no se guardó nada |
| `titular: error interno.` | no se pudo usar la base: revisa `config.php` |

### 4. Ver todo lo que se ha hecho

```sql
SELECT id, radicado, tipo,
       DATE_SUB(fecha_utc, INTERVAL 5 HOUR) AS fecha_colombia,
       canal, atendido_por, detalle
FROM eventos_titular
WHERE radicado = '<radicado>' OR detalle LIKE '%<radicado>%'
ORDER BY id;
```

**Cada día hábil, mira los casos sin cerrar:** los que llevan 3 días hábiles sin respuesta
(`desde`) y los que están por vencer. `vence` cuenta por lo bajo, sin festivos: si lo anotaste
el día que llegó, nunca cae después del plazo de ley.

```sql
SELECT c.id AS caso,
       DATE_SUB(c.fecha_utc, INTERVAL 5 HOUR) AS entro,
       DATE(DATE_ADD(DATE_SUB(c.fecha_utc, INTERVAL 5 HOUR),
                     INTERVAL IF(c.tipo = 'consulta', 11, 18) DAY)) AS vence,
       c.tipo, c.canal, u.atendido_por,
       c.detalle AS primero, u.detalle AS ultimo,
       DATE_SUB(u.fecha_utc, INTERVAL 5 HOUR) AS desde
FROM eventos_titular c
JOIN eventos_titular u ON u.id = (
  SELECT MAX(e.id) FROM eventos_titular e
  WHERE e.id = c.id
     OR SUBSTRING_INDEX(e.detalle, ':', 1) LIKE CONCAT('%, caso ', c.id)
)
WHERE c.radicado IS NULL
  AND SUBSTRING_INDEX(IFNULL(c.detalle, ''), ':', 1) NOT REGEXP ', caso [0-9]+$'
  AND IFNULL(u.detalle, '') NOT LIKE 'Cerrado%'
ORDER BY c.id;
```

## Sacar la prueba de una autorización

Entrégala solo después de revisar el caso entre las dos (paso 2). Por
radicado:

```sql
SELECT c.radicado,
       DATE_SUB(c.creado_utc, INTERVAL 5 HOUR) AS fecha_colombia,
       s.nombre, s.telefono, s.estado,
       c.ip, c.user_agent, c.pagina_url,
       c.obligatorias_marcadas,
       c.terminos_texto, c.terminos_version, c.terminos_huella,
       c.datos_texto, c.datos_version, c.datos_huella,
       c.publicidad, c.publicidad_texto,
       c.metodo
FROM consentimientos c
JOIN solicitudes s ON s.radicado = c.radicado
WHERE c.radicado = '<radicado>';
```

Para un fijo o un número de otro país, saca primero los radicados con `buscar`,
después de correr `set +o history` (paso 1), y usa esa misma consulta con cada uno.

Por teléfono, solo para un celular colombiano. Cambia el número en las cuatro
formas; no busques por los últimos dígitos, porque saldrían datos de personas de
otros países:

```sql
SELECT c.radicado,
       DATE_SUB(c.creado_utc, INTERVAL 5 HOUR) AS fecha_colombia,
       s.nombre, s.telefono,
       c.ip, c.user_agent, c.pagina_url,
       c.obligatorias_marcadas,
       c.terminos_texto, c.terminos_version, c.terminos_huella,
       c.datos_texto, c.datos_version, c.datos_huella,
       c.publicidad, c.publicidad_texto,
       c.metodo
FROM consentimientos c
JOIN solicitudes s ON s.radicado = c.radicado
WHERE s.telefono IN ('3000000001', '573000000001', '+573000000001', '00573000000001')
ORDER BY c.id;
```

- `obligatorias_marcadas` en `1`: marcó las dos casillas obligatorias.
- `publicidad` en `1`: aceptó la publicidad; en `0`, no la aceptó.
- `_version` y `_huella` dicen qué documento aceptó. Para mostrar que el texto
  no ha cambiado, calcula la huella de los dos publicados, con la versión que
  salió en `terminos_version` y en `datos_version`. Deben ser iguales a
  `terminos_huella` y a `datos_huella`:

  ```bash
  curl -s https://<dominio>/legal/terminos/v<terminos_version>.md | sha256sum
  curl -s https://<dominio>/legal/datos-personales/v<datos_version>.md | sha256sum
  ```

Si buscaste por teléfono, revisen cada radicado como en el paso 2 y quiten los que no
cumplan. Entrega el resultado de la consulta junto con esos dos `.md`. Mira también
sus eventos: una autorización revocada después sigue probando que existió, pero ya no
permite usar los datos.

La tabla `consentimientos` no se edita ni se borra: la base rechaza cualquier
intento con `consentimientos es solo de insercion`. No quites esos disparadores.

## Publicar una versión nueva de un documento legal

Una versión publicada **no se corrige**, ni siquiera una tilde: cada
autorización apunta a la huella del texto que esa persona leyó. Todo cambio es
una versión nueva. Las reglas completas de los archivos están en
[src/content/legal/README.md](../src/content/legal/README.md).

1. En una rama, copia la última versión. Por ejemplo, para los términos:

   ```bash
   cp src/content/legal/terminos/v1.md src/content/legal/terminos/v2.md
   ```

2. En `v2.md` cambia `version: 2`, la `vigencia` (posterior a la de `v1.md`) y
   el texto. Déjalo con `borrador: true` mientras se revisa.
3. Cuando esté aprobado, pon `borrador: false` y fusiona el PR.
4. **El día de la vigencia**, no antes, arma el paquete y súbelo como dice
   [publicar.md](publicar.md#subir-una-versión-nueva). La versión vigente se
   decide al compilar: un paquete armado antes de esa fecha no trae la nueva.
5. Comprueba que la página muestra la versión nueva y que la anterior sigue
   publicada. El aviso de privacidad no tiene página: míralo debajo del
   formulario. Si cambiaste los términos o la política de datos, haz un envío de prueba y
   anota el radicado que sale en la pantalla. Debe quedar con la versión nueva:

   ```sql
   SELECT radicado, terminos_version, datos_version
   FROM consentimientos WHERE radicado = '<radicado>';
   ```

   Después suprime esa solicitud, con ese mismo radicado.

Quien tenía la página abierta desde antes verá, al enviar, «Actualizamos los
documentos legales. Recarga la página para leer la versión vigente y vuelve a
enviar.»: es lo esperado.

Si la política de datos cambia **para qué** se usan los datos, publicarla no
basta: a quienes ya autorizaron hay que pedirles una autorización nueva antes de
usar sus datos para eso.
