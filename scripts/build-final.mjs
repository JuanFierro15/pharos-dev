#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const astroBin = path.join(raiz, 'node_modules', 'astro', 'bin', 'astro.mjs');

const resultado = spawnSync(
  process.execPath,
  [astroBin, 'build', ...process.argv.slice(2)],
  {
    cwd: raiz,
    env: { ...process.env, SITIO_FINAL: '1' },
    stdio: 'inherit',
  },
);

process.exit(resultado.status ?? 1);
