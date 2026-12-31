#!/usr/bin/env node
// Después de publicar: dice si las cédulas y la dirección ya salen en los
// textos legales, sin mostrarlas. Uso:
//   node scripts/comprobar-datos-legales.mjs https://<dominio>

const DOCUMENTOS = ['terminos', 'datos-personales'];
const MARCA = /\[\[|class="legal-marca"|Pendiente:/i;
const CEDULAS = /C\. C\. [1-9]\d{0,2}(?:\.\d{3}){1,3}(?!\d)/g;

const problemas = [];

async function pedir(ruta) {
  let respuesta;
  try {
    // Sin caché: justo después de publicar puede quedar la página anterior.
    respuesta = await fetch(new URL(ruta, sitio), {
      headers: { 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(20_000),
    });
    if (respuesta.ok) return await respuesta.text();
  } catch {
    problemas.push(`${ruta}: no se pudo abrir`);
    return null;
  }
  problemas.push(`${ruta}: responde ${respuesta.status}`);
  return null;
}

function revisar(ruta, texto) {
  if (texto === null) return;
  if (MARCA.test(texto)) problemas.push(`${ruta}: todavía dice «Pendiente»`);
  if (new Set(texto.match(CEDULAS)).size !== 2) problemas.push(`${ruta}: no están las dos cédulas`);
}

let sitio;
try {
  if (process.argv.length !== 3) throw new Error();
  sitio = new URL(process.argv[2]);
  if (!/^https?:$/.test(sitio.protocol)) throw new Error();
} catch {
  process.stderr.write('Uso: node scripts/comprobar-datos-legales.mjs https://<dominio>\n');
  process.exit(2);
}

for (const documento of DOCUMENTOS) {
  const pagina = `/legal/${documento}/`;
  const html = await pedir(pagina);
  revisar(pagina, html);
  if (html === null) continue;
  const md = new RegExp(`/legal/${documento}/v[1-9]\\d*\\.md`).exec(html)?.[0];
  if (md === undefined) {
    problemas.push(`${pagina}: no enlaza su .md`);
    continue;
  }
  const texto = await pedir(md);
  revisar(md, texto);
  const vigencia = texto === null ? undefined : /^vigencia: (\d{4}-\d{2}-\d{2})\r?$/m.exec(texto)?.[1];
  if (vigencia === undefined) {
    if (texto !== null) problemas.push(`${md}: no dice su vigencia`);
    continue;
  }
  const fechada = `/legal/${documento}/${vigencia}/`;
  revisar(fechada, await pedir(fechada));
}

if (problemas.length > 0) {
  process.stdout.write(`NO\n${problemas.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('SÍ: los datos salen en las páginas y en los archivos que se descargan.\n');
}
