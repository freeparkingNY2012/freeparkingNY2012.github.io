import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChunkManager } from '../../../src/world/chunks.js';
import { createRng } from '../../../src/core/rng.js';

function makeManager(seed = 'regeneration-seed') {
  const unloaded = [];
  const manager = createChunkManager({
    seed,
    ahead: 2,
    behind: 1,
    onLoad(index, start, end, context) {
      const rng = createRng(`${context.seed}:chunk:${index}`);
      return {
        seed: context.seed,
        index,
        start,
        end,
        values: Array.from({ length: 12 }, () => rng.next()),
      };
    },
    onUnload(index, handle) { unloaded.push({ index, handle }); },
  });
  return { manager, unloaded };
}

function snapshot(manager) {
  return JSON.stringify([...manager.active.entries()].sort((a, b) => a[0] - b[0]));
}

test('regenerate drops and rebuilds a chunk with byte-identical data', () => {
  const { manager, unloaded } = makeManager();
  manager.update(0, -1);
  const before = snapshot(manager);
  const index = [...manager.active.keys()][2];
  const original = manager.active.get(index);
  const regenerated = manager.regenerate(index);
  assert.deepEqual(regenerated, original);
  assert.equal(snapshot(manager), before);
  assert.equal(unloaded.length, 1);
  assert.equal(unloaded[0].index, index);
  assert.deepEqual(unloaded[0].handle, original);
});

test('regenerateAll preserves every active serialized chunk', () => {
  const { manager } = makeManager('regenerate-all');
  manager.update(240, -1);
  const before = snapshot(manager);
  assert.ok(manager.active.size > 1);
  manager.regenerateAll();
  assert.equal(snapshot(manager), before);
});

test('cache clear followed by update reproduces the original snapshot', () => {
  const { manager } = makeManager('clear-and-reload');
  manager.update(0, -1);
  const before = snapshot(manager);
  manager.clearCache();
  assert.equal(manager.active.size, 0);
  manager.update(0, -1);
  assert.equal(snapshot(manager), before);
});

test('regenerate works after cache clear and seeds remain isolated', () => {
  const first = makeManager('seed-a');
  const same = makeManager('seed-a');
  const different = makeManager('seed-b');
  first.manager.update(0, -1);
  same.manager.update(0, -1);
  different.manager.update(0, -1);
  assert.equal(snapshot(first.manager), snapshot(same.manager));
  assert.notEqual(snapshot(first.manager), snapshot(different.manager));
  const expected = first.manager.active.get(1);
  first.manager.clearCache();
  assert.deepEqual(first.manager.regenerate(1), expected);
  assert.equal(first.manager.active.size, 1);
  assert.throws(() => first.manager.regenerate(1.5), /integer/);
});
