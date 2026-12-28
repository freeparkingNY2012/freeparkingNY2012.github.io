// Repeatable Node measurement for the #11 pure interchange prototype.
// This measures geometry generation only; it is not a browser FPS benchmark.
import { performance } from 'node:perf_hooks';
import {
  buildInterchangeGeometry,
  createInterchangePrototype,
  interchangeGeometryStats,
} from '../src/interchange.js';

const iterations = Number(process.argv[2] || 120);
if (!Number.isInteger(iterations) || iterations < 1) throw new Error('usage: node tools/interchange-benchmark.mjs [positive-iterations]');
const prototype = createInterchangePrototype();

function generate() {
  const geometry = buildInterchangeGeometry(prototype);
  if (geometry.positions.length === 0 || geometry.indices.length === 0) throw new Error('empty prototype geometry');
  return geometry;
}

for (let i = 0; i < 10; i += 1) generate(); // warm up allocations/JIT
// Keep the generated geometry alive until after the timed call.
const samples = [];
for (let i = 0; i < iterations; i += 1) {
  const start = performance.now();
  const geometry = generate();
  samples.push(performance.now() - start);
  if (geometry.positions.length !== prototype.ramps.length * (prototype.segments + 1) * 2 * 3) {
    throw new Error('unexpected geometry size');
  }
}
samples.sort((a, b) => a - b);
const sum = samples.reduce((total, value) => total + value, 0);
const percentile = (fraction) => samples[Math.min(samples.length - 1, Math.floor((samples.length - 1) * fraction))];
console.log(JSON.stringify({
  task: '2.2.2.1 / Issue #11',
  measurement: 'pure interchange geometry generation; not rendered chunk FPS',
  node: process.version,
  crossing: prototype.crossing,
  iterations,
  geometry: interchangeGeometryStats(prototype),
  buildMs: {
    min: samples[0],
    median: percentile(0.5),
    mean: sum / samples.length,
    p95: percentile(0.95),
    max: samples.at(-1),
  },
}, null, 2));
