// DRIVE AMERICA — tools/build.mjs
// Concatenates src/** in dependency order, inlines styles.css, and writes the single
// self-contained dist/index.html (no remote deps, no WASM). (DEC-004, SYS-001..003)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Dependency-ordered module list (each attaches to global DA / exports under Node).
const MODULES = [
  'src/core/prng.js',
  'src/core/math.js',
  'src/world/network.js',
  'src/world/chunks.js',
  'src/world/heightfield.js',
  'src/world/terrainnoise.js',
  'src/world/intersections.js',
  'src/world/structures.js',
  'src/world/props.js',
  'src/world/determinism.js',
  'src/world/terrain.js',
  'src/world/build.js',
  'src/traffic/traffic.js',
  'src/traffic/lanes.js',
  'src/traffic/intersections.js',
  'src/traffic/police.js',
  'src/traffic/pursuit.js',
  'src/traffic/signals.js',
  'src/vehicle/specs.js',
  'src/vehicle/profiles.js',
  'src/vehicle/assists.js',
  'src/vehicle/tire.js',
  'src/vehicle/transmission.js',
  'src/vehicle/collision.js',
  'src/vehicle/physics.js',
  'src/render/gl.js',
  'src/render/meshes.js',
  'src/render/terrainmesh.js',
  'src/render/instance.js',
  'src/render/vehiclemesh.js',
  'src/render/camera.js',
  'src/render/sky.js',
  'src/render/sun.js',
  'src/render/weather.js',
  'src/render/postfx.js',
  'src/input/input.js',
  'src/ui/flow.js',
  'src/ui/hud.js',
  'src/ui/presets.js',
  'src/audio/core.js',
  'src/audio/engine.js',
  'src/audio/environment.js',
  'src/perf/detect.js',
  'src/perf/benchmark.js',
  'src/perf/adaptive.js',
  'src/perf/recommend.js',
  'src/core/config.js',
  'src/game/persist.js',
  'src/game/config.js',
  'src/game/save.js',
  'src/game/telemetry.js',
  'src/game/main.js',
];

const css = readFileSync(join(root, 'src/styles.css'), 'utf8');

const modulesJs = MODULES.map((m) => {
  const code = readFileSync(join(root, m), 'utf8');
  return '// ===== ' + m + ' =====\n' + code;
}).join('\n\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<title>Drive America</title>
<style>
${css}
</style>
</head>
<body>
<div id="app"></div>
<script>
${modulesJs}
;(function () {
  var app = document.getElementById('app');
  var canvas = document.createElement('canvas');
  canvas.className = 'game-canvas';
  app.appendChild(canvas);
  DA.main.seed = (typeof location !== 'undefined' && location.hash.length > 1)
    ? decodeURIComponent(location.hash.slice(1)) : 'drive-america-seed';
  DA.main.start(canvas, app);
})();
</script>
</body>
</html>
`;

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/index.html'), html, 'utf8');
console.log('Built dist/index.html (' + html.length + ' bytes, ' + MODULES.length + ' modules inlined)');
