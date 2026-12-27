// Arma la portada realista: npm run portada -- <carpeta> [horizontal|vertical]
//
// Por formato usa <material>-dia, <material>-noche (las fotos) y
// <material>-video. Las fotos son lo que se ve; del video sale el movimiento del
// agua, guardado como cuánto se aclara o se oscurece cada punto del mar. Sirve
// igual de día y de noche. Del video sale también la noche sin el haz, que lo
// dibuja el código para poder moverlo. Un formato puede no tener video: con
// "agua.video" y "agua.zona" toma las olas de esa parte del video de otro.
//
// La cámara va de una foto a la otra por una malla: "puntos", en
// portada.config.json, dice dónde está cada cosa en la foto de día y dónde en la
// de noche, en fracciones de la imagen. Todo queda en un solo archivo por
// formato en src/assets/portada/: 4 bytes con el largo del índice, el índice en
// JSON y las imágenes WebP seguidas.
// Necesita ffmpeg; solo se corre al cambiar el material, no al compilar.
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'src', 'assets', 'portada');
const CUADROS_POR_SEGUNDO = 12;
const COSTURA = 0.5; // segundos en que el final del agua se funde con su inicio
const MALLA = { columnas: 32, filas: 18 };

const entre = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function correr(programa, argumentos) {
  return new Promise((bien, mal) => {
    const proceso = spawn(programa, argumentos, { stdio: ['ignore', 'pipe', 'pipe'] });
    const salida = [];
    let error = '';
    proceso.stdout.on('data', (d) => salida.push(d));
    proceso.stderr.on('data', (d) => (error += d));
    proceso.on('error', (e) => mal(e.code === 'ENOENT' ? new Error(`No encuentro ${programa}: instala ffmpeg.`) : e));
    proceso.on('close', (codigo) =>
      codigo === 0 ? bien(Buffer.concat(salida)) : mal(new Error(`${programa} falló:\n${error.trim()}`)),
    );
  });
}

function buscar(carpeta, nombre, tipos) {
  const hallados = readdirSync(carpeta).filter(
    (a) => path.parse(a).name === nombre && tipos.includes(path.extname(a).slice(1).toLowerCase()),
  );
  if (hallados.length !== 1) {
    throw new Error(`En ${carpeta} debe haber un solo ${nombre} (${tipos.join(', ')}); hay ${hallados.length}.`);
  }
  return path.join(carpeta, hallados[0]);
}

/** Un tramo del video como cuadros RGB, sin el ruido de la compresión. */
async function tramo(video, { ancho, alto, zona }, desde, hasta) {
  const recorte = zona ? `crop=iw*${zona[2]}:ih*${zona[3]}:iw*${zona[0]}:ih*${zona[1]},` : '';
  const crudo = await correr('ffmpeg', ['-v', 'error', '-ss', String(desde), '-t', String(hasta - desde), '-i', video, '-an',
    '-vf', `${recorte}scale=${ancho}:${alto}:flags=lanczos,hqdn3d=2:2:4:4,fps=${CUADROS_POR_SEGUNDO}`, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']);
  const largo = ancho * alto * 3;
  const cuadros = [];
  for (let i = 0; i + largo <= crudo.length; i += largo) cuadros.push(crudo.subarray(i, i + largo));
  if (cuadros.length < 6) throw new Error(`El video no tiene el tramo de ${desde} a ${hasta} s: ajusta portada.config.json.`);
  return cuadros;
}

/** El valor de cada punto que deja por debajo esa parte de los cuadros. */
function percentil(cuadros, parte) {
  const salida = Buffer.alloc(cuadros[0].length);
  const fila = new Uint8Array(cuadros.length);
  const cual = Math.floor((cuadros.length - 1) * parte);
  for (let i = 0; i < salida.length; i++) {
    for (let k = 0; k < cuadros.length; k++) fila[k] = cuadros[k][i];
    salida[i] = fila.sort()[cual];
  }
  return salida;
}

function promedio(cuadros) {
  const salida = new Float32Array(cuadros[0].length);
  for (const cuadro of cuadros) for (let i = 0; i < salida.length; i++) salida[i] += cuadro[i];
  return salida.map((v) => v / cuadros.length);
}

const gris = (datos, w, h) => sharp(datos, { raw: { width: w, height: h, channels: 1 } });
const color = (datos, w, h) => sharp(datos, { raw: { width: w, height: h, channels: 3 } });
const crudoGris = (imagen) => imagen.extractChannel(0).raw().toBuffer();

function dentroDe(poligono, x, y) {
  let si = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [a, b] = poligono[i];
    const [d, e] = poligono[j];
    if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) si = !si;
  }
  return si;
}

/** El mar abierto, de 0 a 255: lo demás se queda como en la foto. */
async function mascaraDelMar({ orilla, rocas }, { ancho, alto }) {
  const mascara = Buffer.alloc(ancho * alto);
  for (let p = 0; p < mascara.length; p++) {
    const x = (p % ancho) / ancho;
    const y = Math.floor(p / ancho) / alto;
    if (dentroDe(orilla, x, y) && !rocas.some((r) => dentroDe(r, x, y))) mascara[p] = 255;
  }
  return crudoGris(gris(mascara, ancho, alto).blur(2.5));
}

/**
 * El mar de la foto sin sus olas, que están quietas: queda el color, corrido a
 * lo ancho. Solo cuenta lo que es mar, para no traer el color de las rocas.
 */
async function alisarMar(foto, mascara, { ancho, alto }) {
  const parte = 6;
  const pesado = Buffer.alloc(ancho * alto * 3);
  for (let p = 0; p < mascara.length; p++) for (let i = p * 3; i < p * 3 + 3; i++) pesado[i] = Math.round((foto[i] * mascara[p]) / 255);
  const extender = (imagen) =>
    imagen.resize(Math.round(ancho / parte), alto, { fit: 'fill' }).blur(7).toColourspace('srgb').raw().toBuffer()
      .then((b) => sharp(b, { raw: { width: Math.round(ancho / parte), height: alto, channels: b.length / (Math.round(ancho / parte) * alto) } })
        .resize(ancho, alto, { fit: 'fill' }).raw().toBuffer());
  const [colores, peso] = await Promise.all([extender(color(pesado, ancho, alto)), extender(gris(mascara, ancho, alto))]);
  const canales = peso.length / mascara.length;
  const salida = Buffer.from(foto);
  for (let p = 0; p < mascara.length; p++) {
    const w = peso[p * canales] / 255;
    if (w > 0.02) for (let i = p * 3; i < p * 3 + 3; i++) salida[i] = entre(Math.round(colores[i] / w), 0, 255);
  }
  return salida;
}

/** Rellena un polígono con lo que hay en su borde, como una lona tensa. */
function rellenar(imagen, c, poligono) {
  const { ancho, alto } = c;
  const dentro = [];
  for (let y = 1; y < alto - 1; y++) {
    for (let x = 1; x < ancho - 1; x++) if (dentroDe(poligono, x / ancho, y / alto)) dentro.push(y * ancho + x);
  }
  const datos = Float32Array.from(imagen);
  // Se arranca con el promedio de arriba y abajo, y se tensa por pasadas.
  const adentro = new Uint8Array(ancho * alto);
  for (const q of dentro) adentro[q] = 1;
  for (let x = 0; x < ancho; x++) {
    for (let y = 1; y < alto; y++) {
      if (!adentro[y * ancho + x]) continue;
      let fin = y;
      while (adentro[fin * ancho + x]) fin++;
      for (let canal = 0; canal < 3; canal++) {
        const a = datos[((y - 1) * ancho + x) * 3 + canal];
        const b = datos[(fin * ancho + x) * 3 + canal];
        for (let k = y; k < fin; k++) datos[(k * ancho + x) * 3 + canal] = a + ((b - a) * (k - y + 1)) / (fin - y + 1);
      }
      y = fin;
    }
  }
  for (let vuelta = 0; vuelta < 300; vuelta++) {
    for (const q of dentro) {
      for (let canal = 0; canal < 3; canal++) {
        const i = q * 3 + canal;
        const media = (datos[i - 3] + datos[i + 3] + datos[i - ancho * 3] + datos[i + ancho * 3]) / 4;
        datos[i] += (media - datos[i]) * 1.8;
      }
    }
  }
  return Buffer.from(datos.map((v) => entre(Math.round(v), 0, 255)));
}

/** Pone la imagen del video encima de la foto en alta, solo donde diga la máscara. */
async function combinar(foto, baja, mascara, c) {
  const w = c.foto.ancho;
  const h = Math.round((w * c.alto) / c.ancho);
  const [alta, encima, parte] = await Promise.all([
    sharp(foto).resize(w, h, { fit: 'cover' }).removeAlpha().raw().toBuffer(),
    color(baja, c.ancho, c.alto).resize(w, h).raw().toBuffer(),
    crudoGris(gris(mascara, c.ancho, c.alto).resize(w, h)),
  ]);
  for (let p = 0; p < parte.length; p++) {
    const m = parte[p] / 255;
    if (!m) continue;
    // Un grano mínimo, para que el cielo liso no quede en franjas.
    const grano = (Math.random() - 0.5) * 2 * m;
    for (let i = p * 3; i < p * 3 + 3; i++) alta[i] = entre(Math.round(alta[i] * (1 - m) + encima[i] * m + grano), 0, 255);
  }
  return color(alta, w, h).webp({ quality: c.foto.calidad, effort: 6, smartSubsample: true }).toBuffer();
}

/** De la foto de día a la de noche: una lámina flexible que pasa por los puntos. */
function deformacion(puntos, proporcion) {
  if (!puntos.length) return (x, y) => [x, y];
  const n = puntos.length;
  const nucleo = (dx, dy) => {
    const r2 = (dx * proporcion) ** 2 + dy ** 2;
    return r2 ? r2 * Math.log(r2) : 0;
  };
  const m = Array.from({ length: n + 3 }, () => new Float64Array(n + 5));
  puntos.forEach(([[x, y], [u, v]], i) => {
    puntos.forEach(([[a, b]], j) => (m[i][j] = nucleo(x - a, y - b)));
    // Un poco de holgura: la lámina no se retuerce por un punto mal medido.
    m[i][i] += 0.0005;
    [1, x, y].forEach((valor, k) => (m[i][n + k] = m[n + k][i] = valor));
    m[i][n + 3] = u - x;
    m[i][n + 4] = v - y;
  });
  for (let i = 0; i < n + 3; i++) {
    let mayor = i;
    for (let j = i + 1; j < n + 3; j++) if (Math.abs(m[j][i]) > Math.abs(m[mayor][i])) mayor = j;
    [m[i], m[mayor]] = [m[mayor], m[i]];
    for (let j = 0; j < n + 3; j++) {
      if (j === i) continue;
      const f = m[j][i] / m[i][i];
      if (f) for (let k = i; k < n + 5; k++) m[j][k] -= f * m[i][k];
    }
  }
  const peso = m.map((fila, i) => [fila[n + 3] / fila[i], fila[n + 4] / fila[i]]);
  return (x, y) =>
    [0, 1].map((eje) => {
      let v = [x, y][eje] + peso[n][eje] + peso[n + 1][eje] * x + peso[n + 2][eje] * y;
      puntos.forEach(([[a, b]], i) => (v += peso[i][eje] * nucleo(x - a, y - b)));
      return v;
    });
}

function hacerMalla(c, formato) {
  const { columnas, filas } = MALLA;
  const mover = deformacion(c.puntos, c.ancho / c.alto);
  const puntos = [];
  for (let j = 0; j <= filas; j++) for (let i = 0; i <= columnas; i++) puntos.push(mover(i / columnas, j / filas));
  const en = (i, j) => puntos[j * (columnas + 1) + i];
  const margen = 1e-6;
  for (let j = 0; j <= filas; j++) {
    if (en(0, j)[0] > margen || en(columnas, j)[0] < 1 - margen) throw new Error(`La malla de "${formato}" deja un borde vacío a un lado, en la fila ${j}.`);
    for (let i = 0; i <= columnas; i++) {
      if (en(i, 0)[1] > margen || en(i, filas)[1] < 1 - margen) throw new Error(`La malla de "${formato}" deja un borde vacío arriba o abajo, en la columna ${i}.`);
      if (i && j && ((en(i, j)[0] <= en(i - 1, j)[0]) || (en(i, j)[1] <= en(i, j - 1)[1]))) {
        throw new Error(`La malla de "${formato}" se dobla cerca de (${(i / columnas).toFixed(2)}, ${(j / filas).toFixed(2)}): revisa los puntos.`);
      }
    }
  }
  return { columnas, filas, puntos: puntos.flat().map((v) => Math.round(v * 1e4) / 1e4) };
}

const VIDEOS = ['mp4', 'mov', 'webm'];
const FOTOS = ['png', 'jpg', 'jpeg', 'webp'];

async function armar(formato, c, carpeta) {
  const malla = hacerMalla(c, formato);
  const video = buscar(carpeta, `${c.agua.video ?? c.material}-video`, VIDEOS);
  const fotos = { dia: buscar(carpeta, `${c.material}-dia`, FOTOS), noche: buscar(carpeta, `${c.material}-noche`, FOTOS) };
  for (const foto of Object.values(fotos)) {
    const { width, height } = await sharp(foto).metadata();
    if (Math.abs(width / height / (c.ancho / c.alto) - 1) > 0.03) {
      throw new Error(`${path.basename(foto)} mide ${width}x${height}: no tiene la proporción ${c.ancho}:${c.alto}.`);
    }
  }
  const { ancho, alto } = c;
  const { desde, dura, franja, calidad, zona } = c.agua;
  const arriba = Math.round(alto * franja);
  // Con video propio se usa el cuadro entero; si no, solo la parte con olas.
  const olas = zona ? { ancho, alto: alto - arriba, zona } : c;
  const deDia = await tramo(video, olas, desde, desde + dura + COSTURA);
  const largo = dura * CUADROS_POR_SEGUNDO;
  const costura = COSTURA * CUADROS_POR_SEGUNDO;
  if (deDia.length < largo + costura) throw new Error(`Faltan cuadros del agua en "${formato}".`);
  const media = promedio(deDia);
  const [mascaraDia, mascaraNoche] = await Promise.all([mascaraDelMar(c.mar.dia, c), mascaraDelMar(c.mar.noche, c)]);

  // Las dos fotos sin olas propias donde el agua se mueve, y la noche sin haz.
  const chica = (foto) => sharp(foto).resize(ancho, alto, { fit: 'cover' }).removeAlpha().raw().toBuffer();
  const [fotoDia, fotoNoche] = await Promise.all([chica(fotos.dia), chica(fotos.noche)]);
  const marDia = zona ? await alisarMar(fotoDia, mascaraDia, c) : Buffer.from(media.map(Math.round));
  let marNoche;
  let dondeNoche = mascaraNoche;
  if (c.noche) {
    const { haz, desde: inicio, hasta } = c.noche;
    marNoche = rellenar(percentil(await tramo(video, c, inicio, hasta), 0.03), c, haz.zona);
    // El haz va a la izquierda de la torre: ni ella ni su balcón se tocan.
    const linterna = Math.max(...haz.zona.map(([x]) => x));
    const cambia = Buffer.alloc(ancho * alto);
    for (let p = 0; p < cambia.length; p++) {
      const y = Math.floor(p / ancho) / alto;
      const falta = (y < haz.balcon ? linterna : haz.torre) - (p % ancho) / ancho;
      if (falta <= 0 || y > franja) continue;
      const sobra = Math.max(...[0, 1, 2].map((i) => fotoNoche[p * 3 + i] - marNoche[p * 3 + i]));
      cambia[p] = Math.round(255 * entre((sobra - 1) / 3) * entre(falta / 0.012));
    }
    dondeNoche = await crudoGris(gris(cambia, ancho, alto).median(7).blur(2));
    for (let p = 0; p < dondeNoche.length; p++) dondeNoche[p] = Math.max(dondeNoche[p], mascaraNoche[p]);
  } else {
    marNoche = await alisarMar(fotoNoche, mascaraNoche, c);
  }

  // Un canal por foto, en un cuarto de tamaño y sin pérdida.
  const dosMascaras = Buffer.alloc(ancho * alto * 3);
  for (let p = 0; p < ancho * alto; p++) {
    dosMascaras[p * 3] = mascaraDia[p];
    dosMascaras[p * 3 + 1] = mascaraNoche[p];
  }

  // El agua: 128 es "igual que la foto"; más, más claro; menos, más oscuro.
  const salto = zona ? 0 : arriba * ancho * 3;
  const variacion = (cuadro) => {
    const salida = Buffer.alloc(ancho * (alto - arriba) * 3);
    for (let i = 0, j = salto; i < salida.length; i++, j++) salida[i] = entre(Math.round((128 * (cuadro[j] + 4)) / (media[j] + 4)), 0, 255);
    return salida;
  };
  const agua = await Promise.all(
    Array.from({ length: largo }, (_, i) => {
      const cuadro = Buffer.from(deDia[i + costura]);
      // Los últimos se funden con lo que había antes del primero: así da la vuelta.
      const parte = (i - (largo - costura) + 1) / (costura + 1);
      if (parte > 0) {
        const inicio = deDia[i - (largo - costura)];
        for (let k = 0; k < cuadro.length; k++) cuadro[k] = Math.round(cuadro[k] * (1 - parte) + inicio[k] * parte);
      }
      return color(variacion(cuadro), ancho, alto - arriba).webp({ quality: calidad, effort: 5 }).toBuffer();
    }),
  );
  const [dia, noche, mascara] = await Promise.all([
    combinar(fotos.dia, marDia, mascaraDia, c),
    combinar(fotos.noche, marNoche, dondeNoche, c),
    color(dosMascaras, ancho, alto).resize(ancho / 4, alto / 4).webp({ lossless: true }).toBuffer(),
  ]);
  const archivo = empacar({ ancho, alto, franja: arriba, porSegundo: CUADROS_POR_SEGUNDO, linterna: c.linterna, malla }, { dia, mascara, noche }, agua);
  if (archivo.length > c.presupuesto) {
    throw new Error(`"${formato}" pesa ${archivo.length} bytes y el máximo es ${c.presupuesto}: baja la calidad en portada.config.json.`);
  }
  return { archivo, pesos: { dia: dia.length, noche: noche.length, agua: agua.reduce((s, a) => s + a.length, 0) } };
}

function empacar(datos, { dia, mascara, noche }, agua) {
  const partes = [];
  let posicion = 0;
  const poner = (imagen) => {
    partes.push(imagen);
    posicion += imagen.length;
    return [posicion - imagen.length, imagen.length];
  };
  const lugares = { dia: poner(dia), mascara: poner(mascara), noche: poner(noche) };
  // Con las fotos y los primeros cuadros del agua ya se puede mostrar.
  const lugaresAgua = agua.map(poner);
  const [inicio, largo] = lugaresAgua[Math.min(3, agua.length - 1)];
  const indice = Buffer.from(JSON.stringify({ ...datos, ...lugares, agua: lugaresAgua, primeros: inicio + largo, total: posicion }));
  const cabeza = Buffer.alloc(4);
  cabeza.writeUInt32LE(indice.length);
  return Buffer.concat([cabeza, indice, ...partes]);
}

const [carpeta, soloUno] = process.argv.slice(2);
try {
  if (!carpeta) throw new Error('Falta la carpeta: npm run portada -- <carpeta> [horizontal|vertical]');
  const todos = JSON.parse(readFileSync(path.join(raiz, 'scripts', 'portada.config.json'), 'utf8'));
  if (soloUno && !Object.hasOwn(todos, soloUno)) throw new Error(`"${soloUno}" no es horizontal ni vertical.`);
  const listos = [];
  // De a uno: cada formato ocupa cerca de 1 GB de memoria mientras se arma.
  for (const formato of soloUno ? [soloUno] : Object.keys(todos)) listos.push([formato, await armar(formato, todos[formato], path.resolve(carpeta))]);
  // Se escribe al final: si uno falla, quedan los de antes.
  mkdirSync(destino, { recursive: true });
  for (const [formato, { archivo, pesos }] of listos) {
    writeFileSync(path.join(destino, `${formato}.bin`), archivo);
    const kb = (n) => `${Math.round(n / 1000)} KB`;
    console.log(`${formato}.bin: ${(archivo.length / 1e6).toFixed(2)} MB (día ${kb(pesos.dia)}, noche ${kb(pesos.noche)}, agua ${kb(pesos.agua)})`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
