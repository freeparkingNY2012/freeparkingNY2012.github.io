#!/usr/bin/env node
/*
 * build.js — assemble the single-file Drive America game.
 *
 * Reads src/template.html and inlines every src/*.js module (in dependency
 * order) at the <!--DA_SCRIPTS--> marker, producing index.html at the repo
 * root: fully self-contained, no network, no WASM, GitHub-Pages ready.
 *
 * Usage: node build.js   (writes ./index.html)
 */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const order = [
  'src/core/rng.js',
  'src/core/math.js',
  'src/core/noise.js',
  'src/core/world.js',
  'src/core/vehicles.js',
  'src/core/vehicle.js',
  'src/render/gl.js',
  'src/render/meshes.js',
  'src/render/view.js',
  'src/input/input.js',
  'src/audio/audio.js',
  'src/main.js',
];

let scripts = '';
for (const rel of order) {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  if (src.includes('</script')) {
    throw new Error('Unsafe "</script" sequence in ' + rel);
  }
  scripts += '\n<script>\n/* ===== ' + rel + ' ===== */\n' + src + '\n</script>\n';
}

const tpl = fs.readFileSync(path.join(root, 'src/template.html'), 'utf8');
if (!tpl.includes('<!--DA_SCRIPTS-->')) throw new Error('template missing DA_SCRIPTS marker');
const out = tpl.replace('<!--DA_SCRIPTS-->', scripts);
const dest = path.join(root, 'index.html');
fs.writeFileSync(dest, out);
const kb = (Buffer.byteLength(out) / 1024).toFixed(1);
console.log('Built index.html: ' + kb + ' KB (' + order.length + ' modules inlined)');
