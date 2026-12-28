import test from 'node:test';
import assert from 'node:assert/strict';

import { ChunkManager } from '../../../src/world/chunks.js';

test('ChunkManager loads deterministic square around player and evicts distant chunks', () => {
  const cm = new ChunkManager({ chunkSizeM: 100, loadRadiusChunks: 1, unloadRadiusChunks: 2 });
  const s1 = cm.update(0, 0);
  assert.equal(s1.loadedCount, 9); // 3x3

  const s2 = cm.update(500, 0);
  assert.ok(s2.unloads >= 9, 'Distant chunks should be unloaded');
  assert.equal(s2.loadedCount, 9);
});

test('ChunkManager predicts ahead using velocity', () => {
  const cm = new ChunkManager({ chunkSizeM: 100, loadRadiusChunks: 1, unloadRadiusChunks: 3 });
  cm.update(0, 0, 0, 100); // Predicts z=150 -> cz=1
  assert.ok(cm.loaded.has('0,2'), 'Chunk ahead of velocity should be preloaded');
});
