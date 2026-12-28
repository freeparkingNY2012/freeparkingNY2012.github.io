/* Verifies the build emits a structurally sound single-file artifact. */
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

let failures = 0;
const ok = (name, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failures++;
};

// 1) Build succeeds from clean state
try {
  execFileSync('node', ['build.mjs'], { stdio: 'pipe' });
  ok('build.mjs runs', true);
} catch (e) {
  ok('build.mjs runs', false);
}

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// 2) Required structural markers
ok('has doctype', html.toLowerCase().startsWith('<!doctype html>'));
ok('has canvas#game-canvas', html.includes('id="game-canvas"'));
ok('has menu screen', html.includes('id="menu-screen"'));
ok('has hud', html.includes('id="hud"'));
ok('has garage panel', html.includes('id="panel-garage"'));
ok('has single script block', (html.match(/<script>/g) || []).length === 1);

// 3) The inline bundle parses as valid JS (no execution)
const m = html.match(/<script>\n([\s\S]*?)\n<\/script>/);
ok('inline bundle extracted', !!m);
if (m) {
  try {
    new Function(m[1]);
    ok('inline bundle parses as valid JS', true);
  } catch (e) {
    console.log('      parse error: ' + e.message);
    ok('inline bundle parses as valid JS', false);
  }
}

// 4) Key modules present in bundle
for (const marker of ['DA.PRNG', 'DA.makeTerrain', 'DA.makeRoads', 'DA.makeVehicle', 'DA.Renderer', 'DA.UI', 'DA.Game', 'DA.FixedLoop']) {
  ok('bundle contains ' + marker, html.includes(marker));
}

// 5) Size sanity: self-contained but not bloated
const kb = Buffer.byteLength(html) / 1024;
ok('artifact is 100–600 KB (no external deps, no bloat)', kb > 100 && kb < 600);

process.exit(failures ? 1 : 0);
