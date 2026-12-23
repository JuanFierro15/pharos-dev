# pharos-dev

Landing de Pharos Dev en [Astro](https://astro.build), creada desde la plantilla `plantilla-sitios`. Lo que sigue viene de esa plantilla: requisitos, modo demo, pruebas y publicación.

## Requisitos

- Node 24 o superior.
- npm.

## Crear un cliente nuevo

1. Crea el repositorio privado del cliente a partir de esta plantilla y clónalo:

   ```bash
   gh repo create <cliente> --private --template JuanFierro15/plantilla-sitios
   git clone https://github.com/<cuenta>/<cliente>.git
   ```

2. Entra a la carpeta del cliente e instala las dependencias:

   ```bash
   npm install
   ```

## Variables de entorno

| Variable | Uso | Valor por defecto |
| --- | --- | --- |
| `SITIO_URL` | Variable obligatoria para compilar el sitio final: si falta o está vacía, `astro build` falla con un error. La demo (`SITIO_DEMO=1`) y las pruebas (`SITIO_PRUEBAS=1`) no la necesitan. Origen público del sitio (solo esquema y dominio); se usa en `canonical`, `og:url`, `og:image` y `robots.txt`. Debe ser un origen `http` o `https` sin ruta, sin `?` ni `#`; se acepta una sola barra final. Ejemplos válidos: `https://cliente.com` y `https://cliente.com/`. Ejemplos inválidos: `https://cliente.com/inicio`, `https://cliente.com?x=1`, `https://cliente.com/#arriba` y `ftp://cliente.com`. | `https://ejemplo.com`: sin aviso al compilar la demo o las pruebas; con aviso en `astro dev`, `astro check` y `astro preview` |
| `SITIO_DEMO` | Si vale exactamente `1`, activa el modo demo: todas las páginas llevan `noindex, nofollow` y `robots.txt` permite el rastreo para que el buscador lea el `noindex`. Cualquier otro valor lo desactiva; si el valor no es vacío, `0` ni `1`, el build advierte y sigue sin modo demo. | Desactivado |
| `SITIO_PRUEBAS` | Solo para pruebas: si vale exactamente `1`, inyecta la ruta `/prueba-jsonld` y compila en `dist-pruebas/` en vez de `dist/`. Nunca lo definas en producción; sin esa variable el build no incluye esa página. | Desactivado |

## Conectar la demo a Cloudflare Pages

En Cloudflare Pages crea el proyecto conectado al repositorio del cliente con estos ajustes:

- Comando de build: `npm run build`
- Carpeta de salida: `dist`
- Variable de entorno: `NODE_VERSION=24`
- Variable de entorno: `SITIO_DEMO=1`
- Variable de entorno: `SITIO_URL` con el origen de la demo en Cloudflare Pages (por ejemplo, `https://cliente.pages.dev`, sin ruta)

En Cloudflare Pages las variables de entorno se definen aparte para *Production* y para *Preview*: configura `SITIO_URL` y `SITIO_DEMO` en cada entorno según corresponda (por ejemplo, el dominio final en *Production* y la URL de la demo con `SITIO_DEMO=1` en *Preview*). Revisa las dos secciones antes de desplegar.

No definas `SITIO_PRUEBAS` en Cloudflare Pages: es solo para la suite de pruebas y nunca debe estar en producción.

La demo se publica sin indexación en buscadores gracias al modo demo. El `noindex` solo cubre las páginas HTML (no los PDF ni las imágenes de `public/`). Los encabezados de seguridad los toma Cloudflare Pages desde `public/_headers`, que se copia a `dist/_headers`.

## Permitir un mapa o un video embebido

La política `Content-Security-Policy` no permite iframes de terceros por defecto. Para incrustar un mapa o un video:

1. Agrega el dominio del proveedor a la directiva `frame-src` en `public/_headers` (por ejemplo, `frame-src https://www.google.com https://www.youtube.com;`).
2. Agrega el mismo cambio con los mismos valores en `public/.htaccess`, dentro del `Header always set Content-Security-Policy`.
3. Actualiza el valor esperado de `Content-Security-Policy` en la prueba 11 de `tests/plantilla.spec.ts` y en `tests/servidor/HtaccessTest.php` para que las pruebas de encabezados sigan reflejando el valor real.

La directiva `form-action 'self'` bloquea los formularios que envían a otro dominio. Para permitirlo, agrega el dominio del proveedor a `form-action` en `public/_headers` y `public/.htaccess` y actualiza las dos pruebas, igual que con `frame-src`.

## Publicar el sitio final en Apache o LiteSpeed

1. Corre `npm run build:final` con `SITIO_URL` definida. Se detiene si alguna versión que se va a publicar de un documento legal (la vigente o una anterior ya en vigor) es borrador o tiene datos pendientes. También genera `servidor/privado/vigentes.json`, que el servidor necesita para validar las versiones vigentes.
2. Sube el contenido de `dist/` al hosting compartido (por ejemplo, HostGator) y sube `servidor/privado/vigentes.json` junto con `dist/` (cada vez que se recompile el sitio). `dist/` ya incluye `.htaccess` con los encabezados de seguridad, la redirección a HTTPS y la página 404. Es un archivo oculto: si subes con el Administrador de archivos de cPanel, activa «Mostrar archivos ocultos» y confirma que quedó en `public_html`.
   Si subes por FTP, usa el modo binario: el modo ASCII cambia los saltos de línea de los documentos legales y su huella deja de coincidir.
3. Define `SITIO_URL` con el origen del dominio final al momento de compilar (por ejemplo, `https://cliente.com`, sin ruta). No definas `SITIO_DEMO` (o déjalo distinto de `1`) para que el sitio no quede en modo demo, y no definas `SITIO_PRUEBAS`.
4. Comprueba un documento legal ya publicado. El primer comando debe mostrar `text/markdown; charset=utf-8`; el segundo, la misma `huella` que tiene ese documento en `servidor/privado/vigentes.json`:

   ```bash
   curl -sI https://cliente.com/legal/terminos/v1.md | grep -i content-type
   curl -s https://cliente.com/legal/terminos/v1.md | sha256sum
   ```

5. Borra la demo de Cloudflare Pages (o quita su despliegue) cuando el sitio final esté publicado.

## Opciones del formulario

Las opciones de «¿Qué te interesa?» y los textos de las casillas viven en `src/lib/formulario.json`, en `servicios` y `casillas`. El selector de la página y el servidor salen de ese archivo.

- Un plan o extra nuevo se agrega en `src/lib/formulario.json` y en `src/lib/planes.ts`, con el mismo id y el mismo nombre (el id nuevo también va en el tipo `id` de `Plan` o `Extra`); para quitarlo, bórralo de los dos. `pqr` y `datos-personales` son fijos y no van en el archivo.
- Después corre `npm run build:final` y sube juntos `dist/` y `servidor/privado/vigentes.json`.
- En el servidor, `config.php` necesita `prefijo_radicado` (`PH`). No lo cambies después de publicar.

## Comandos

El build revisa el SEO de cada página; el servicio y la ciudad se configuran en `src/lib/configuracion-seo.ts`.

```bash
npm run dev      # servidor de desarrollo
npm run build    # compila el sitio estático en dist/
npm run preview  # sirve dist/ localmente
npm run check    # revisa tipos y errores de Astro
npm test         # ejecuta las pruebas de Playwright
npm run test:formulario  # pruebas de punta a punta del formulario (necesita Docker)
```

`npm test` compila en `dist-pruebas/`, que está en `.gitignore` y nunca se sube al hosting.

La suite completa (tipos, página, servidor y formulario) corre en GitHub Actions en cada push de un PR y en `main`: `.github/workflows/ci.yml`. En tu computador basta con las pruebas de lo que cambiaste, por ejemplo `npm test -- tests/secciones.spec.ts`; el PR se fusiona cuando la suite de su último commit pasa.
