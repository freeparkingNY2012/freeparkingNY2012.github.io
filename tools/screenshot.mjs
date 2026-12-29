// Headless gameplay screenshot tool.
// Renders the built game with a bundled headless Chromium (WebGL via
// SwiftShader) and captures gameplay screenshots to screenshots/.
// Run: node tools/screenshot.mjs [scene ...]
// Scenes: garage, highway (default), dusk, night, rain
import chromium from '@sparticuz/chromium';
import { chromium as playwright } from 'playwright-core';
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'screenshots');
mkdirSync(OUT, { recursive: true });

// Build the single-file deliverable first so we always shoot the latest code.
execFileSync('node', [join(ROOT, 'tools', 'build.mjs')], { stdio: 'inherit' });

// Serve the repo root on an ephemeral port (same contract as tools/dev.mjs).
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.png': 'image/png' };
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
const PORT = server.address().port;
const TARGET_URL = process.env.SCREENSHOT_URL ?? `http://127.0.0.1:${PORT}/`;
// garage is captured from the main menu, so it runs before the world is entered.
const wanted = process.argv.length > 2
  ? process.argv.slice(2)
  : ['garage', 'highway', 'dusk', 'night', 'rain'];

const SCENES = {
  highway: { time: '14.5', weather: 'clear', drive: true },
  dusk: { time: '18.75', weather: 'clear', drive: true },
  night: { time: '22.5', weather: 'clear', drive: true },
  rain: { time: '14.5', weather: 'rain', drive: true },
  garage: { time: '14.5', weather: 'clear', drive: false },
};

const browser = await playwright.launch({
  args: chromium.args.concat([
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
  ]),
  executablePath: await chromium.executablePath(),
  headless: true,
  // Headless Chromium needs libnss3/libnspr4; the sandbox ships them
  // under tools/chromium-libs (built from source, no LFS).
  env: {
    ...process.env,
    LD_LIBRARY_PATH: [join(ROOT, 'tools', 'chromium-libs'), process.env.LD_LIBRARY_PATH].filter(Boolean).join(':'),
  },
});

const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });

try {
  // Boot: wait for the WebGL renderer to come up, then enter the main menu.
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
    bodyStart: document.body.innerHTML.slice(0, 300),
  }));
  console.error('boot wait failed:', JSON.stringify(state, null, 2));
  await page.screenshot({ path: join(OUT, '_boot-debug.png') }).catch(() => {});
  throw e;
}
await page.waitForTimeout(1000); // let the boot screen finish its fade
await page.click('#btn-enter', { force: true });
await page.waitForTimeout(2000);

async function openSettingsFromPause() {
  await page.keyboard.press('Escape'); // pause
  await page.waitForTimeout(400);
  await page.click('#btn-pause-settings');
  await page.waitForTimeout(500);
}

async function setScene({ time, weather }) {
  await openSettingsFromPause();
  await page.fill('#set-time', time);
  await page.selectOption('#set-weather', weather);
  await page.waitForTimeout(400);
  await page.click('#scr-settings [data-back="main"]'); // back to pause
  await page.waitForTimeout(300);
  await page.click('#btn-resume'); // resume driving
  await page.waitForTimeout(1500); // let lighting/weather settle
}

let entered = false;
for (const name of wanted) {
  const scene = SCENES[name];
  if (!scene) { console.error(`unknown scene: ${name}`); continue; }

  if (name === 'garage') {
    await page.click('#btn-garage');
    await page.waitForTimeout(2000);
    const file = join(OUT, `${name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
    await page.click('#scr-garage [data-back="main"]');
    await page.waitForTimeout(800);
    continue;
  }

  if (!entered) {
    await page.click('#btn-drive');
    await page.waitForTimeout(3000);
    entered = true;
  }
  await setScene(scene);
  if (scene.drive) {
    await page.keyboard.down('KeyW');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(4000);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(1500);
    await page.keyboard.press('KeyS'); // brief brake flash for brake lights
    await page.waitForTimeout(300);
    await page.keyboard.up('KeyW');
  }
  await page.waitForTimeout(600);
  const file = join(OUT, `${name}.png`);
  await page.screenshot({ path: file });
  console.log(file);
}

if (errors.length) console.error('page errors:', errors.join('; '));
await browser.close();
server.close();
