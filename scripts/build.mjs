// Zero-dependency standalone HTML bundler for Drive America.
// Produces one self-contained, non-WASM HTML file at dist/drive-america.html and index.html.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

// Dependency-ordered module list.
const MODULE_ORDER = [
  'src/core/prng.js',
  'src/core/math.js',
  'src/core/loop.js',
  'src/core/storage.js',
  'src/world/road-network.js',
  'src/world/weather.js',
  'src/world/chunk-manager.js',
  'src/sim/vehicles-db.js',
  'src/sim/tire.js',
  'src/sim/powertrain.js',
  'src/sim/vehicle.js',
  'src/sim/traffic.js',
  'src/render/capabilities.js',
  'src/render/benchmark.js',
  'src/render/renderer.js',
  'src/input/input.js',
  'src/input/wheel-adapter.js',
  'src/audio/audio.js',
  'src/app.js',
];

function stripImportsExports(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^\s*export\s+(?=(function|const|let|var|class)\b)/gm, '');
}

const bundledJs = MODULE_ORDER.map((rel) => {
  const full = path.join(ROOT, rel);
  const src = fs.readFileSync(full, 'utf8');
  return `// === ${rel} ===\n${stripImportsExports(src)}`;
}).join('\n\n');

const css = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #0c1016; color: #eef2f7; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; user-select: none; }
  #game-canvas { position: fixed; inset: 0; width: 100%; height: 100%; display: block; }
  #ui-root { position: fixed; inset: 0; pointer-events: none; }
  .overlay { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: auto; padding: 16px; }
  .menu-bg { background: radial-gradient(circle at 50% 35%, rgba(16,24,38,0.52), rgba(8,12,18,0.88)); backdrop-filter: blur(4px); }
  .menu-card, .panel { background: rgba(14, 20, 30, 0.90); border: 1px solid rgba(255,255,255,0.14); border-radius: 14px; padding: 28px 32px; max-width: 560px; width: 100%; box-shadow: 0 24px 60px rgba(0,0,0,0.6); }
  .panel.wide { max-width: 820px; }
  .eyebrow { font-size: 11px; letter-spacing: 0.22em; color: #f5b942; font-weight: 700; margin-bottom: 8px; }
  h1 { font-size: 40px; letter-spacing: 0.06em; margin-bottom: 8px; }
  h2 { font-size: 24px; letter-spacing: 0.08em; margin-bottom: 14px; }
  .subtitle, .muted { color: #a8b3c4; font-size: 14px; margin-bottom: 16px; }
  .menu-vehicle-pill { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.10); border-radius: 8px; padding: 10px 14px; font-size: 13px; margin-bottom: 20px; }
  .btn-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
  .btn { background: rgba(255,255,255,0.10); color: #fff; border: 1px solid rgba(255,255,255,0.18); border-radius: 8px; padding: 11px 18px; font-weight: 600; font-size: 13px; letter-spacing: 0.06em; cursor: pointer; }
  .btn:hover { background: rgba(255,255,255,0.18); }
  .btn.primary { background: #e05226; border-color: #ff7a4f; }
  .btn.primary:hover { background: #f05f30; }
  .caps-line { margin-top: 16px; font-size: 12px; color: #8c9ab0; }
  .veh-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; margin-bottom: 12px; }
  .veh-card { background: rgba(255,255,255,0.05); border: 2px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 12px; cursor: pointer; }
  .veh-card.selected { border-color: #f5b942; background: rgba(245,185,66,0.12); }
  .swatch { height: 22px; border-radius: 5px; margin-bottom: 8px; }
  .veh-name { font-weight: 700; font-size: 14px; margin-bottom: 4px; }
  .veh-cat, .veh-stat { font-size: 12px; color: #b4c0d0; }
  .setting-group { margin-bottom: 14px; }
  .setting-group label { display: block; font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #9db0c8; margin-bottom: 6px; }
  .chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { background: rgba(255,255,255,0.08); color: #dce4f0; border: 1px solid rgba(255,255,255,0.14); border-radius: 6px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
  .chip.active { background: #f5b942; color: #111; border-color: #f5b942; font-weight: 700; }
  input[type=number] { background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.2); color: #fff; border-radius: 6px; padding: 8px 10px; width: 180px; }
  .hud-layer { position: fixed; inset: 0; pointer-events: none; }
  .hud-top-left { position: fixed; top: 14px; left: 14px; display: flex; gap: 8px; pointer-events: auto; }
  .hud-top-right { position: fixed; top: 14px; right: 14px; }
  .hud-bottom-right { position: fixed; right: 18px; bottom: 18px; }
  .hud-bottom-left { position: fixed; left: 16px; bottom: 16px; font-size: 12px; color: rgba(255,255,255,0.72); text-shadow: 0 1px 3px rgba(0,0,0,0.8); }
  .hud-btn { background: rgba(12,18,26,0.72); color: #fff; border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; padding: 7px 11px; font-size: 12px; font-weight: 600; cursor: pointer; }
  .hud-card { background: rgba(10,16,24,0.76); border: 1px solid rgba(255,255,255,0.16); border-radius: 8px; padding: 10px 12px; font-size: 12px; line-height: 1.5; }
  .hud-card.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .speed-cluster { background: rgba(10,16,24,0.76); border: 1px solid rgba(255,255,255,0.18); border-radius: 12px; padding: 12px 18px; text-align: right; min-width: 150px; }
  .speed-val { font-size: 46px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
  .speed-unit { font-size: 11px; letter-spacing: 0.16em; color: #f5b942; font-weight: 700; }
  .gear-row { font-size: 13px; color: #cfd8e6; margin-top: 4px; }
  .assists-row { margin-top: 4px; min-height: 16px; }
  .flag { display: inline-block; background: #f5b942; color: #111; font-size: 10px; font-weight: 800; padding: 1px 5px; border-radius: 3px; }
  .touch-pad { position: fixed; bottom: 54px; left: 14px; display: flex; gap: 8px; pointer-events: auto; }
  .touch-pad button { width: 52px; height: 52px; border-radius: 10px; background: rgba(15,22,32,0.72); color: #fff; border: 1px solid rgba(255,255,255,0.28); font-weight: 700; }
`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Drive America — Procedural Open-World Driving Simulator</title>
  <style>${css}</style>
</head>
<body>
  <canvas id="game-canvas"></canvas>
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

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist/drive-america.html'), html, 'utf8');
fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
console.log(`Built dist/drive-america.html and index.html (${html.length} bytes)`);
