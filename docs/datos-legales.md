# Las cédulas y la dirección de los textos legales

Los términos y la política de datos dicen quién responde: nombre, cédula y dirección. Las dos
cédulas y la dirección no están en los archivos: se ponen al compilar, desde tres variables.

**Nunca van en el repositorio, en una issue, en un PR, en una captura ni en un chat.** El repositorio
es público y su historial guarda para siempre lo que entre.

| Variable | Qué lleva | Cómo se escribe |
| --- | --- | --- |
| `LEGAL_CEDULA_JUAN` | la cédula de Juan David Fierro Calderón | de 6 a 10 números, con los puntos de miles o sin ellos. Se publica con puntos |
| `LEGAL_CEDULA_MIGUEL` | la cédula de Miguel Ángel Medina Díaz | igual |
| `LEGAL_DIRECCION` | la dirección en Neiva, sin la ciudad | en una línea, de 8 a 120 caracteres y con algún número. Solo letras, números, espacios y `# - . , ° º / ( )` |

- **Si falta una,** ese dato sale como «Pendiente» y `npm run build:final` no compila.
- **Si está vacía o mal escrita** (un espacio de más, por ejemplo), nada compila. El mensaje dice qué
  variable es y cómo se escribe, sin mostrar lo que tiene.
- **En las vistas previas de Cloudflare** siempre sale «Pendiente»: el código solo usa las variables
  en la rama `main`.

Antes de publicar la cédula de una persona, ella tiene que estar de acuerdo.

## En la demo, que está en Cloudflare

1. En el proyecto de Pages, en **Settings → Variables and Secrets**, crea las tres **solo en
   Production**, de tipo **Secret**.
2. **Después,** ese mismo día, fusiona el PR que cambia la `vigencia` de los dos textos a ese día. Las
   variables entran en la publicación siguiente, no al guardarlas. Al revés, el texto cambiaría sin
   cambiar de fecha.
3. Cuando termine de publicarse, comprueba. Responde `SÍ` o `NO` y qué falta, sin mostrar los datos:

   ```bash
   node scripts/comprobar-datos-legales.mjs https://pharos-dev.pages.dev
   ```

   Comprueba que salen, no que estén bien: abre la página y revisa que cada cédula sea la de su
   dueño.
4. **Si dice que todavía sale «Pendiente»** y las tres variables están en Production con su nombre
   exacto, el tipo **Secret** no está llegando al compilar. Bórralas, créalas de tipo **Text**, solo en
   Production, y vuelve a publicar. Quien entre a la cuenta de Cloudflare podrá verlas ahí.
5. Guarda la copia de los textos y anótala, como en
   [el paso 6](operacion.md#publicar-una-versión-nueva-de-un-documento-legal). Esas copias llevan los
   datos: van solo en la carpeta privada, nunca en un repositorio. El commit ya no basta para saber
   qué texto se publicó.

## En el sitio final

En el computador donde se arma el paquete, en la misma ventana de PowerShell y antes de
`npm run paquete` ([publicar.md](publicar.md#5-armar-y-subir-el-paquete)):

```powershell
$env:LEGAL_CEDULA_JUAN = Read-Host "Cédula de Juan"
$env:LEGAL_CEDULA_MIGUEL = Read-Host "Cédula de Miguel"
$env:LEGAL_DIRECCION = Read-Host "Dirección"
```

`Read-Host` los pide aparte: así no quedan en el historial de PowerShell. No los escribas en un
archivo `.env`. Al terminar, cierra la ventana y borra las carpetas `dist/` y `paquete/`: tienen los
textos completos.

No corras `scripts/vigentes.mjs` aparte: en una ventana sin las variables, la huella sería la de otro
texto. `npm run paquete` los hace juntos y comprueba que coincidan.

## Cambiar un dato

- **En la demo, en borrador:** cambia la variable y después fusiona un PR con la `vigencia` de ese día.
- **En el sitio final:** una versión publicada no cambia, y sus datos tampoco. Va una versión nueva del
  texto, con una marca y una variable nuevas (por ejemplo, `LEGAL_DIRECCION_2` en
  `src/lib/datos-legales.ts`). La variable anterior se conserva, porque la versión anterior la usa.

## Quitar un dato del todo

Cambiarlo en la página no basta: Cloudflare deja abierta cada publicación anterior en su propia
dirección, como `https://<código>.pharos-dev.pages.dev`.

1. Borra la variable en Cloudflare.
2. Fusiona un PR que cambie la `vigencia` a ese día. La página vuelve a decir «Pendiente».
3. En **Deployments**, borra todas las publicaciones de Production hechas mientras el dato estuvo. Si
   el panel no deja borrar alguna, en una terminal con la cuenta de Pharos:

   ```bash
   npx wrangler pages deployment list --project-name pharos-dev
   npx wrangler pages deployment delete <id> --project-name pharos-dev
   ```

4. Abre la dirección de una de las borradas: ya no debe cargar. En `pharos-dev.pages.dev`, la
   comprobación de arriba debe decir `NO`.
5. En el sitio final no basta con borrar la variable: `npm run paquete` pide el dato mientras una
   versión publicada tenga su marca, también si es una versión anterior.
   1. Guarda en la carpeta privada los textos completos que alguien aceptó: son la prueba.
   2. Prepara una versión nueva sin esa marca y saca del repositorio las versiones que la tienen: así
      dejan de publicarse.
   3. Sube ese paquete, y borra los paquetes y las carpetas `anterior-…` que tenían el dato.

Lo que otra persona o un buscador ya copió no se puede borrar. Y la ley pide que los textos digan
quién responde: antes de quitar uno del sitio final, consúltalo con el abogado.

## El día en que se pase a la S.A.S.

Los textos cambian completos: ya no responden dos personas naturales, sino la empresa, con su nombre,
su NIT y su dirección. Ese día:

1. Publica los textos nuevos, sin las marcas de las cédulas. Si la dirección es otra, cambia también
   esa variable.
2. En el sitio final, la versión anterior sigue publicada con las cédulas, y `npm run paquete` las
   sigue pidiendo. Consulta con el abogado si se queda así, porque alguien la aceptó.
   - **Si se queda,** no borres las variables ni las marcas.
   - **Si no,** quita las dos cédulas del todo, con los pasos de arriba, y después sus variables y sus
     marcas de `src/lib/datos-legales.ts`.
3. En la demo, quita las dos cédulas del todo, con los pasos de arriba.
