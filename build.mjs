#!/usr/bin/env node
/*
 * Drive America — build: concatenate src/ modules into ONE self-contained
 * index.html (all CSS + JS inline, zero external references).
 * Usage: node build.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

const ORDER = [
  'src/core/namespace.js',
  'src/core/prng.js',
  'src/core/math.js',
  'src/core/gameloop.js',
  'src/core/input.js',
  'src/core/storage.js',
  'src/world/terrain.js',
  'src/world/roads.js',
  'src/vehicles/vehicle.js',
  'src/render/shaders.js',
  'src/render/renderer.js',
  'src/audio/audio.js',
  'src/ui/ui.js',
  'src/game/game.js',
  'src/main.js'
];

const bundle = ORDER.map((f) => `\n/* ==== ${f} ==== */\n` + readFileSync(f, 'utf8')).join('\n');

const CSS = readFileSync('src/ui/style.css', 'utf8');
const BODY = readFileSync('src/ui/index.template.html', 'utf8');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<meta name="theme-color" content="#0b0e14">
<title>Drive America — Open-Road Driving Simulator</title>
<meta name="description" content="Drive America: a procedurally generated American open-world driving simulator. One self-contained HTML file. No downloads, no servers, no WASM — just the open road.">
<style>
${CSS}
</style>
</head>
<body>
${BODY}
<script>
${bundle}
</script>
</body>
</html>
`;

writeFileSync('index.html', html);
const kb = (Buffer.byteLength(html) / 1024).toFixed(1);
console.log(`index.html built: ${kb} KB (${ORDER.length} modules inlined)`);
