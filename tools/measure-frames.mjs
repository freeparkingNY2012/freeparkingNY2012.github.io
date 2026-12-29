// Real-browser frame-time measurement for the traffic LOD wiring (task
// 5.1.4.1, owed measurement #8). Builds the deliverable, serves it, boots
// the game in headless Chromium (software WebGL), drives with maximum
// traffic density, and records requestAnimationFrame deltas at two LOD
// budgets (quality high vs low). Numbers are software-renderer relative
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
// Record every animation frame timestamp before the page scripts run.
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
    bodyStart: document.body.innerHTML.slice(0, 200),
  }));
  console.error('boot wait failed:', JSON.stringify(state));
  throw e;
}
await page.waitForTimeout(800);
await page.click('#btn-enter', { force: true });
await page.waitForTimeout(1500);
await page.click('#btn-drive');
await page.waitForTimeout(2500);

// Max traffic density via the pause -> settings path.
async function setQuality(q) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.click('#btn-pause-settings');
  await page.waitForTimeout(400);
  await page.fill('#set-traffic', '1');
  await page.selectOption('#set-quality', q);
  await page.waitForTimeout(300);
  await page.click('#scr-settings [data-back="main"]');
  await page.waitForTimeout(300);
  await page.click('#btn-resume');
  await page.waitForTimeout(1500);
}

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
}

await setQuality('high');   // LOD tier high: maxActive 12, far 350 m
await measure('LOD high  :', 10);
await setQuality('low');    // LOD tier low:  maxActive 4,  far 130 m
await measure('LOD low   :', 10);

if (errors.length) console.error('page errors:', errors.join('; '));
await browser.close();
server.close();
