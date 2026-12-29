// Real browser gameplay captures for the README gallery. The game itself stays
// a single offline HTML file; these npm packages are development-only tools.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import chromium, { inflate, setupLambdaEnvironment } from '@sparticuz/chromium';
import { chromium as playwright } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const artifact = resolve(root, 'index.html');
const outputDir = resolve(root, 'docs/gallery');
const tempDir = resolve(root, 'dist/gallery-capture');
const manifestPath = resolve(outputDir, 'manifest.json');
const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

function checkGallery() {
  if (!existsSync(manifestPath)) throw new Error('Gallery manifest is missing; run npm run gallery');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const actualHash = sha256(artifact);
  if (manifest.artifactSha256 !== actualHash) throw new Error('Gallery is stale for index.html; run npm run gallery');
  for (const shot of manifest.shots || []) {
    const path = resolve(outputDir, shot.file);
    if (!existsSync(path) || readFileSync(path).length === 0) throw new Error(`Missing gallery image: ${shot.file}`);
  }
  console.log(`Gallery current: ${manifest.buildVersion} · ${manifest.shots.length} captures · ${actualHash.slice(0, 12)}`);
}

if (process.argv.includes('--check')) {
  try { checkGallery(); } catch (error) { console.error(`GALLERY CHECK FAILED: ${error.message}`); process.exit(1); }
} else {
  await captureGallery();
}

async function captureGallery() {
  if (!existsSync(artifact)) throw new Error('index.html is missing; run npm run build first');
  mkdirSync(tempDir, { recursive: true });
  mkdirSync(outputDir, { recursive: true });

  // @sparticuz/chromium bundles its AL2023 shared libraries for minimal
  // Linux containers. Other environments can set CHROMIUM_EXECUTABLE.
  const require = createRequire(import.meta.url);
  const binDir = resolve(dirname(require.resolve('@sparticuz/chromium')), '../bin');
  await inflate(resolve(binDir, 'al2023.tar.br'));
  setupLambdaEnvironment(join(tmpdir(), 'al2023', 'lib'));
  const executablePath = process.env.CHROMIUM_EXECUTABLE || await chromium.executablePath();
  const browser = await playwright.launch({
    executablePath,
    args: [...chromium.args, '--disable-dev-shm-usage'],
    headless: true,
    env: process.env,
  });
  const errors = [];
  const shots = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
    await page.goto(pathToFileURL(artifact).href, { waitUntil: 'load' });
    await page.waitForSelector('#btn-enter:not([disabled])', { timeout: 120000 });
    const bootMeta = await page.locator('#bootMeta').textContent();
    await page.click('#btn-enter');
    await page.click('#btn-drive');

    const state = async () => page.evaluate(() => ({
      version: window.__driveAmerica?.version,
      seed: window.__driveAmerica?.settings?.seed,
      camera: window.__driveAmerica?.settings?.camera,
      weather: window.__driveAmerica?.settings?.weather,
      timeOfDay: window.__driveAmerica?.settings?.timeOfDay,
      speedMph: Math.abs(window.__driveAmerica?.player?.speed || 0) * 2.2369362920544,
    }));
    const capture = async (file, caption) => {
      await page.waitForTimeout(350);
      const shotState = await state();
      await page.screenshot({ path: resolve(tempDir, file), type: 'jpeg', quality: 84 });
      shots.push({ file, caption, ...shotState });
      console.log(`captured ${file} (${shotState.speedMph.toFixed(1)} mph, ${shotState.camera}, ${shotState.weather})`);
    };

    // Drive until there is genuine motion; do not inject a speed or fake a scene.
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => (window.__driveAmerica?.player?.speed || 0) > 8, null, { timeout: 120000 });
    await capture('city-drive.jpg', 'City free drive — chase camera');
    await page.keyboard.press('KeyC');
    await page.keyboard.press('KeyC'); // chase -> hood -> cockpit
    await capture('cockpit-drive.jpg', 'Cockpit interior — live dashboard');
    await page.keyboard.up('KeyW');

    // Change the actual settings through the UI, then capture the same live game.
    await page.keyboard.press('Escape');
    await page.waitForSelector('#scr-pause.on');
    await page.click('#btn-pause-settings');
    await page.selectOption('#set-weather', 'storm');
    await page.selectOption('#set-camera', 'chase');
    await page.evaluate(() => {
      const time = document.getElementById('set-time');
      time.value = '21';
      time.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.click('#btn-settings-drive');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(900);
    await capture('storm-night.jpg', 'Storm drive at night — wet road and headlights');
    await page.keyboard.up('KeyW');

    if (errors.length) throw new Error(`Browser errors: ${errors.join(' | ')}`);
    const manifest = {
      buildVersion: packageJson.version,
      capturedAt: new Date().toISOString(),
      artifactSha256: sha256(artifact),
      worldSeed: shots[0]?.seed,
      browser: bootMeta,
      validation: { consoleErrors: errors, pageErrors: errors.filter((e) => e.startsWith('pageerror:')) },
      shots,
    };
    for (const shot of shots) renameSync(resolve(tempDir, shot.file), resolve(outputDir, shot.file));
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    console.log(`Gallery written to docs/gallery (${shots.length} real browser captures)`);
  } finally {
    await browser.close();
  }
}
