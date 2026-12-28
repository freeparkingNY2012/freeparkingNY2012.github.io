import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInterchangeTemplate,
  generateInterchangeNetwork,
  generateInterchanges,
  validateInterchange,
  INTERCHANGE_TYPES,
} from '../../../src/world/interchanges.js';
import { createRoadGraph } from '../../../src/world/roadGraph.js';

const junction = (id = 'junction', x = 0, z = 0, elevation = 2) => ({ id, x, z, elevation });

test('diamond interchange has finite elevation profiles and a grade-separated crossing', () => {
  const interchange = createInterchangeTemplate(junction());
  assert.equal(interchange.type, 'diamond');
  assert.equal(interchange.ramps.length, 4);
  assert.equal(interchange.bridges.length, 1);
  assert.equal(interchange.tunnels.length, 1);
  assert.equal(interchange.crossings.length, 1);
  assert.equal(interchange.crossings[0].atGrade, false);
  assert.ok(interchange.crossings[0].verticalSeparation >= interchange.minVerticalClearance);
  assert.deepEqual(interchange.atGradeCrossings, []);
  assert.equal(validateInterchange(interchange).valid, true);
  for (const segment of interchange.segments) {
    assert.ok(segment.elevation.samples.length >= 2);
    for (const sample of segment.elevation.samples) {
      for (const key of ['x', 'z', 'y', 'grade', 'distance']) assert.ok(Number.isFinite(sample[key]), `${segment.id} ${key}`);
    }
  }
  assert.ok(interchange.bridges[0].elevation.max > interchange.junction.elevation);
  assert.ok(interchange.tunnels[0].elevation.min < interchange.junction.elevation);
});

test('cloverleaf template splits ramps without introducing at-grade crossings', () => {
  const interchange = createInterchangeTemplate(junction(), { type: 'cloverleaf' });
  assert.equal(interchange.ramps.length, 8);
  assert.equal(interchange.crossings[0].atGrade, false);
  assert.equal(validateInterchange(interchange).valid, true);
  const ids = interchange.segments.map((segment) => segment.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('network generation is deterministic per seed and preserves supplied junctions', () => {
  const junctions = [junction('a', 0, 0, 1), junction('b', 720, 720, -2)];
  const options = { seed: 'deterministic-seed', junctions };
  const first = generateInterchangeNetwork(options);
  const second = generateInterchangeNetwork(options);
  assert.deepEqual(first, second);
  assert.equal(first.interchanges.length, 2);
  assert.deepEqual(first.junctions, junctions);
  assert.equal(first.bridges.length, 2);
  assert.equal(first.tunnels.length, 2);
  assert.equal(first.crossings.length, 2);
  assert.ok(first.interchanges.every((item) => validateInterchange(item).valid));
  assert.notDeepEqual(first, generateInterchangeNetwork({ ...options, seed: 'another-seed' }));
  assert.deepEqual(generateInterchanges(options), first.interchanges);
});

test('default and road-graph placement are deterministic and carry elevation', () => {
  const roadGraph = createRoadGraph('interchange-road-graph');
  const options = { seed: 'road-graph-seed', roadGraph, count: 3, spacing: 180, type: 'diamond' };
  const first = generateInterchangeNetwork(options);
  assert.deepEqual(first, generateInterchangeNetwork(options));
  assert.equal(first.interchanges.length, 3);
  first.interchanges.forEach((item, index) => {
    const sample = roadGraph.sample(item.junction.z);
    assert.ok(Math.abs(item.junction.x - sample.x) < 1e-9);
    assert.ok(Math.abs(item.junction.elevation - sample.y) < 1e-9);
    assert.ok(Math.abs(item.junction.z - (index - 1) * 180) < 1e-9);
  });
  assert.ok(INTERCHANGE_TYPES.includes(first.interchanges[0].type));
  const positional = generateInterchanges('road-graph-seed', roadGraph, { count: 2, type: 'diamond' });
  assert.equal(positional.length, 2);
  assert.ok(positional.every((item) => validateInterchange(item).valid));
});

test('invalid elevations and insufficient clearance are rejected', () => {
  assert.throws(() => createInterchangeTemplate(junction('bad', 0, 0, NaN)), /finite/);
  assert.throws(() => createInterchangeTemplate(junction(), { bridgeRise: 1, tunnelDepth: 1 }), /clearance/);
  const interchange = createInterchangeTemplate(junction());
  interchange.segments[0].elevation.samples[2].y = NaN;
  const result = validateInterchange(interchange);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => /finite/.test(error)));
  assert.doesNotThrow(() => validateInterchange({ nodes: [], segments: [], crossings: [null] }));
  assert.equal(validateInterchange({ nodes: [], segments: [], crossings: [null] }).valid, false);
});
