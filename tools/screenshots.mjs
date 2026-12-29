// Automated gameplay screenshots for the README gallery (issue #1 smoke
// evidence, too). Requires a real Chromium via Playwright:
//
//   npm install --no-save playwright@1
//   npx playwright install --with-deps chromium
//   npm run build && node tools/screenshots.mjs
//
// Loads the freshly built single-file dist/drive-america.html (the same
// bytes committed as 3d.html; CI enforces equality), seeds a save via
// localStorage (drive-america-save), drives with scripted keys, and writes
// JPEGs into screenshots/. Console/page errors are collected and fail the
// run — a clean capture doubles as a zero-console-error boot check.
// In CI this runs via .github/workflows/screenshots.yml on every push.
import { mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'screenshots');
mkdirSync(outDir, { recursive: true });

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('playwright not installed. Run: npm install --no-save playwright@1 && npx playwright install --with-deps chromium');
  process.exit(2);
}

const errors = [];
function watch(page, scene) {
  page.on('pageerror', (e) => errors.push(`[${scene}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${scene}] console.error: ${m.text()}`); });
}

async function bootToMenu(page) {
  await page.waitForFunction(
    () => { const b = document.getElementById('btn-enter'); return b && !b.disabled; },
    null, { timeout: 120_000 },
  );
  await page.click('#btn-enter');
  await page.waitForTimeout(1200);
}

async function newSeededPage(browser, seedSettings, scene) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  watch(page, scene);
  await page.addInitScript((s) => {
    try { localStorage.setItem('drive-america-save', JSON.stringify(s)); } catch {}
  }, seedSettings);
  await page.goto(pathToFileURL(join(root, 'dist/drive-america.html')).href, { waitUntil: 'load', timeout: 60_000 });
  return { ctx, page };
}

const shot = async (page, name) => {
  const file = join(outDir, name);
  await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
  console.log('captured', name);
};

const browser = await chromium.launch({
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
});
try {
  // --- Day scenes: menu, garage, drive (chase + hood cams) ---
  const day = await newSeededPage(browser, { seed: 42, timeOfDay: 10.2, weather: 'clear', quality: 'medium' }, 'day');
  await bootToMenu(day.page);
  await shot(day.page, '01-menu.jpg');

  await day.page.click('#btn-garage');
  await day.page.waitForTimeout(1500);
  await shot(day.page, '02-garage.jpg');
  await day.page.click('#btn-garage-drive');
  await day.page.waitForTimeout(2500);

  await day.page.keyboard.down('w');
  await day.page.waitForTimeout(7000);
  await shot(day.page, '03-drive-day.jpg');
  await day.page.keyboard.press('c'); // hood / cockpit camera
  await day.page.waitForTimeout(3500);
  await shot(day.page, '04-cockpit.jpg');
  await day.page.keyboard.press('a');
  await day.page.waitForTimeout(1500);
  await day.page.keyboard.press('d');
  await day.page.waitForTimeout(2500);
  await shot(day.page, '05-drive-day-2.jpg');
  await day.page.keyboard.up('w');
  await day.ctx.close();

  // --- Night drive ---
  const night = await newSeededPage(browser, { seed: 42, timeOfDay: 21.3, weather: 'clear', quality: 'medium' }, 'night');
  await bootToMenu(night.page);
  await night.page.click('#btn-drive');
  await night.page.waitForTimeout(2500);
  await night.page.keyboard.down('w');
  await night.page.waitForTimeout(7000);
  await shot(night.page, '06-night.jpg');
  await night.page.keyboard.up('w');
  await night.ctx.close();

  // --- Rain afternoon ---
  const rain = await newSeededPage(browser, { seed: 7, timeOfDay: 15.5, weather: 'rain', quality: 'medium' }, 'rain');
  await bootToMenu(rain.page);
  await rain.page.click('#btn-drive');
  await rain.page.waitForTimeout(2500);
  await rain.page.keyboard.down('w');
  await rain.page.waitForTimeout(7000);
  await shot(rain.page, '07-rain.jpg');
  await rain.page.keyboard.up('w');
  await rain.ctx.close();
  // --- Sustained speeding in the city: pursuit policy should engage ---
  const chase = await newSeededPage(browser, { seed: 42, timeOfDay: 10.2, weather: 'clear', quality: 'medium' }, 'pursuit');
  await bootToMenu(chase.page);
  await chase.page.click('#btn-drive');
  await chase.page.waitForTimeout(4000);
  await chase.page.keyboard.down('w');
  await chase.page.waitForTimeout(9000); // city limit 13.5 m/s, 2.2 s sustain -> interceptor spawns behind
  await chase.page.keyboard.up('w'); // coast: interceptor cap 38 m/s closes on the player
  await chase.page.waitForTimeout(2500);
  await chase.page.keyboard.press('c'); // hood
  await chase.page.keyboard.press('c'); // cinematic orbit (interceptor comes into view behind)
  await chase.page.waitForTimeout(8000);
  await shot(chase.page, '08-pursuit.jpg');
  await chase.ctx.close();
} finally {
  await browser.close();
}

if (errors.length) {
  console.error('\nRUNTIME ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('\nAll scenes captured, zero page/console errors.');
