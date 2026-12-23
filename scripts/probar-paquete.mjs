#!/usr/bin/env node
// Prueba el paquete de subida como quedará en el hosting: corre el comando
// real sobre una copia del sitio con los textos legales aprobados, extrae el
// .tar.gz en un Apache con la estructura de cPanel y le envía el formulario.
//   npm run test:paquete              con MySQL y con MariaDB
//   npm run test:paquete -- mariadb   con uno solo
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { borrarSitioTemporal, crearSitioTemporal } from '../tests/ayudas/sitio-temporal.ts';

const MOTORES = { mysql: 'mysql:8.0', mariadb: 'mariadb:10.6' };
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const puerto = process.env.PAQUETE_PUERTO ?? '8453';
const sitio = path.join(raiz, 'test-results', 'paquete-sitio');
const baseCompose = [
  'compose',
  '-p',
  'pharos-paquete',
  '-f',
  path.join(raiz, 'servidor', 'docker', 'compose.paquete.yaml'),
];

const pedidos = process.argv.slice(2);
const motores = pedidos.length > 0 ? pedidos : Object.keys(MOTORES);
for (const motor of motores) {
  if (!Object.hasOwn(MOTORES, motor)) {
    process.stderr.write(`Motor desconocido: ${motor}. Usa mysql o mariadb.\n`);
    process.exit(2);
  }
}

const env = { ...process.env, PAQUETE_PUERTO: puerto, BASE_DATOS_IMAGEN: MOTORES.mysql };
for (const clave of Object.keys(env)) {
  if (/^(?:SITIO_|LEGAL_ORIGEN_|FORMULARIO_ORIGEN_)/i.test(clave)) delete env[clave];
}

let actual = null;

function correr(comando, argumentos, opciones = {}) {
  return new Promise((resolver, rechazar) => {
    const hijo = spawn(comando, argumentos, { cwd: raiz, stdio: 'inherit', env, ...opciones });
    actual = hijo;
    hijo.on('error', rechazar);
    hijo.on('exit', (codigo) => {
      actual = null;
      if (codigo === 0) resolver();
      else rechazar(new Error(`${comando} ${argumentos.slice(0, 6).join(' ')} terminó con ${codigo}`));
    });
  });
}

const docker = (...argumentos) => correr('docker', [...baseCompose, ...argumentos]);
const comoPharos = (orden) =>
  docker('exec', '-T', '--user', 'pharos', '--workdir', '/home/pharos', 'php', 'bash', '-c', orden);

function bajar() {
  const resultado = spawnSync('docker', [...baseCompose, 'down', '-v', '--remove-orphans'], {
    cwd: raiz,
    stdio: 'inherit',
    env,
  });
  if (resultado.status !== 0) {
    process.stderr.write('No se pudo bajar el proyecto pharos-paquete.\n');
    process.exitCode = 1;
  }
}

function interrumpir(codigo) {
  return () => {
    actual?.kill();
    bajar();
    borrarSitioTemporal(sitio);
    process.exit(codigo);
  };
}
process.on('SIGINT', interrumpir(130));
process.on('SIGTERM', interrumpir(143));

async function probar(motor, paquete) {
  console.log(`\n== Paquete con ${MOTORES[motor]} ==`);
  env.BASE_DATOS_IMAGEN = MOTORES[motor];
  bajar();
  try {
    await docker('up', '--build', '--wait');
    // Los mismos pasos de docs/publicar.md, con el usuario de la cuenta.
    await docker('cp', path.join(sitio, 'paquete', paquete), 'php:/home/pharos/paquete.tar.gz');
    await docker(
      'cp',
      path.join(raiz, 'tests', 'paquete', 'config.paquete.php'),
      'php:/home/pharos/config-de-prueba.php',
    );
    await comoPharos(
      [
        'set -e',
        'tar -xzf paquete.tar.gz',
        'chmod 700 pharos-servidor',
        `sed 's/__PUERTO__/${puerto}/' config-de-prueba.php > pharos-servidor/config.php`,
        'chmod 600 pharos-servidor/config.php',
        'php pharos-servidor/migrar.php',
      ].join('\n'),
    );
    await correr(
      process.execPath,
      [
        path.join(raiz, 'node_modules', '@playwright', 'test', 'cli.js'),
        'test',
        '--config',
        'playwright.paquete.config.ts',
      ],
      { env: { ...env, PAQUETE_MOTOR: motor, PAQUETE_SITIO: sitio } },
    );
  } finally {
    bajar();
  }
}

try {
  crearSitioTemporal(sitio, { borrador: false, vigencia: '2025-01-01' });
  // Lo que puede tener el equipo de quien publica y nunca se sube.
  const privado = path.join(sitio, 'servidor', 'privado');
  writeFileSync(path.join(privado, 'config.php'), '<?php return ["clave_del_equipo"];\n');
  mkdirSync(path.join(privado, 'vendor', 'phpunit'), { recursive: true });
  writeFileSync(path.join(privado, 'vendor', 'phpunit', 'viejo.php'), '<?php\n');
  await correr(process.execPath, [path.join('scripts', 'paquete.mjs')], {
    cwd: sitio,
    env: { ...env, SITIO_URL: `https://localhost:${puerto}` },
  });
  const paquete = readdirSync(path.join(sitio, 'paquete')).find((n) => n.endsWith('.tar.gz'));
  for (const motor of motores) await probar(motor, paquete);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
} finally {
  borrarSitioTemporal(sitio);
}
