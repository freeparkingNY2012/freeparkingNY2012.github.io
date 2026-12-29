import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roadStripIndices, roadStripNormalY } from '../src/roadGeometry.js';

test('road ribbons on both axes face upward', () => {
  assert.ok(roadStripNormalY(true) > 0, 'vertical road must not be back-face culled from above');
  assert.ok(roadStripNormalY(false) > 0, 'horizontal road must remain visible from above');
  assert.deepEqual(roadStripIndices(true, 2), [0, 2, 1, 1, 2, 3]);
  assert.deepEqual(roadStripIndices(false, 2), [0, 1, 2, 1, 3, 2]);
});

test('road strip index generation handles segment counts and invalid input', () => {
  assert.equal(roadStripIndices(true, 5).length, 4 * 6);
  assert.deepEqual(roadStripIndices(true, 1), []);
  assert.deepEqual(roadStripIndices(true, 0), []);
  assert.deepEqual(roadStripIndices(true, 2.5), []);
});
