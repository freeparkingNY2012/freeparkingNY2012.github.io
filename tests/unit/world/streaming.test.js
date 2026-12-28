import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStreamingPolicy } from '../../../src/world/streaming.js';

function keys(policy) {
  return [...policy.active.keys()].sort();
}

test('radius neighborhood is present and deterministic', () => {
  const policy = createStreamingPolicy({ radius: 1, ahead: 0, behind: 0, chunkSize: 100 });
  const result = policy.update({ x: 0, z: 0 });
  assert.equal(policy.active.size, 9);
  assert.equal(result.loaded.length, 9);
  assert.deepEqual(keys(policy), [
    '-1,-1', '-1,0', '-1,1', '0,-1', '0,0', '0,1', '1,-1', '1,0', '1,1',
  ]);
  const other = createStreamingPolicy({ radius: 1, ahead: 0, behind: 0, chunkSize: 100 });
  other.update({ x: 0, z: 0 });
  assert.deepEqual(policy.snapshot(), other.snapshot());
});

test('predictive loading follows the expected travel direction', () => {
  const policy = createStreamingPolicy({ radius: 1, ahead: 2, behind: 0, chunkSize: 100 });
  const result = policy.update({ x: 0, z: 0, heading: 0 });
  assert.ok(policy.active.has('0,2'));
  assert.ok(policy.active.has('0,3'));
  assert.ok(!policy.active.has('0,-2'));
  assert.ok(result.loaded.some((record) => record.predictive && record.cz === 3));
  const east = createStreamingPolicy({ radius: 1, ahead: 1, behind: 0, chunkSize: 100 });
  east.update({ x: 0, z: 0, heading: Math.PI / 2 });
  assert.ok(east.active.has('2,0'));
  assert.ok(!east.active.has('-2,0'));
});

test('distant chunks are released when the player moves', () => {
  const policy = createStreamingPolicy({ radius: 1, ahead: 0, behind: 0, chunkSize: 100 });
  policy.update({ x: 0, z: 0 });
  const result = policy.update({ x: 1000, z: 1000 });
  assert.ok(result.unloaded.length > 0);
  for (const record of policy.active.values()) {
    assert.ok(Math.abs(record.cx - 10) <= 1);
    assert.ok(Math.abs(record.cz - 10) <= 1);
  }
  assert.ok(!policy.active.has('0,0'));
});

test('unchanged updates do not reload and clear releases every handle', () => {
  let loads = 0, unloads = 0;
  const policy = createStreamingPolicy({
    radius: 1, ahead: 0, behind: 0, chunkSize: 100,
    onLoad(record) { loads += 1; return { record }; },
    onUnload() { unloads += 1; },
  });
  policy.update({ x: 0, z: 0 });
  const count = loads;
  policy.update({ x: 0, z: 0 });
  assert.equal(loads, count);
  const released = policy.clear();
  assert.equal(released.length, count);
  assert.equal(unloads, count);
  assert.equal(policy.active.size, 0);
});

test('velocity direction, snapshots, and invalid configuration are handled', () => {
  const policy = createStreamingPolicy({ radius: 0, ahead: 1, behind: 0, chunkSize: 100 });
  policy.update({ x: 0, z: 0, velocity: { x: 1, z: 0 } });
  assert.ok(policy.active.has('1,0'));
  assert.deepEqual(policy.snapshot(), policy.snapshot());
  assert.throws(() => createStreamingPolicy({ radius: -1 }), /non-negative/);
  assert.throws(() => createStreamingPolicy({ chunkSize: 0 }), /positive/);
  assert.throws(() => policy.update({ x: NaN, z: 0 }), /finite/);
});
