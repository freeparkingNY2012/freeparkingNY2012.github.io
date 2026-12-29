// Real-browser frame-time measurement for the post-processing chain
// prototype (task 5.5.2.1, VIS-008, owed measurement). Builds the
// deliverable, serves it, boots the game in headless Chromium (software
// WebGL), drives at constant high quality, and records requestAnimationFrame
// deltas with the post chain forced ON vs OFF via the profiling hook
// window.__driveAmerica.setPostFX. Numbers are software-renderer relative
// measurements — not absolute GPU figures.
import chromium from '@sparticuz/chromium';
import { chromium as playwright } from 'playwright-core';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
execFileSync('node', [join(ROOT, 'tools', 'build.mjs')], { stdio: 'inherit' });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer((req, res) => {
  try {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (urlPath === '/') urlPath = '/index.html';
    const parts = urlPath.split('/').filter(Boolean);
    if (parts.some((p) => ['node_modules', '.git'].includes(p))) { res.writeHead(403); return res.end('forbidden'); }
    const file = join(ROOT, urlPath);
    if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(readFileSync(file));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const TARGET_URL = `http://127.0.0.1:${server.address().port}/`;

const browser = await playwright.launch({
  args: chromium.args.concat(['--no-sandbox', '--enable-unsafe-swiftshader']),
  executablePath: await chromium.executablePath(),
  headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: join(ROOT, 'tools', 'chromium-libs') },
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  window.__frames = [];
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => orig((t) => { window.__frames.push(t); cb(t); });
});
await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
try {
  await page.waitForFunction(() => {
    const c = document.querySelector('canvas');
    const b = document.getElementById('btn-enter');
    return !!c && c.width > 0 && c.height > 0 && b && !b.disabled;
  }, { timeout: 30000 });
} catch (e) {
  const state = await page.evaluate(() => ({
    url: location.href,
    canvas: (() => { const c = document.querySelector('canvas'); return c ? { w: c.width, h: c.height } : null; })(),
    btn: (() => { const b = document.getElementById('btn-enter'); return b ? { disabled: b.disabled } : null; })(),
  }));
  console.error('boot wait failed:', JSON.stringify(state));
  throw e;
}
await page.waitForTimeout(800);
await page.click('#btn-enter', { force: true });
await page.waitForTimeout(1500);
await page.click('#btn-drive');
await page.waitForTimeout(2500);

// Force high quality (post chain ON by tier) and disable auto-quality so the
// tier stays fixed while we toggle the chain via the profiling hook.
await page.evaluate(() => { window.__driveAmerica.settings.quality = 'high'; });

async function measure(label, seconds) {
  await page.evaluate(() => { window.__frames = []; });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(seconds * 1000);
  await page.keyboard.up('KeyW');
  const stats = await page.evaluate((secs) => {
    const f = window.__frames;
    const d = [];
    for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]);
    d.sort((a, b) => a - b);
    const sum = d.reduce((a, b) => a + b, 0);
    return {
      frames: f.length,
      secs: Math.round(secs),
      avgMs: d.length ? +(sum / d.length).toFixed(2) : null,
      p50Ms: d.length ? +d[Math.floor(d.length * 0.5)].toFixed(2) : null,
      p95Ms: d.length ? +d[Math.floor(d.length * 0.95)].toFixed(2) : null,
      maxMs: d.length ? +d[d.length - 1].toFixed(2) : null,
    };
  }, seconds);
  console.log(label, JSON.stringify(stats));
  return stats;
}

// Sanity: confirm the hook exists and the chain reports active.
const probe = await page.evaluate(() => ({
  hasHook: typeof window.__driveAmerica.setPostFX === 'function',
  settingsQuality: window.__driveAmerica.settings.quality,
}));
console.log('probe', JSON.stringify(probe));

// Warm up the software renderer (shader compilation, geometry upload) before
// measuring so the first run is not dominated by one-time costs.
await page.evaluate(() => window.__driveAmerica.setPostFX(true));
await page.keyboard.down('KeyW');
await page.waitForTimeout(6000);
await page.keyboard.up('KeyW');

// Interleave ON/OFF so renderer drift and GC do not bias one condition.
const runs = { on: [], off: [] };
const cycles = 3;
for (let c = 0; c < cycles; c++) {
  await page.evaluate(() => window.__driveAmerica.setPostFX(true));
  await page.waitForTimeout(800);
  runs.on.push(await measure('postfx ON :', 8));
  await page.evaluate(() => window.__driveAmerica.setPostFX(false));
  await page.waitForTimeout(800);
  runs.off.push(await measure('postfx OFF:', 8));
}

function median(arr, key) {
  const v = arr.map((r) => r[key]).filter((x) => x != null).sort((a, b) => a - b);
  return v.length ? +v[Math.floor(v.length / 2)].toFixed(2) : null;
}
const onMs = median(runs.on, 'avgMs');
const offMs = median(runs.off, 'avgMs');
const delta = onMs != null && offMs != null ? +(onMs - offMs).toFixed(2) : null;
const pct = (delta != null && offMs) ? ((delta / offMs) * 100).toFixed(1) : null;
console.log(`median avg: OFF ${offMs} ms, ON ${onMs} ms`);
console.log(`delta: ${delta === null ? 'n/a' : delta + ' ms'} avg (${pct === null ? 'n/a' : pct + '%'})`);

if (errors.length) console.error('page errors:', errors.join('; '));
await browser.close();
server.close();
