import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { encodePNG } from './lib/framebuffer.mjs';
import { createPreviewState, renderSoftwareScene } from './lib/software-scene.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outputDir = path.join(rootDir, 'docs', 'images');

/**
 * These are software-rendered previews, not browser/WebGL captures. Every
 * scene starts from a seeded world and advances the real VehicleDynamics and
 * TrafficManager with a fixed 120 Hz step before drawing.
 */
export const SCENES = [
  {
    name: 'clear chase',
    file: 'drive-america-day.png',
    options: { seed: 1776, weather: 'clear', cameraMode: 'chase', simulationSeconds: 6 },
  },
  {
    name: 'golden hour far camera',
    file: 'drive-america-sunset.png',
    options: { seed: 1776, weather: 'sunset', cameraMode: 'far', simulationSeconds: 8 },
  },
  {
    name: 'rain chase',
    file: 'drive-america-rain.png',
    options: { seed: 1776, weather: 'rain', cameraMode: 'chase', simulationSeconds: 6 },
  },
  {
    name: 'night hood camera',
    file: 'drive-america-night.png',
    options: { seed: 1776, weather: 'night', cameraMode: 'hood', simulationSeconds: 6 },
  },
];

export function renderScene(scene, { width = 960, height = 540 } = {}) {
  const state = createPreviewState(scene.options);
  const framebuffer = renderSoftwareScene(state, { width, height });
  return { png: encodePNG(framebuffer), state, width, height };
}

function hash(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function main() {
  const check = process.argv.includes('--check');
  fs.mkdirSync(outputDir, { recursive: true });
  const results = [];

  for (const scene of SCENES) {
    const { png, state, width, height } = renderScene(scene);
    const destination = path.join(outputDir, scene.file);
    const digest = hash(png);
    if (check) {
      if (!fs.existsSync(destination)) throw new Error(`Missing ${path.relative(rootDir, destination)}; run npm run screenshots`);
      const existing = fs.readFileSync(destination);
      if (!existing.equals(png)) throw new Error(`${path.relative(rootDir, destination)} is stale; run npm run screenshots`);
      results.push({ file: scene.file, digest, width, height, check: true });
      console.log(`OK ${scene.file} ${width}x${height} sha256:${digest}`);
    } else {
      fs.writeFileSync(destination, png);
      results.push({ file: scene.file, digest, width, height, check: false });
      console.log(`Wrote ${path.relative(rootDir, destination)} ${width}x${height} sha256:${digest}`);
    }
    const player = state.player;
    console.log(`  state: z=${player.z.toFixed(2)} speed=${(Math.abs(player.vz) * 2.23694).toFixed(1)}mph gear=${player.gear} steps=${state.simulationSteps}`);
  }

  if (check) console.log(`Verified ${results.length} deterministic PNG previews.`);
  else console.log(`Generated ${results.length} deterministic software previews in ${path.relative(rootDir, outputDir)}/.`);
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (invokedPath === import.meta.url) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
