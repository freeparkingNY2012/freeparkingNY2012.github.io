import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RNG, hashSeed, makeValueNoise, fbm } from '../src/js/rng.js';

test('hashSeed is stable and seed-sensitive', () => {
  assert.equal(hashSeed('route66'), hashSeed('route66'));
  assert.notEqual(hashSeed('route66'), hashSeed('route67'));
  assert.notEqual(hashSeed('a'), hashSeed('b'));
  assert.ok(hashSeed('x') > 0);
});

test('RNG stream is deterministic for the same seed', () => {
  const a = new RNG('alpha'), b = new RNG('alpha');
  const seqA = Array.from({ length: 200 }, () => a.next());
  const seqB = Array.from({ length: 200 }, () => b.next());
  assert.deepEqual(seqA, seqB);
});

test('RNG values stay in [0,1) and ranges are honored', () => {
  const r = new RNG(42);
  for (let i = 0; i < 500; i++) {
    const v = r.next();
    assert.ok(v >= 0 && v < 1);
  }
  const r2 = new RNG('x');
  for (let i = 0; i < 200; i++) {
    const v = r2.range(-5, 7);
    assert.ok(v >= -5 && v <= 7);
    const n = r2.int(2, 5);
    assert.ok(n >= 2 && n <= 5);
  }
});

test('different seeds diverge', () => {
  const a = new RNG('one'), b = new RNG('two');
  assert.notDeepEqual(
    Array.from({ length: 20 }, () => a.next()),
    Array.from({ length: 20 }, () => b.next()));
});

test('value noise is deterministic, bounded, and seed-sensitive', () => {
  const n1 = makeValueNoise('terrain');
  const n2 = makeValueNoise('terrain');
  const n3 = makeValueNoise('other');
  let differs = false;
  for (let x = -10; x < 10; x += 0.37) {
    for (let y = -10; y < 10; y += 0.41) {
      const v = n1(x, y);
      assert.ok(v >= -1 && v <= 1, `noise out of range ${v}`);
      assert.equal(v, n2(x, y));
      if (v !== n3(x, y)) differs = true;
    }
  }
  assert.ok(differs);
});

test('fbm stays bounded near [-1,1]', () => {
  const n = makeValueNoise('hills');
  for (let i = 0; i < 100; i++) {
    const v = fbm(n, i * 0.13, i * 0.07, 4);
    assert.ok(v >= -1.001 && v <= 1.001);
  }
});
