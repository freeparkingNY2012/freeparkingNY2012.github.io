#!/usr/bin/env node
/*
 * Capture real gameplay frames from a standalone Drive America artifact.
 *
 * Optional tooling (not needed for npm test/build/verify):
 *   npm install --no-save puppeteer-core
 *   CHROME_PATH=/path/to/chrome node tools/capture-readme-screenshots.cjs
 *
 * Use --ref HEAD to capture the current branch, or --ref origin/main to
 * refresh the README from the latest main artifact. The script never edits
 * the game or injects game state; it only sends keyboard input and captures
 * the rendered canvas.
 */
const { execFileSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const root = resolve(__dirname, '..');
const arg = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
};
const ref = arg('--ref', 'origin/main');
const output = resolve(root, arg('--out', 'docs/screenshots'));
const executablePath = process.env.CHROME_PATH || process.env.CHROMIUM_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
const delay = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

let puppeteer;
try {
  puppeteer = require('puppeteer-core');
} catch {
  console.error('Screenshot capture needs optional puppeteer-core. Run: npm install --no-save puppeteer-core');
  process.exit(1);
}
if (!executablePath) {
  console.error('Set CHROME_PATH (or CHROMIUM_PATH) to a local Chrome/Chromium executable.');
  process.exit(1);
}

(async () => {
  const temporary = mkdtempSync(join(tmpdir(), 'drive-america-capture-'));
  let browser;
  try {
    const html = execFileSync('git', ['show', `${ref}:index.html`], {
      cwd: root,
      maxBuffer: 32 * 1024 * 1024,
    });
    const artifact = join(temporary, 'index.html');
    writeFileSync(artifact, html);
    const sourceCommit = execFileSync('git', ['rev-parse', ref], { cwd: root, encoding: 'utf8' }).trim();

    browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 1 },
    });
    const page = await browser.newPage();
    const browserErrors = [];
    page.on('pageerror', (error) => browserErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') browserErrors.push(message.text());
    });
    await page.goto(pathToFileURL(artifact).href, { waitUntil: 'load' });
    await page.waitForFunction(() => window.DA && DA.game && DA.game.demo, { timeout: 30000 });
    await delay(400);

    mkdirSync(output, { recursive: true });
    const captures = [];
    const capture = async (name) => {
      const state = await page.evaluate(() => ({
        speed: DA.game.demo.sim.state.speed,
        distance: DA.game.demo.distance,
        position: DA.game.demo.sim.state.position,
        gear: DA.game.demo.sim.state.gear,
        arrived: DA.game.demo.arrived,
      }));
      const file = `${name}.png`;
      await page.screenshot({ path: join(output, file) });
      captures.push({ file, ...state });
    };

    await capture('latest-main-start');
    await page.keyboard.down('ArrowUp');
    await page.waitForFunction(() => DA.game.demo.sim.state.speed > 10, { timeout: 20000 });
    await capture('latest-main-driving');
    await page.keyboard.down('ArrowRight');
    await delay(120);
    await capture('latest-main-turning');
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowUp');

    const manifest = {
      sourceRef: ref,
      sourceCommit,
      viewport: { width: 1280, height: 720 },
      captures,
      browserErrors,
    };
    writeFileSync(join(output, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    if (browserErrors.length) throw new Error(`Browser reported errors: ${browserErrors.join('; ')}`);
    console.log(`Captured ${captures.length} gameplay frames from ${sourceCommit} into ${output}`);
  } finally {
    if (browser) await browser.close();
    rmSync(temporary, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
