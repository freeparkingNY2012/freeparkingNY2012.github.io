// Repeatable real-browser validation for the standalone build. This is an
// automated smoke suite, not a substitute for physical device/hardware testing.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import chromium, { inflate, setupLambdaEnvironment } from '@sparticuz/chromium';
import { chromium as playwright } from 'playwright-core';
import { districtAt } from '../src/rng.js';
import { gridRoadField, SCATTER_FOOTPRINT_MARGIN } from '../src/roadField.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const artifact = resolve(root, 'index.html');
const reportPath = resolve(root, 'docs/validation/browser.json');
const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const require = createRequire(import.meta.url);
await inflate(resolve(dirname(require.resolve('@sparticuz/chromium')), '../bin/al2023.tar.br'));
setupLambdaEnvironment(join(tmpdir(), 'al2023', 'lib'));
const browser = await playwright.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE || await chromium.executablePath(),
  args: [...chromium.args, '--disable-dev-shm-usage'], headless: true, env: process.env,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
page.on('console', (message) => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
const scenarios = [];
async function scenario(name, fn) {
  try {
    const details = await fn();
    scenarios.push({ name, passed: true, ...details });
    console.log(`PASS ${name}`);
  } catch (error) {
    scenarios.push({ name, passed: false, error: error.message });
    console.error(`FAIL ${name}: ${error.message}`);
  }
}
const waitBoot = async () => {
  await page.waitForSelector('#btn-enter:not([disabled])', { timeout: 120000 });
};
const diagnostics = () => page.evaluate(() => window.__driveAmerica.getDiagnostics());

try {
  await page.goto(pathToFileURL(artifact).href, { waitUntil: 'load' });
  await waitBoot();
  const bootMeta = await page.locator('#bootMeta').textContent();
  await page.click('#btn-enter');
  await page.click('#btn-drive');

  await scenario('pause and resume preserve the driving loop', async () => {
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => (window.__driveAmerica?.player?.speed || 0) > 1, null, { timeout: 60000 });
    await page.keyboard.up('KeyW');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#scr-pause.on');
    assert.equal(await page.evaluate(() => window.__driveAmerica.mode), 'paused');
    await page.click('#btn-resume');
    await page.waitForFunction(() => window.__driveAmerica.mode === 'driving');
    return { mode: await page.evaluate(() => window.__driveAmerica.mode) };
  });

  await scenario('save survives a standalone reload', async () => {
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('drive-america-save')));
    assert.ok(before && before.progress.drives >= 1);
    await page.reload({ waitUntil: 'load' });
    await waitBoot();
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('drive-america-save')));
    assert.equal(after.progress.drives, before.progress.drives);
    assert.equal(after.seed, before.seed);
    await page.click('#btn-enter');
    return { drives: after.progress.drives, seed: after.seed };
  });

  await scenario('low quality applies real renderer settings', async () => {
    await page.click('#btn-settings');
    await page.selectOption('#set-quality', 'low');
    await page.selectOption('#set-camera', 'chase');
    await page.click('#btn-settings-drive');
    await page.waitForFunction(() => window.__driveAmerica.mode === 'driving');
    const result = await page.evaluate(() => {
      let shadowCastingLights = 0;
      window.__driveAmerica.scene.traverse((object) => { if (object.isDirectionalLight && object.castShadow) shadowCastingLights++; });
      return { pixelRatio: window.__driveAmerica.renderer.getPixelRatio(), shadowCastingLights };
    });
    assert.equal(result.pixelRatio, 1);
    assert.equal(result.shadowCastingLights, 0);
    return result;
  });

  await scenario('road surfaces and roadside furniture share the distance field', async () => {
    const result = await page.evaluate(() => {
      const d = window.__driveAmerica;
      const points = [[185.5, 30], [185.7, 30], [188.6, 30], [188.7, 30], [10.4, 30], [10.6, 30]];
      const records = [...d.chunks.values()].flatMap((chunk) => chunk.roadside || []);
      const colliders = [...d.chunks.values()].flatMap((chunk) => chunk.colliders || [])
        .map((collider) => ({ x: collider.x, z: collider.z, r: collider.r }));
      return {
        surfaces: points.map(([x, z]) => ({ x, z, label: d.surfaceAt(x, z) })),
        records,
        colliders,
      };
    });
    assert.deepEqual(result.surfaces.map((item) => item.label), [
      'Asphalt', 'Gravel shoulder', 'Gravel shoulder', 'Grass', 'Asphalt', 'Gravel shoulder',
    ]);
    assert.ok(result.records.length > 0, 'expected emitted roadside records');
    const failures = result.records.filter((record) => {
      if (!Number.isFinite(record.clearance)) return true;
      const offsets = record.kind === 'barrier' ? [-record.halfLength, 0, record.halfLength] : [0];
      return offsets.some((offset) =>
        gridRoadField(record.x, record.z + offset).edgeDistance + 1e-7 < record.clearance);
    });
    assert.deepEqual(failures, [], 'roadside record below its required pavement clearance');
    const colliderFailures = result.colliders.filter((collider) =>
      !Number.isFinite(collider.r) || collider.r < 0 ||
      gridRoadField(collider.x, collider.z).edgeDistance + 1e-7 < collider.r + SCATTER_FOOTPRINT_MARGIN);
    assert.deepEqual(colliderFailures, [], 'scatter collider footprint overlaps pavement');
    const byKind = result.records.reduce((out, record) => {
      out[record.kind] = (out[record.kind] || 0) + 1;
      return out;
    }, {});
    return { surfaceChecks: result.surfaces, roadsideRecords: result.records.length, colliderRecords: result.colliders.length, byKind };
  });

  const seed = await page.evaluate(() => window.__driveAmerica.settings.seed);
  const targets = [];
  for (const wanted of ['city', 'suburban', 'desert', 'forest']) {
    let found = null;
    for (let x = -3600; x <= 3600 && !found; x += 180) {
      for (let z = -3600; z <= 3600; z += 180) {
        if (districtAt(x + 3.1, z + 3.1, seed) === wanted) { found = { x: x + 3.1, z: z + 3.1, requested: wanted }; break; }
      }
    }
    assert.ok(found, `could not find a road-grid test point for ${wanted}`);
    targets.push(found);
  }
  await scenario('four district chunk streams remain finite', async () => {
    const results = [];
    for (const target of targets) {
      await page.evaluate((point) => {
        const player = window.__driveAmerica.player;
        player.x = point.x; player.z = point.z; player.speed = 0; player.heading = 0;
      }, target);
      await page.waitForFunction(
        (wanted) => document.querySelector('#hudDistrict')?.textContent === wanted,
        target.requested,
        { timeout: 20000 },
      );
      const state = await diagnostics();
      const hudDistrict = await page.locator('#hudDistrict').textContent();
      assert.ok(Number.isFinite(state.player.x) && Number.isFinite(state.player.z));
      assert.equal(state.chunks.length, 9);
      assert.equal(hudDistrict, target.requested);
      results.push({ requested: target.requested, actual: hudDistrict, chunks: state.chunks.length });
    }
    return { method: 'scripted road-grid teleport; not a natural drive', results };
  });

  await scenario('speeding pursuit, stop, busted, and R restart', async () => {
    const city = targets.find((target) => target.requested === 'city');
    await page.evaluate((point) => {
      const player = window.__driveAmerica.player;
      player.x = point.x; player.z = point.z; player.speed = 0; player.heading = 0;
    }, city);
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => (window.__driveAmerica?.player?.speed || 0) > 14, null, { timeout: 90000 });
    await page.waitForFunction(() => window.__driveAmerica.police.visible, null, { timeout: 30000 });
    const pursuit = await diagnostics();
    await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyS');
    await page.waitForFunction(() => Math.abs(window.__driveAmerica.player.speed) < 1, null, { timeout: 30000 });
    // If the patrol is still approaching, place it just behind the stopped
    // player to exercise the bust transition deterministically. This is
    // explicitly reported as scripted setup, not a natural pursuit claim.
    await page.evaluate(() => {
      const d = window.__driveAmerica;
      if (!d.police.busted) {
        d.police.state.x = d.player.x;
        d.police.state.z = d.player.z - 3;
        d.police.state.speed = 0;
      }
    });
    await page.waitForFunction(() => window.__driveAmerica.police.busted, null, { timeout: 30000 });
    await page.keyboard.up('KeyS');
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => !window.__driveAmerica.police.busted && window.__driveAmerica.mode === 'driving');
    return { pursuitActive: pursuit.policeActive, bustAndRestart: true, policeSetup: 'natural pursuit + scripted close-range bust setup' };
  });

  await scenario('reset save restores defaults and clears device profiles', async () => {
    await page.keyboard.press('Escape');
    await page.waitForSelector('#scr-pause.on');
    await page.click('#btn-pause-settings');
    await page.click('#btn-reset-save');
    const state = await page.evaluate(() => ({
      drives: window.__driveAmerica.settings.progress.drives,
      timeOfDay: window.__driveAmerica.settings.timeOfDay,
      deviceProfiles: Object.keys(window.__driveAmerica.settings.deviceProfiles).length,
    }));
    assert.equal(state.drives, 0);
    assert.equal(state.timeOfDay, 10.5);
    assert.equal(state.deviceProfiles, 0);
    return state;
  });
} finally {
  const report = {
    buildVersion: packageJson.version,
    artifactSha256: sha256(artifact),
    capturedAt: new Date().toISOString(),
    browser: await page.locator('#bootMeta').textContent().catch(() => 'unknown'),
    scope: 'Automated Chromium/SwiftShader smoke tests; not physical gamepad/touch/hardware validation.',
    consoleErrors: errors,
    scenarios,
  };
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}

console.log(`Browser validation report: ${reportPath}`);
if (errors.length || scenarios.some((item) => !item.passed)) process.exitCode = 1;
