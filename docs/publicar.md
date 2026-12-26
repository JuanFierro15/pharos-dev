# Publicar el sitio final en cPanel

Guía para el día de la publicación, y para cada versión que se suba después.
Los comandos se probaron en un Apache con la misma estructura de carpetas de
cPanel, con MySQL 8.0 y con MariaDB 10.6. Los nombres de los menús de cPanel
salen de su documentación y **no se han visto en el hosting real**: si uno
cambia, corrígelo aquí.

En los comandos, cambia:

| Marca | Por |
| --- | --- |
| `<dominio>` | el dominio, sin `https://` |
| `<usuario>` | el usuario de cPanel (es el nombre de la carpeta en `/home`) |
| `<paquete>` | el nombre del `.tar.gz` |

Las claves van solo en `config.php`, en el servidor, y en tu gestor de
contraseñas. Nunca en el repositorio, en una issue ni en un chat.

## Qué queda en el servidor

```
/home/<usuario>/
├── public_html/        lo que ve todo el mundo
│   ├── .htaccess, index.html, legal/, _astro/ …
│   └── api/solicitud.php
├── pharos-servidor/    lo privado: no se puede pedir por la web
│   ├── config.php      lo creas tú en el paso 6; el paquete nunca lo trae
│   ├── vigentes.json, migraciones/, src/, vendor/
│   └── migrar.php, titular.php
└── paquetes/           los .tar.gz subidos, para poder volver atrás
```

## Antes de ese día

- [ ] El hosting respondió las preguntas sobre PHP 8.2, disparadores, dos
      usuarios de base de datos, SSH y correo.
- [ ] Los textos legales están aprobados: en cada archivo de
      `src/content/legal/`, `borrador: false`, sin marcas `[[…]]` y con la
      `vigencia` en la fecha de publicación o antes. Mientras falte uno, el
      paquete no se arma.
- [ ] Ese cambio está en `main` con el CI en verde.
- [ ] Docker Desktop abierto en tu computador.

## 1. Dominio y SSL

1. El dominio apunta al hosting.
2. En **SSL/TLS Status**, el dominio tiene certificado. Si no, usa **Run
   AutoSSL** y espera.
3. Abre `https://<dominio>` en el navegador: debe cargar sin aviso de
   seguridad, aunque todavía muestre la página del hosting.

No sigas sin el paso 3. El sitio manda todo a `https` y le pide al navegador
que lo recuerde por un año: sin certificado, nadie podría entrar.

## 2. PHP

1. En **MultiPHP Manager**, marca el dominio, escoge PHP 8.2 o superior y
   **Apply**.
2. Entra por SSH (o por **Terminal** en cPanel, si aparece). El puerto lo dice
   el hosting; en HostGator compartido suele ser el 2222:

   ```bash
   ssh -p 2222 <usuario>@<dominio>
   ```

3. Comprueba la versión y las extensiones de la línea de comandos:

   ```bash
   php -v
   php -m | grep -E 'pdo_mysql|mbstring|openssl'
   ```

   Debe decir 8.2 o más y listar las tres. Si `php -v` muestra una versión
   vieja, usa `ea-php82` en lugar de `php` en todos los comandos de esta guía y
   de [operacion.md](operacion.md).

## 3. Base de datos y sus dos usuarios

En **Manage My Databases** (cPanel le pone tu usuario como prefijo a cada
nombre: anótalos completos):

1. Crea la base `pharos`.
2. Crea el usuario `admin` con una clave generada por cPanel. Agrégalo a la
   base con **ALL PRIVILEGES**. Solo se usa para crear las tablas.
3. Crea el usuario `sitio` con otra clave. Agrégalo a la base y marca **solo**
   `SELECT`, `INSERT`, `UPDATE` y `DELETE`. Es el que usa la página.

No uses el mismo para las dos cosas: el usuario del sitio no debe poder quitar
los disparadores que protegen el registro de autorizaciones.

## 4. Correo de los avisos

1. En **Email Accounts**, crea la cuenta que envía los avisos.
2. En **Connect Devices** de esa cuenta, anota el servidor de salida (SMTP) y
   el puerto con SSL (465).

## 5. Armar y subir el paquete

1. En tu computador, en `main` actualizado y sin cambios pendientes:

   ```powershell
   git switch main
   git pull
   npm ci
   $env:SITIO_URL = "https://<dominio>"
   npm run paquete
   ```

   Debe terminar en `Paquete listo: paquete/<paquete>`. Si se detiene, el
   mensaje dice qué falta y no queda ningún paquete a medias.

2. En **File Manager**, en la carpeta de inicio (`/home/<usuario>`, **no** en
   `public_html`), crea la carpeta `paquetes` y sube ahí el `.tar.gz`.
3. Si `public_html` trae una página de ejemplo del hosting (`index.php`,
   `default.html` o parecida), bórrala: puede salir en vez de la nuestra. Deja
   `cgi-bin` y `.well-known`.
4. Por SSH, extráelo desde la carpeta de inicio:

   ```bash
   cd ~
   tar -xpzf paquetes/<paquete>
   ls -A public_html
   ```

   La `p` deja los permisos que trae el paquete, sin importar los que ponga la
   cuenta.

   En la lista deben salir `.htaccess`, `api`, `index.html` y `legal`. Sin SSH
   se puede con **Extract** en el File Manager, con `/home/<usuario>` como
   destino.

5. Vuelve a **MultiPHP Manager** y aplica otra vez la versión de PHP. cPanel la
   guarda en `public_html/.htaccess`, y al extraer se reemplaza ese archivo.
   Hay que hacerlo **cada vez** que subas un paquete.

## 6. `config.php`

```bash
cd ~/pharos-servidor
cp config.ejemplo.php config.php
chmod 600 config.php
php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
```

`600` significa que solo tu cuenta lo lee. El último comando escribe una sal
nueva. Edita `config.php` y cambia:

| Campo | Valor |
| --- | --- |
| `origenes` | `https://<dominio>`; si `www` también abre el sitio, agrega `https://www.<dominio>` |
| `sal_ip` | la sal que salió arriba; no se cambia después |
| `prefijo_radicado` | se queda en `PH`; no se cambia después |
| `base_datos` | nombre completo de la base, y usuario y clave de `sitio` |
| `base_datos_admin` | la misma base, y usuario y clave de `admin` |
| `correo` | `host`, `usuario` y `contrasena` del paso 4; `puerto` 465 y `seguridad` `smtps`; en `remitente`, la misma cuenta de `usuario` (con otra, el servidor de correo puede rechazar el aviso); en `destinatarios`, a quién le llegan los avisos |

El `host` de las dos bases se queda en `localhost`. Comprueba que no quedó un
error de escritura:

```bash
php -l ~/pharos-servidor/config.php
```

## 7. Crear las tablas

```bash
cd ~
php pharos-servidor/migrar.php
```

Debe decir `Migraciones aplicadas: 001_tablas.sql,
002_disparadores_consentimientos.sql`. Si lo repites, dice `Sin migraciones
pendientes.`

**Si falla en la 002 con el error 1419** (`You do not have the SUPER
privilege and binary logging is enabled`), el hosting no deja crear
disparadores. Pide al soporte que encienda `log_bin_trust_function_creators` y
vuelve a correr el mismo comando: continúa donde quedó. **No publiques sin esa
migración**: sin ella, el registro de autorizaciones se podría editar.

## 8. Comprobaciones

No borres la demo hasta que pasen todas.

- [ ] **La API responde.** Debe dar `405` y `{"error":"metodo"}`:

  ```bash
  curl -s -w ' %{http_code}\n' https://<dominio>/api/solicitud.php
  ```

  Si da `500`, revisa la versión de PHP (paso 5.5), los permisos y
  `config.php`. El motivo queda en el registro de errores de PHP (**Errors** en
  cPanel, o un archivo `error_log`), sin claves.

- [ ] **Lo privado no se ve.** Las cuatro deben dar `403` o `404`:

  ```bash
  for ruta in pharos-servidor/config.php config.php paquetes/ api/error_log; do
    curl -s -o /dev/null -w "%{http_code} $ruta\n" "https://<dominio>/$ruta"
  done
  ```

  Si `api/error_log` da `200`, en **MultiPHP INI Editor** cambia `error_log` a
  `/home/<usuario>/errores-php.log` y borra el archivo.

- [ ] **`http` lleva a `https`.** Debe dar `301` y la dirección con `https`:

  ```bash
  curl -sI http://<dominio>/ | grep -iE '^(HTTP|location)'
  ```

- [ ] **Issue #16, tipo de los documentos.** Debe dar
  `text/markdown; charset=utf-8`:

  ```bash
  curl -sI https://<dominio>/legal/terminos/v1.md | grep -i '^content-type'
  ```

- [ ] **Issue #16, huella de los documentos.** Por SSH; las cuatro líneas deben
  decir `ok` (si la versión vigente ya no es la 1, cambia `v1`):

  ```bash
  for d in terminos datos-personales cookies reembolso; do
    h=$(curl -s "https://<dominio>/legal/$d/v1.md" | sha256sum | cut -d' ' -f1)
    grep -q "$h" pharos-servidor/vigentes.json && echo "ok $d" || echo "NO COINCIDE $d"
  done
  ```

- [ ] **Un envío real.** En la página, llena el formulario con datos de prueba
  tuyos. Debe salir el radicado y llegar el correo de aviso. Si el correo no
  llega, la solicitud se guardó igual: revisa `correo` en `config.php`.

- [ ] **Quedó la prueba de la autorización.** En **phpMyAdmin**, con la base
  escogida, corre la consulta de
  [operacion.md](operacion.md#sacar-la-prueba-de-una-autorización) con ese
  radicado. Las huellas deben ser las de `vigentes.json`.

- [ ] **Esa prueba no se puede cambiar.** En phpMyAdmin, con tu radicado:

  ```sql
  UPDATE consentimientos SET publicidad = publicidad WHERE radicado = 'PH-AAAAMMDD-NNNN';
  ```

  Debe fallar con `consentimientos es solo de insercion`. Si no falla, la
  migración 002 no quedó: vuelve al paso 7.

- [ ] **Suprime esa solicitud de prueba:**

  ```bash
  php pharos-servidor/titular.php suprimir PH-AAAAMMDD-NNNN --canal formulario --atendio "<tu nombre>" --detalle "Prueba de publicación"
  ```

- [ ] **La página se ve bien** en el celular y en el computador, y los enlaces
  del pie abren los cuatro documentos.

Al terminar: cierra la issue #16 con las dos salidas, y borra el proyecto de la
demo en Cloudflare Pages.

## Subir una versión nueva

1. Arma el paquete (paso 5.1) y súbelo a `paquetes/`, sin borrar el anterior.
2. Si el paquete trae migraciones nuevas, exporta antes la base desde
   phpMyAdmin (**Export**). Esa copia tiene datos personales: guárdala cifrada,
   fuera del repositorio, y bórrala cuando ya no haga falta.
3. Extrae y aplica otra vez la versión de PHP (pasos 5.4 y 5.5). `config.php` y
   la base no se tocan.
4. `php pharos-servidor/migrar.php`.
5. Repite las comprobaciones, incluidos el envío de prueba y su supresión.

Lo público y lo privado van siempre juntos, del mismo paquete: si las versiones
de los documentos no coinciden, el servidor rechaza todos los envíos con
«Recarga la página: el documento cambió.».

## Volver atrás

**A la versión anterior.** Extrae el paquete anterior encima, y aplica otra vez
la versión de PHP:

```bash
cd ~
ls paquetes
tar -xpzf paquetes/<paquete>
```

Devuelve la página, la API y `vigentes.json` a la vez. Los archivos que solo
tenía la versión nueva quedan ahí sin usarse. **No restaures la base** desde una
copia: se perderían las solicitudes y autorizaciones que llegaron después.

**Si falla la primera publicación** y no hay versión anterior, quita el sitio
mientras se arregla. La demo sigue en su dirección:

```bash
cd ~
mkdir -p retirado
find public_html -mindepth 1 -maxdepth 1 ! -name cgi-bin ! -name .well-known -exec mv -t retirado {} +
```

Para ponerlo de nuevo, vuelve al paso 5.4. La base y `config.php` siguen como
estaban.
