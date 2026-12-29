// Headless drive soak (owed verification #1, tasks 9.1.1.1–9.1.1.2):
// boots the real game in headless Chromium, enters a drive, and holds a
// simple steering/throttle pattern for the given duration while sampling
// the HUD for non-finite values. Reports console/page errors and any
// HUD anomalies. Software WebGL renderer: sim time advances on the
// fixed timestep accumulator regardless of wall-clock frame rate.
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

const seconds = Number(process.argv[2] || 120);

const browser = await playwright.launch({
  args: chromium.args.concat(['--no-sandbox', '--enable-unsafe-swiftshader']),
  executablePath: await chromium.executablePath(),
  headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: join(ROOT, 'tools', 'chromium-libs') },
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 200)}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console.error: ${msg.text().slice(0, 200)}`);
});

await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => {
  const c = document.querySelector('canvas');
  const b = document.getElementById('btn-enter');
  return !!c && c.width > 0 && c.height > 0 && b && !b.disabled;
}, { timeout: 30000 });
await page.waitForTimeout(800);
await page.click('#btn-enter', { force: true });
await page.waitForTimeout(1000);
await page.click('#btn-drive');
await page.waitForTimeout(2000);

// Simple driving pattern: hold throttle, weave left/right slowly, brake
// occasionally — keeps the player moving across chunks and junctions.
const started = Date.now();
let dir = 1;
let brakeUntil = 0;
const ticks = Math.ceil(seconds / 0.5);
const districtSamples = [];
for (let i = 0; i < ticks; i++) {
  if (Date.now() - started > seconds * 1000) break;
  const t = i * 0.5;
  await page.keyboard.down('KeyW');
  if (t > brakeUntil) {
    if (dir > 0) { await page.keyboard.down('KeyD'); await page.keyboard.up('KeyA'); }
    else { await page.keyboard.down('KeyA'); await page.keyboard.up('KeyD'); }
  }
  // periodic short brake + weave reversal
  if (i % 40 === 20) { await page.keyboard.down('KeyS'); brakeUntil = t + 1.2; }
  if (i % 40 === 21) await page.keyboard.up('KeyS');
  if (i % 30 === 0) dir = -dir;
  // sample district HUD for chunk-crossing evidence
  const d = await page.evaluate(() => {
    const el = document.getElementById('hudDistrict');
    return el ? el.textContent.trim() : null;
  });
  if (d && districtSamples[districtSamples.length - 1] !== d) districtSamples.push(d);
  await page.waitForTimeout(500);
}
await page.keyboard.up('KeyW'); await page.keyboard.up('KeyA'); await page.keyboard.up('KeyD'); await page.keyboard.up('KeyS');

const report = await page.evaluate(() => {
  const da = window.__driveAmerica || {};
  const p = da.player || {};
  const txt = (id) => { const el = document.getElementById(id); return el ? el.textContent : null; };
  const nums = {};
  for (const id of ['speedNum', 'rpmBar', 'hudClock', 'hudDistrict', 'hudSurface', 'hudPolice']) {
    const v = txt(id);
    if (v === null) continue;
    // Text fields (district/surface) are fine as-is; flag NaN/Infinity
    // anywhere, and treat pure-numeric fields as numeric samples.
    if (/NaN|Infinity|undefined/i.test(v)) { nums[id] = v; continue; }
    const m = v.match(/-?\d+(\.\d+)?/g) || [];
    if (m.length && /^[\s\d.,]+$/.test(v.trim())) nums[id] = Number(m[0]);
  }
  return {
    version: da.version,
    player: {
      x: p.x, z: p.z, speed: p.speed, heading: p.heading,
      finite: Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.speed),
    },
    hudNumbers: nums,
  };
});
const districts = districtSamples;

const badHud = Object.entries(report.hudNumbers).filter(([, v]) => !Number.isFinite(v)).map(([k, v]) => `${k}=${v}`);
console.log(`drive soak ${seconds}s (wall-clock):`);
console.log('version:', report.version);
console.log('player:', JSON.stringify(report.player));
console.log('HUD sample:', JSON.stringify(report.hudNumbers));
console.log('district sequence:', districts.join(' → ') || '(single district)');
console.log('non-finite HUD:', badHud.length ? badHud.join(', ') : 'none');
console.log('errors:', errors.length ? errors.slice(0, 10).join('\n  ') : 'none');
const ok = errors.length === 0 && badHud.length === 0 && report.player.finite;
console.log(ok ? 'SOAK PASSED' : 'SOAK FAILED');

await browser.close();
server.close();
process.exit(ok ? 0 : 1);
