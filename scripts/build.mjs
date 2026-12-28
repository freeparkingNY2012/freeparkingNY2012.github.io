import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const moduleOrder = [
  'src/core/prng.js',
  'src/core/math.js',
  'src/core/config.js',
  'src/world/road-types.js',
  'src/world/world-gen.js',
  'src/world/traffic.js',
  'src/physics/vehicles.js',
  'src/physics/surface.js',
  'src/physics/dynamics.js',
  'src/input/input-manager.js',
  'src/audio/engine-audio.js',
  'src/render/shaders.js',
  'src/render/webgl.js',
  'src/ui/hud.js',
  'src/main.js',
];

function stripModuleSyntax(code, filePath) {
  let out = code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^\s*export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '')
    .replace(/^\s*export\s*\{[\s\S]*?\};?\s*$/gm, '');
  return `\n/* === ${filePath} === */\n${out}\n`;
}

const css = fs.readFileSync(path.join(rootDir, 'src/ui/styles.css'), 'utf8');
const bundledJs = moduleOrder
  .map((rel) => stripModuleSyntax(fs.readFileSync(path.join(rootDir, rel), 'utf8'), rel))
  .join('\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Drive America — Open-World Driving Simulator</title>
  <style>
${css}
  </style>
</head>
<body>
  <canvas id="game-canvas" aria-label="Drive America 3D viewport"></canvas>
  <div id="ui-root"></div>
  <script>
(() => {
  'use strict';
${bundledJs}
})();
  </script>
</body>
</html>
`;

const distDir = path.join(rootDir, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const distPath = path.join(distDir, 'drive-america.html');
const indexPath = path.join(rootDir, 'index.html');

fs.writeFileSync(distPath, html, 'utf8');
fs.writeFileSync(indexPath, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built standalone artifact: dist/drive-america.html and index.html (${kb} KB)`);
