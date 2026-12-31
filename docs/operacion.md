# Operación: datos personales y documentos legales

Cómo atender a quien pregunta por sus datos, cómo probar una autorización y
cómo cambiar un documento legal. Los plazos y lo que se conserva los fija la
política de tratamiento de datos (secciones 5, 6 y 8): si cambia, manda ella.

Las solicitudes viejas, y más adelante la prueba de su autorización, se borran
[una vez al mes](#una-vez-al-mes-borrar-lo-que-venció).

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

**Quien recibe el mensaje,** el mismo día:

1. **Busca.** Mira el teléfono guardado en la solicitud que pide (consulta del paso 3) y
   búscalo como en el paso 1. Si no da un radicado o está suprimida, busca el número que dé
   o, si no, el número desde el que escribe.
2. **Anota el caso** con los radicados que salgan, sin `--radicado` y sin datos personales.
   Anota también el radicado que dio la persona, aunque esa solicitud ya esté suprimida: así
   no se borra la prueba de su autorización mientras el caso siga abierto.
   Si no hay ningún radicado, anota el caso igual. Cambia el canal y lo que pide, y di si es por otra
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

   > Recibimos tu petición. Tu número de radicado es [número del caso], del [día] a las [hora],
   > y te respondemos a más tardar el [fecha de `vence`]. Para cuidar los datos, necesitamos que
   > nos escribas por WhatsApp al [número] desde el teléfono que dejaste en el formulario, con tu
   > nombre y tu apellido. Si no puedes escribir desde ahí o pides por otra persona, dínoslo aquí
   > mismo, con el radicado del formulario o ese teléfono. Cómo tratamos los datos:
   > https://[dominio]/legal/datos-personales/

   Si la petición llegó por el formulario, su radicado es el `PH-…` que ya recibió.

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

**Si una no está, el caso la espera.** La otra lee los mensajes de las dos, pide la prueba que
falte y avisa la prórroga. Si ni así alcanza, revisa la lista con el abogado: si se cumple
entera, hace lo que pide; si no, no muestra, cambia ni borra nada, y responde que no se pudo
confirmar. Si se van las dos, una sigue mirando los mensajes y los casos.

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
el mismo paso. **No se puede deshacer.** Antes miren si es o fue cliente de alguna de las dos.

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
- Si le quedan otras solicitudes, comprueba que el caso también las nombra y, si falta alguna,
  anótala con el número del caso (paso 2). Así su plazo cuenta desde este contacto; si no,
  contaría desde uno más viejo y se podrían borrar antes de tiempo.
- La prueba de la autorización se conserva unos años más, sin nombre ni teléfono.
  Díselo en la respuesta, con el motivo y los años que dice la sección 8 de la política.
- Después de responderle, sácalo de las dos listas de difusión y borra lo que el comando no
  toca, que tiene los mismos datos: su conversación y su contacto en los dos WhatsApp, los
  correos que haya escrito por su cuenta y el correo de aviso de esa solicitud, en todos los
  buzones que lo reciben. Antes de borrar un chat o un correo, mira si hay que
  [guardar su prueba](#antes-de-borrar-un-chat-o-un-correo). Si queda otra solicitud con ese
  teléfono, anota antes en ella las dudas de ese chat, con `evento reclamo --radicado <otro>`;
  si queda un caso abierto, borra el chat al cerrarlo.

Los canales son `whatsapp`, `telefono`, `correo`, `formulario` y `presencial`.

| Respuesta del comando | Qué hacer |
| --- | --- |
| `No existe la solicitud …` | revisa el radicado |
| `La solicitud … ya estaba suprimida.` | si acabas de borrarla, ya quedó; si alguien pregunta por ella, no le digas que está suprimida: revísenlo entre las dos (paso 2) |
| `Error: …` y el uso | falta un dato o está mal escrito; no se guardó nada |
| `titular: error interno.` | no se pudo usar la base: revisa `config.php`, y mira en **Manage My Databases** que siga existiendo el usuario que creó las tablas (el de `base_datos_admin`): sin él, la base no deja suprimir ni borrar |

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

**Mira también lo que llegó por el formulario y nadie ha anotado,** por si el correo de aviso no
llegó. Debe salir vacía. Si sale un `pqr`, sigue
[Una queja o un reclamo sobre un servicio](#una-queja-o-un-reclamo-sobre-un-servicio); si sale un
`datos-personales`, [Atender una consulta o un reclamo](#atender-una-consulta-o-un-reclamo). Su
plazo corre desde `entro`, no desde hoy:

```sql
SELECT s.radicado, s.tipo,
       DATE_SUB(s.creada_utc, INTERVAL 5 HOUR) AS entro
FROM solicitudes s
LEFT JOIN eventos_titular e
  ON e.tipo NOT IN ('conservacion', 'vencimiento')
 AND (e.radicado = s.radicado OR e.detalle LIKE CONCAT('%', s.radicado, '%'))
WHERE s.tipo IN ('pqr', 'datos-personales')
  AND s.estado <> 'suprimida'
  AND e.id IS NULL
ORDER BY s.id;
```

## El registro aparte

Lo que no va en la base se anota en una hoja de cálculo con contraseña, fuera del repositorio, que
solo abren las dos personas que atienden. Las dos trabajan sobre la misma copia. Tiene tres
pestañas:

| Pestaña | Qué lleva |
| --- | --- |
| **Reclamos** | número (`PH-…` si llegó por el formulario; si no, `PQR-…`), día y hora en que llegó, canal, quién atiende, qué pide, cuándo vence, qué se respondió y qué día. Sin nombre ni teléfono: el radicado se busca en el chat o en el correo |
| **Avisos** | el texto del saludo automático y el del aviso de la página, la versión de la política que enlazaban, su fecha de vigencia, el commit publicado y desde qué día. Junto a la hoja se guarda una copia del `.md` de ese día |
| **Pruebas** | de cada chat o correo borrado: el número o el correo, día y hora del primer mensaje, la versión del aviso, qué día se borró y hasta cuándo se guarda esta fila |

## Una queja o un reclamo sobre un servicio

Los términos (sección 15) dan un número de radicado por cualquier canal y 15 días hábiles para
responder. Los pasos son los mismos llegue por donde llegue; solo cambia el número:

| Cómo llega | Con qué empiezas | Su número |
| --- | --- | --- |
| Por el formulario, como «Petición, queja o reclamo» | el correo de aviso, que dice eso en el asunto | el `PH-…` del asunto: la persona ya lo tiene, no le des otro |
| Por WhatsApp, por correo, por teléfono o en persona | su mensaje | el que sigue en la pestaña **Reclamos**. Empieza cada año: `PQR-2027-001`, `PQR-2027-002`… |

En los comandos, `<reclamo>` es ese número, y `<canal>`, por donde llegó: `formulario`, `whatsapp`,
`correo`, `telefono` o `presencial`.

1. **Anótalo el mismo día** en la pestaña **Reclamos**, con su número.
2. **Si no llegó por el formulario, responde con ese número:**

   > Recibimos tu reclamo. Tu número de radicado es PQR-2027-001, del [día] a las [hora]. Te
   > respondemos en máximo 15 días hábiles, y puedes preguntar por él con ese número.

3. **Busca su teléfono** en la base, como en [Encontrar sus solicitudes](#1-encontrar-sus-solicitudes).
   Si llegó por el formulario, el teléfono está en el correo de aviso.
   - **Si sale alguna solicitud,** abre además un caso que las nombre todas, para que no se borren
     sus datos mientras el reclamo siga abierto. Si llegó por el formulario siempre sale al menos
     una, la del reclamo:

     ```bash
     php pharos-servidor/titular.php evento reclamo --canal <canal> --atendio "Nombre de quien atiende" --detalle "Abierto: reclamo de un servicio, <reclamo>. <radicado> <radicado>"
     ```

     El número que responde es el del caso: anótalo en la misma fila.
   - **Si no sale ninguna, no abras un caso.** Uno sin ningún radicado `PH-…` puede ser de
     cualquiera, y frena el borrado mensual de todas las personas.
4. **Mira esa pestaña cada día hábil,** junto con los casos sin cerrar. No borres su chat ni su
   correo mientras el reclamo siga abierto. Si no alcanzas, avísale antes de que venza, con el
   motivo y la fecha nueva. **Si pide el retracto o un reembolso, los plazos son más cortos:** están
   en la sección 5 de la política de reembolso.
5. **Al responder,** anota en la fila qué se respondió y qué día. Si abriste un caso, ciérralo:

   ```bash
   php pharos-servidor/titular.php evento reclamo --canal <canal> --atendio "Nombre de quien atiende" --detalle "Cerrado, caso <número>: se respondió <reclamo>. <radicado> <radicado>"
   ```

Si además pide algo sobre sus datos, eso va como un caso aparte, con los pasos de
[Atender una consulta o un reclamo](#atender-una-consulta-o-un-reclamo).

## Antes de borrar un chat o un correo

La política (sección 8) guarda la prueba de la autorización más tiempo que la conversación. Si la
persona llenó el formulario, esa prueba ya está en la base. **Si solo escribió por WhatsApp o por
correo, anótala antes de borrar,** en la pestaña **Pruebas**:

1. El número o el correo desde el que escribió, y el día y la hora de su primer mensaje.
2. La versión del aviso que estaba puesta ese día: sale en la pestaña **Avisos**.
3. El día en que borras el chat, y hasta cuándo se guarda la fila: esa fecha más los años que la
   sección 8 da para la prueba.

No copies lo que escribió. Cuando se cumpla la fecha, borra la fila.

## Antes de enviar una promoción

La política (sección 3) lo promete:

1. Solo a quien marcó la casilla de publicidad y no pidió la baja.
2. Consulta esos números, antes de cada envío, en el Registro de Números Excluidos de la
   Comisión de Regulación de Comunicaciones. A quien esté inscrito no se le escribe, aunque haya
   marcado la casilla, salvo que nos haya autorizado otra vez después de inscribirse.
3. Máximo una vez por semana: de lunes a viernes de 7:00 a. m. a 7:00 p. m. y los sábados de
   8:00 a. m. a 3:00 p. m. Nunca los domingos ni los festivos.

## Una vez al mes: borrar lo que venció

La sección 8 de la política dice cuántos años se guarda una solicitud desde el último
contacto, y cuántos más se guarda la prueba de su autorización después de borrar los datos.
Nada se borra solo: el sitio dice cuáles pasaron su plazo, y las dos personas que atienden
miran cada una. Pongan un recordatorio mensual.

**1. Saca la lista.** No cambia nada:

```bash
php pharos-servidor/titular.php vencidas
```

- **Se pueden borrar, después de mirarlas:** sigue con el paso 2.
- **Esperan, por un caso abierto:** primero se cierra el caso, como en
  [Atender una consulta o un reclamo](#atender-una-consulta-o-un-reclamo).
- **Esperan, por un reclamo sin plazo de la misma persona:** tampoco se borran, hasta que los
  reclamos tengan plazo: coméntalo con la otra persona, y con el abogado si hace falta un plazo.
  No suprimas el reclamo para poder borrarlas.
- **Reclamos sin plazo, no se borran:** es lo esperado mientras `reclamos` esté en `null`.
  Coméntalo con la otra persona, y con el abogado si hace falta un plazo.
- **Pruebas de autorización que ya se pueden borrar:** sigue con el paso 6.
- **Pruebas que esperan, por un caso abierto:** igual, primero se cierra el caso.

La primera línea muestra los plazos de `config.php`. Si dice `prueba sin definir` o `prueba no
válida`, las pruebas no salen: escribe en `plazos_anios` los años de la sección 8.

Mira también los casos sin cerrar, con la consulta de cada día de
[Ver todo lo que se ha hecho](#4-ver-todo-lo-que-se-ha-hecho). Un caso que solo nombra
solicitudes suprimidas no frena las otras de esa persona: si hay uno así, no borres nada hasta
que se cierre. Antes de cerrarlo, si a esa persona le quedan otras, nómbralas en el caso.

**2. Mira cada solicitud.** El sitio solo sabe de los formularios y de lo que anotaste: no ve
WhatsApp, el correo ni quién es cliente. Saca el nombre y el teléfono en phpMyAdmin; no los
copies a un archivo ni a una nota:

```sql
SELECT nombre, telefono FROM solicitudes WHERE radicado = '<radicado>';
```

Cada persona los saca con el radicado y los busca en su WhatsApp, en su correo y entre sus
clientes: una sola no ve lo de la otra, y los datos no van por chat. Si la otra no está, la
solicitud la espera. Busca también el teléfono con `buscar` (paso 1 de la sección anterior, con
`set +o history` antes): así ves si tiene otras solicitudes.

**Si tiene otras, decide por todas antes de borrar la primera,** también por las que no están en
la lista. Al borrar una se pierde su teléfono, y si las demás lo tienen escrito de otra forma, ya
nada dice que eran de la misma persona.

1. Mira que sean suyas, con la consulta de arriba. Si el nombre es otro y no está claro,
   pregúntenle al abogado.
2. Si alguna tiene un caso abierto, no borres ninguna hasta cerrarlo. Tampoco si alguna es un
   reclamo (tipo `pqr` o `datos-personales`) y la lista dice que los reclamos no tienen plazo:
   coméntalo con la otra persona y con el abogado, y se quedan todas hasta que el plazo esté en
   la política y en `config.php`. El comando tampoco las borra, pero solo reconoce las que tienen
   el mismo teléfono.
3. Busca la última vez que se supo de esa persona: la más reciente entre las fechas en que
   llegaron todas, el `último contacto` de las que están en la lista,
   [los eventos](#4-ver-todo-lo-que-se-ha-hecho) de cada una, que `buscar` no muestra, y el
   WhatsApp, el correo y las llamadas de las dos. Los eventos `conservacion` y `vencimiento` no
   cuentan: no son un contacto suyo.
4. Con esa fecha, pasa cada una por la tabla, y conserva primero las que haya que conservar.

| Qué encuentras | Qué haces |
| --- | --- |
| Escribió o llamó después de `último contacto`, o tiene otras solicitudes | consérvala hasta el día siguiente a la última vez que se supo de ella más los años de su tipo de solicitud |
| Es cliente | consérvala un año, y vuelve a mirar entonces |
| Fue cliente | consérvala hasta el día siguiente al fin de la relación más los años de un cliente |
| Nada de eso | bórrala |
| Una de las dos no está segura | no la borren: pregúntenle al abogado |

Los años están en la sección 8; si los reclamos tienen un plazo propio, usa ese para ellos. Si
se cumplen varias filas, vale la fecha más lejana. Si la fecha que sale es hoy o ya pasó, esa
fila no cuenta: si no queda ninguna otra, bórrala, o déjala como está si no salió en la lista.

**3. Para conservarla,** con la fecha que salió de la tabla. El motivo va sin datos
personales, como `Es cliente` o `Escribió por WhatsApp`. Revisa la fecha antes: este
comando solo la alarga. Si la persona tiene varias, repítelo con cada una que haya que conservar,
esté o no en la lista:

```bash
php pharos-servidor/titular.php conservar <radicado> --hasta <AAAA-MM-DD> --atendio "Nombre y nombre" --detalle "<motivo>"
```

Si la fecha queda lejos, no cambia nada y pide confirmar los años, porque puede ser un error. Mira
bien la fecha. Si es esa, por ejemplo la de alguien que fue cliente, repite el comando con el
`--confirmar-anios` que muestra. Si ya guardaste una mal escrita, sigue
[Corregir una fecha mal escrita](#corregir-una-fecha-mal-escrita).

**4. Para borrarla,** corre primero el comando así, que solo muestra las fechas y el plazo:

```bash
php pharos-servidor/titular.php borrar-vencida <radicado> --atendio "Nombre y nombre"
```

Abre la política publicada y compara ese plazo con el de la sección 8. Si es el mismo,
escríbelo. **No se puede deshacer:**

```bash
php pharos-servidor/titular.php borrar-vencida <radicado> --atendio "Nombre y nombre" --plazo <años>
```

Si no es el mismo, no borres nada y corrige `plazos_anios` en `config.php`.

**5. Borren lo que el comando no toca,** cada persona lo suyo y el mismo día. Quien corrió el
comando le pasa a la otra el radicado: el asunto del correo de aviso lo trae, y ahí sigue el
teléfono.

1. Si con ese teléfono no queda ninguna otra solicitud, el chat y el contacto en los dos
   WhatsApp, también en las dos listas de difusión, y los correos que haya escrito por su cuenta:
   búscalos con el nombre y el teléfono del correo de aviso. No los borren si son de un cliente, o
   de alguien que lo fue y todavía está en el plazo de un cliente de la sección 8.
2. Al final, el correo de aviso de esa solicitud, en todos los buzones que lo reciben.

La prueba de la autorización sigue guardada, sin nombre ni teléfono, hasta que venza su propio
plazo.

**6. Mira cada prueba que ya se puede borrar.** La solicitud ya no tiene nombre ni teléfono:
solo queda el radicado, y con él deciden.

- Mira sus eventos con la primera consulta de
  [Ver todo lo que se ha hecho](#4-ver-todo-lo-que-se-ha-hecho). **Si hay alguno de hace menos de
  un año que no sea `conservacion` ni `vencimiento`, la prueba hace falta,** aunque el caso ya esté
  cerrado: alguien volvió a escribir por esa solicitud después de borrados sus datos, y todavía
  puede quejarse ante la Superintendencia de Industria y Comercio (SIC). Ese año es por
  prudencia: no es un plazo de la ley ni de la política.
- Confirmen entre las dos si hay un proceso, o un reclamo ante la SIC, en el que haga falta.

Si hace falta, o una de las dos no está segura, consérvala un año desde hoy con el comando del
paso 3 y vuelve a mirar entonces. El motivo va igual, sin datos personales:
`Hay un reclamo ante la SIC` o `Volvió a escribir hace menos de un año`.

Si no hace falta, corre primero el comando así, que solo muestra las fechas y el plazo:

```bash
php pharos-servidor/titular.php borrar-prueba <radicado> --atendio "Nombre y nombre"
```

Si dice que sus datos tenían una fecha para conservarse, confirma por qué en sus eventos: puede
que la prueba todavía haga falta.

Compara ese plazo con el que da la sección 8 para la prueba. Si es el mismo, escríbelo. **No se
puede deshacer:**

```bash
php pharos-servidor/titular.php borrar-prueba <radicado> --atendio "Nombre y nombre" --plazo <años>
```

Si no es el mismo, no borres nada y corrige `prueba` en `plazos_anios`. Los 3 años son lo mínimo
que exige la base; cuántos pone este sitio lo dice su política.

**7. Miren los chats y correos de quien nunca llenó el formulario,** cada persona los suyos: no
salen en la lista y tienen los mismos plazos de la sección 8. Los que ya vencieron se borran, con el
contacto, después de [guardar su prueba](#antes-de-borrar-un-chat-o-un-correo). No se borran si son
de un cliente todavía en su plazo, o si hay un caso o un reclamo abierto. Borren también las filas
de la pestaña **Pruebas** que ya cumplieron su fecha.

| Respuesta del comando | Qué hacer |
| --- | --- |
| `No se borró nada: …` | dice el motivo; si es la fecha, todavía no le toca. Si se conserva hasta una fecha mal escrita, [corrígela](#corregir-una-fecha-mal-escrita) |
| `No se cambió nada: …` | la fecha ya pasó o es hoy (mira debajo de la tabla del paso 2), pasa de 20 años (usa la fecha máxima que muestra), queda lejos y hay que confirmar los años (paso 3), o ya se conserva hasta esa fecha o por más tiempo |
| `titular: configuracion invalida: plazos_anios.solicitudes.` | falta en `config.php`: copia los años de la sección 8, sin comillas, y comprueba con `php -l pharos-servidor/config.php` |
| `titular: configuracion invalida: plazos_anios.reclamos.` | va `null`, sin comillas, mientras la política no diga cuántos años se guardan los reclamos ([por qué](publicar.md#6-configphp)); compruébalo igual |
| `titular: configuracion invalida: plazos_anios.prueba.` | copia los años que da la sección 8 para la prueba: un entero de 3 a 20, sin comillas; compruébalo igual |
| `No se borró nada: la base todavía no deja borrar la prueba …` | vuelve a intentarlo mañana; si sigue igual, revisen la fecha del servidor: puede estar mal |
| `… ya no tiene prueba de la autorización.` | ya se había borrado |
| `… ya está suprimida y no tiene prueba que conservar.` | no queda nada que conservar |
| `titular: falta correr migrar.php.` | corre `php pharos-servidor/migrar.php`; si dice `Sin migraciones pendientes.`, es una falla del sitio: revísenla antes de seguir |

## Corregir una fecha mal escrita

Con una fecha más lejana de lo debido, los datos se guardan de más. Corrígela apenas lo notes.

**1. Vuelvan a calcular la fecha buena, con lo que se sabe hoy,** entre las dos personas. No es la que
querías escribir ese día: después pudo pasar algo que la alargue, y un `conservar` que no cambió nada
no deja rastro.

- **Una solicitud:** con el paso 2 de [Una vez al mes](#una-vez-al-mes-borrar-lo-que-venció).
- **La prueba de una autorización,** si sus datos ya se borraron: con el paso 6. Miren sus eventos y
  confirmen entre las dos si hace falta. Si una no está segura, un año desde hoy.

Si ya no hay que conservarla, usa la fecha de mañana: desde ese día se puede borrar, si ya venció.

**2. Corrígela,** con la fecha mala tal como quedó guardada. El motivo dice por qué se conserva, sin
datos personales:

```bash
php pharos-servidor/titular.php conservar <radicado> --hasta <fecha buena> --corrige <fecha mala> --atendio "Nombre y nombre" --detalle "<motivo>"
```

| Respuesta del comando | Qué hacer |
| --- | --- |
| `… la fecha guardada de … es …, no ….` | si la que muestra es la mala, ponla en `--corrige`; si no, revisa el radicado |
| `… debe conservarse hasta …, por otro evento: …` | hay otra razón para guardarla, y es la que muestra: pon esa fecha en `--hasta`. Solo si esa razón también es un error, corrige después esa fecha con otro comando igual, que la lleve en `--corrige`. Si dice `se borró otra solicitud de la misma persona`, no se puede acortar: usa esa fecha o, si ya es la guardada, déjala |
| `… queda a … años de hoy …` | si es la fecha buena, o la de otro evento que hay que poner antes, repite el comando con el `--confirmar-anios` que muestra |
| `… los datos de … ya se borraron, …` | no hay nada que corregir |
| `… no tiene una fecha para conservarse.` | revisa el radicado: esa no se conserva |
| `… para alargar la fecha no hace falta --corrige.` | la nueva es igual o más lejana: revisa las dos, y si está bien, quita `--corrige` |

## Sacar la prueba de una autorización

Entrégala solo después de revisar el caso entre las dos (paso 2).

**Si solo escribió por WhatsApp o por correo,** su prueba no está en la base:

- **Si el chat o el correo sigue guardado,** es su primer mensaje, con el día y la hora.
- **Si ya se borró,** es su fila en la pestaña **Pruebas**, buscada por el número o el correo.

Entrégala con el texto del aviso de ese día, que está en la pestaña **Avisos**, y la copia del
`.md` de la política que se guardó con esa fila.

**Si llenó el formulario,** por radicado:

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

Si no sale nada con un radicado que existe, mira
[sus eventos](#4-ver-todo-lo-que-se-ha-hecho): la prueba pudo borrarse al vencer su plazo.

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

La tabla `consentimientos` no se edita nunca, y una prueba solo se borra cuando pasaron 3 años o
más desde que se borraron los datos de esa solicitud. La base rechaza lo demás: al editar responde
`consentimientos es solo de insercion` y, al borrar antes de tiempo, `consentimientos es solo de
insercion hasta que venza el plazo tras suprimir la solicitud`. Si al borrar también sale el mensaje
corto, falta una migración: corre `php pharos-servidor/migrar.php`. No quites esos
disparadores, y borra siempre con `borrar-prueba`: además respeta el plazo de la política y deja
la constancia.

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
6. **Si cambiaste la política de datos,** agrega ese mismo día una fila en la pestaña **Avisos**: el
   texto del saludo de WhatsApp y el del aviso de la página, la versión, su fecha de vigencia, el
   commit de `main` que se publicó y desde qué día. Guarda junto a la hoja una copia del `.md`,
   descargada de `/legal/datos-personales/v<n>.md` en el sitio. Los dos avisos enlazan siempre la
   vigente, así que el enlace no cambia. No borres la fila ni la copia anteriores: dicen qué política vio quien
   escribió antes.

**Si corriges un borrador que ya está publicado en la demo,** no hay versión nueva: cambia el texto
en su mismo archivo, pon la `vigencia` del día en que se publica y haz también el paso 6. La versión
sigue siendo la misma, y solo la fecha, el commit y la copia dicen qué texto leyó cada persona.

Quien tenía la página abierta desde antes verá, al enviar, «Actualizamos los
documentos legales. Recarga la página para leer la versión vigente y vuelve a
enviar.»: es lo esperado.

Si la política de datos cambia **para qué** se usan los datos, publicarla no
basta: a quienes ya autorizaron hay que pedirles una autorización nueva antes de
usar sus datos para eso.
