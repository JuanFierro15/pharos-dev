// Arma la portada realista: npm run portada -- <carpeta> [horizontal|vertical]
//
// Por formato usa tres archivos: <material>-dia y <material>-noche (las fotos) y
// <material>-video. Las fotos dan la primera y la última vista, en alta; el
// video da el recorrido y el agua en reposo. Todo queda en un solo archivo en
// src/assets/portada/. Los tiempos de corte, el ajuste fino del encuadre y el
// peso máximo están en portada.config.json. Con "final": "video", la última
// vista sale del video, por si no terminó igual que la foto de noche.
// Necesita ffmpeg; solo se corre al cambiar los videos, no al compilar.
//
// El archivo: 4 bytes con el largo del índice, el índice en JSON y los cuadros
// WebP seguidos. Primero van los que hacen falta para mostrar la escena.
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'src', 'assets', 'portada');
const CALIDADES = [74, 66, 58, 50, 42, 36];
const CUADROS_POR_SEGUNDO = 12;
const COSTURA = 0.5; // segundos en que el final del agua se funde con su inicio
const CADA = 8; // uno de cada ocho cuadros del recorrido va primero

function correr(programa, argumentos) {
  return new Promise((bien, mal) => {
    const proceso = spawn(programa, argumentos, { stdio: ['ignore', 'pipe', 'pipe'] });
    let salida = '';
    let error = '';
    proceso.stdout.on('data', (d) => (salida += d));
    proceso.stderr.on('data', (d) => (error += d));
    proceso.on('error', (e) =>
      mal(e.code === 'ENOENT' ? new Error(`No encuentro ${programa}: instala ffmpeg.`) : e),
    );
    proceso.on('close', (codigo) =>
      codigo === 0 ? bien(salida) : mal(new Error(`${programa} falló:\n${error.trim()}`)),
    );
  });
}

const ffmpeg = (...argumentos) => correr('ffmpeg', ['-y', '-v', 'error', ...argumentos]);

function buscar(carpeta, nombre, tipos) {
  const hallados = readdirSync(carpeta).filter(
    (a) => path.parse(a).name === nombre && tipos.includes(path.extname(a).slice(1).toLowerCase()),
  );
  if (hallados.length !== 1) {
    throw new Error(`En ${carpeta} debe haber un solo ${nombre} (${tipos.join(', ')}); hay ${hallados.length}.`);
  }
  return path.join(carpeta, hallados[0]);
}

// Codifica los cuadros por tandas: cada ffmpeg usa un solo núcleo.
async function aWebp(origen, salida, calidad, tandas) {
  mkdirSync(salida, { recursive: true });
  const total = readdirSync(origen).length;
  const porTanda = Math.ceil(total / tandas);
  await Promise.all(
    Array.from({ length: Math.ceil(total / porTanda) }, (_, i) => {
      const primero = String(i * porTanda + 1);
      return ffmpeg('-start_number', primero, '-i', path.join(origen, '%03d.png'), '-frames:v', String(Math.min(porTanda, total - i * porTanda)),
        '-c:v', 'libwebp', '-quality', String(calidad), '-compression_level', '4', '-start_number', primero, path.join(salida, '%03d.webp'));
    }),
  );
  return leerCuadros(salida);
}

const pesar = (cuadros) => cuadros.reduce((suma, c) => suma + c.length, 0);

function leerCuadros(carpeta) {
  return readdirSync(carpeta).sort().map((a) => readFileSync(path.join(carpeta, a)));
}

// Lo que se mueve en el agua en reposo, como transparencia: el agua del video
// se pone encima de la foto solo ahí, y las rocas y el faro quedan nítidos.
async function mascaraDelAgua(origen, salida, ancho, alto) {
  const w = Math.round(ancho / 4);
  const h = Math.round(alto / 4);
  const crudo = path.join(origen, '..', 'agua.gris');
  await ffmpeg('-i', path.join(origen, '%03d.png'), '-vf', `scale=${w}:${h}:flags=area`, '-pix_fmt', 'gray', '-f', 'rawvideo', crudo);
  const datos = readFileSync(crudo);
  const n = datos.length / (w * h);
  const mascara = Buffer.alloc(w * h);
  for (let p = 0; p < w * h; p++) {
    let suma = 0;
    let cuadrados = 0;
    for (let i = 0; i < n; i++) {
      const v = datos[i * w * h + p];
      suma += v;
      cuadrados += v * v;
    }
    const desvio = Math.sqrt(Math.max(0, cuadrados / n - (suma / n) ** 2));
    // Por debajo de 1 es ruido del video; desde 3, agua que se mueve.
    // Arriba se desvanece para que el corte de la franja no se note.
    const borde = Math.min(1, Math.floor(p / w) / (h * 0.06));
    mascara[p] = Math.round(255 * borde * Math.min(1, Math.max(0, (desvio - 1) / 2)));
  }
  const gris = path.join(origen, '..', 'mascara.gris');
  writeFileSync(gris, mascara);
  await ffmpeg('-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${w}x${h}`, '-i', gris,
    '-filter_complex', '[0]dilation,dilation,gblur=sigma=2.5,split[a][b];[a][b]alphamerge,format=yuva420p',
    '-frames:v', '1', '-c:v', 'libwebp', '-quality', '70', salida);
}

const VIDEOS = ['mp4', 'mov', 'webm'];
const FOTOS = ['png', 'jpg', 'jpeg', 'webp'];

async function armar(formato, c, carpeta, trabajo) {
  const video = buscar(carpeta, `${c.material}-video`, VIDEOS);
  const dia = buscar(carpeta, `${c.material}-dia`, FOTOS);
  const noche = c.foto.final === 'foto' ? buscar(carpeta, `${c.material}-noche`, FOTOS) : null;
  const datos = JSON.parse(
    await correr('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', video]),
  );
  const { width, height } = datos.streams[0];
  const duracion = Number(datos.format.duration);
  if (Math.abs(width / height - c.ancho / c.alto) > 0.02) {
    throw new Error(`${path.basename(video)} mide ${width}x${height}: no tiene la proporción ${c.ancho}:${c.alto}.`);
  }
  if (c.recorrido.hasta > duracion + 0.1 || c.agua.desde + c.agua.dura + COSTURA > c.recorrido.desde + 0.01) {
    throw new Error(`Los cortes de "${formato}" no caben en el video, que dura ${duracion} s: ajusta portada.config.json.`);
  }

  // El ajuste agranda la imagen y la corre, en fracciones del cuadro.
  const { escala, x, y } = c.ajuste;
  if (escala < 1 || Math.abs(x) > (escala - 1) / 2 || Math.abs(y) > (escala - 1) / 2) {
    throw new Error(`El ajuste de "${formato}" dejaría un borde vacío: sube la escala o corre menos.`);
  }
  const encuadre = [
    `scale=${Math.round(c.ancho * escala)}:${Math.round(c.alto * escala)}:flags=lanczos`,
    `crop=${c.ancho}:${c.alto}:(iw-ow)/2-${x}*ow:(ih-oh)/2-${y}*oh`,
    'hqdn3d=2:2:4:4',
  ].join(',');

  const crudos = { recorrido: path.join(trabajo, formato, 'recorrido'), agua: path.join(trabajo, formato, 'agua') };
  for (const d of Object.values(crudos)) mkdirSync(d, { recursive: true });
  const { desde, hasta, cuadros } = c.recorrido;
  const franjaY = Math.round((c.alto * c.agua.franja) / 2) * 2;
  const finAgua = c.agua.desde + c.agua.dura + COSTURA;
  await Promise.all([
    ffmpeg('-ss', String(desde), '-t', String(hasta - desde), '-i', video, '-an',
      '-vf', `${encuadre},fps=${cuadros / (hasta - desde)}`, '-frames:v', String(cuadros), path.join(crudos.recorrido, '%03d.png')),
    ffmpeg('-i', video, '-an', '-filter_complex',
      `[0]${encuadre},crop=iw:ih-${franjaY}:0:${franjaY},fps=${CUADROS_POR_SEGUNDO},split[a][b];` +
      `[a]trim=${c.agua.desde + COSTURA}:${finAgua},setpts=PTS-STARTPTS[a1];` +
      `[b]trim=${c.agua.desde}:${c.agua.desde + COSTURA},setpts=PTS-STARTPTS[b1];` +
      `[a1][b1]xfade=transition=fade:duration=${COSTURA}:offset=${c.agua.dura - COSTURA}`,
      '-frames:v', String(c.agua.dura * CUADROS_POR_SEGUNDO), path.join(crudos.agua, '%03d.png')),
  ]);

  const fotos = { dia: path.join(trabajo, formato, 'dia.webp'), noche: path.join(trabajo, formato, 'noche.webp'), mascara: path.join(trabajo, formato, 'mascara.webp') };
  const altoFoto = Math.round((c.foto.ancho * c.alto) / c.ancho);
  const enAlta = (origen, salida) =>
    ffmpeg('-i', origen, '-vf', `scale=${c.foto.ancho}:${altoFoto}:force_original_aspect_ratio=increase:flags=lanczos,crop=${c.foto.ancho}:${altoFoto}`,
      '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(c.foto.calidad), '-compression_level', '6', salida);
  await Promise.all([
    enAlta(dia, fotos.dia),
    enAlta(noche ?? path.join(crudos.recorrido, `${String(cuadros).padStart(3, '0')}.png`), fotos.noche),
    mascaraDelAgua(crudos.agua, fotos.mascara, c.ancho, c.alto - franjaY),
  ]);
  const sueltas = Object.fromEntries(Object.entries(fotos).map(([k, ruta]) => [k, readFileSync(ruta)]));

  // La calidad se elige con una muestra, uno de cada diez cuadros, para no
  // codificarlos todos en cada intento.
  const muestra = path.join(trabajo, formato, 'muestra');
  mkdirSync(muestra);
  const muestras = {};
  for (const [nombre, origen] of Object.entries(crudos)) {
    const archivos = readdirSync(origen).sort();
    const elegidos = archivos.filter((_, i) => i % 10 === 5);
    muestras[nombre] = { carpeta: path.join(muestra, nombre), veces: archivos.length / elegidos.length };
    mkdirSync(muestras[nombre].carpeta);
    elegidos.forEach((a, i) => copyFileSync(path.join(origen, a), path.join(muestras[nombre].carpeta, `${String(i + 1).padStart(3, '0')}.png`)));
  }
  const pesoFotos = pesar(Object.values(sueltas));
  const pesos = await Promise.all(
    CALIDADES.map(async (calidad) => {
      const partes = await Promise.all(
        Object.entries(muestras).map(async ([nombre, m]) => pesar(await aWebp(m.carpeta, path.join(muestra, `${nombre}-${calidad}`), calidad, 1)) * m.veces),
      );
      return pesoFotos + partes[0] + partes[1];
    }),
  );
  const desdeCalidad = pesos.findIndex((peso) => peso <= c.presupuesto);
  if (desdeCalidad < 0) {
    throw new Error(`"${formato}" pasa de ${c.presupuesto} bytes incluso con la calidad más baja: pide menos cuadros o una foto más pequeña.`);
  }

  const tandas = Math.max(1, Math.min(6, availableParallelism() - 2));
  for (const calidad of CALIDADES.slice(desdeCalidad)) {
    const recorrido = await aWebp(crudos.recorrido, path.join(trabajo, formato, `recorrido-${calidad}`), calidad, tandas);
    const agua = await aWebp(crudos.agua, path.join(trabajo, formato, `agua-${calidad}`), calidad, tandas);
    if (recorrido.length !== cuadros || agua.length !== c.agua.dura * CUADROS_POR_SEGUNDO) {
      throw new Error(`Faltan cuadros en "${formato}": ${recorrido.length} del recorrido y ${agua.length} del agua.`);
    }
    const archivo = empacar(c, sueltas, recorrido, agua, franjaY);
    if (archivo.length <= c.presupuesto) {
      return { archivo, calidad };
    }
  }
  throw new Error(`"${formato}" pasa de ${c.presupuesto} bytes incluso con la calidad más baja.`);
}

function empacar(c, fotos, recorrido, agua, franjaY) {
  const base = recorrido.map((_, i) => i).filter((i) => i % CADA === 0 || i === recorrido.length - 1);
  const partes = [];
  let posicion = 0;
  const poner = (cuadro) => {
    partes.push(cuadro);
    posicion += cuadro.length;
    return [posicion - cuadro.length, cuadro.length];
  };
  const lugares = new Array(recorrido.length);
  // Los cuadros de base van de primeros: con ellos se mide el equipo antes de
  // seguir bajando.
  for (const i of base) lugares[i] = poner(recorrido[i]);
  const dia = poner(fotos.dia);
  const mascara = poner(fotos.mascara);
  const lugaresAgua = agua.map(poner);
  const noche = poner(fotos.noche);
  const primeros = posicion;
  recorrido.forEach((cuadro, i) => (lugares[i] ??= poner(cuadro)));
  const indice = Buffer.from(
    JSON.stringify({
      ancho: c.ancho,
      alto: c.alto,
      franja: franjaY,
      porSegundo: CUADROS_POR_SEGUNDO,
      dia,
      noche,
      mascara,
      base,
      primeros,
      total: posicion,
      recorrido: lugares,
      agua: lugaresAgua,
    }),
  );
  const largo = Buffer.alloc(4);
  largo.writeUInt32LE(indice.length);
  return Buffer.concat([largo, indice, ...partes]);
}

const [carpeta, soloUno] = process.argv.slice(2);
const trabajo = mkdtempSync(path.join(tmpdir(), 'portada-'));
try {
  if (!carpeta) throw new Error('Falta la carpeta: npm run portada -- <carpeta> [horizontal|vertical]');
  const todos = JSON.parse(readFileSync(path.join(raiz, 'scripts', 'portada.config.json'), 'utf8'));
  if (soloUno && !Object.hasOwn(todos, soloUno)) throw new Error(`"${soloUno}" no es horizontal ni vertical.`);
  const config = soloUno ? { [soloUno]: todos[soloUno] } : todos;
  const listos = await Promise.all(
    Object.entries(config).map(async ([formato, c]) => [formato, await armar(formato, c, path.resolve(carpeta), trabajo)]),
  );
  // Se escribe al final: si uno falla, quedan los de antes.
  mkdirSync(destino, { recursive: true });
  for (const [formato, { archivo, calidad }] of listos) {
    writeFileSync(path.join(destino, `${formato}.bin`), archivo);
    console.log(`${formato}.bin: ${(archivo.length / 1e6).toFixed(2)} MB, calidad ${calidad}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(trabajo, { recursive: true, force: true });
}
