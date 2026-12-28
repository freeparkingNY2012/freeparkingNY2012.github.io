#!/usr/bin/env node
// Tests for src/core/rng.js (task 1.3.1.1). Requirements: WRL-3.2-001, WRL-3.2-018.
const assert = require('assert');
const path = require('path');
const { Rng, hashString } = require(path.join(__dirname, '..', 'src', 'core', 'rng.js'));

// 1. Golden sequence: same seed => identical values across runs and engines.
// Values were recorded from this implementation; a change here is a
// determinism break and must be deliberate (update DECISIONS.md if so).
const GOLDEN_SEED = 'drive-america';
const GOLDEN = [
  0.13405740726739168,
  0.08515911106951535,
  0.5264991603326052,
  0.11223928118124604,
  0.05243696831166744,
];
const golden = new Rng(GOLDEN_SEED);
for (let i = 0; i < GOLDEN.length; i++) assert.strictEqual(golden.next(), GOLDEN[i], 'golden value ' + i + ' changed');
console.log('ok  golden sequence matches pinned values');

// 2. Known-answer test for the hash (FNV-1a 32-bit of "a" = 0xe40c292c).
assert.strictEqual(hashString('a'), 0xe40c292c);
console.log('ok  FNV-1a known answer');

// 3. Different seeds produce different first values for many seeds.
const firsts = new Set();
for (let i = 0; i < 1000; i++) firsts.add(new Rng('seed-' + i).next());
assert.ok(firsts.size >= 995, 'too many collisions across 1000 seeds: ' + firsts.size);
console.log('ok  1000 seeds give distinct first values (' + firsts.size + ' unique)');

// 4. next() stays in [0,1) over many draws.
const r4 = new Rng(12345);
for (let i = 0; i < 100000; i++) {
  const v = r4.next();
  assert.ok(v >= 0 && v < 1, 'out of range: ' + v);
}
console.log('ok  next() in [0,1) over 100000 draws');

// 5. nextInt inclusive bounds, both endpoints reachable, rejects bad input.
const r5 = new Rng('bounds');
const seen = new Set();
for (let i = 0; i < 2000; i++) {
  const v = r5.nextInt(3, 6);
  assert.ok(Number.isInteger(v) && v >= 3 && v <= 6, 'nextInt out of bounds: ' + v);
  seen.add(v);
}
assert.deepStrictEqual([...seen].sort(), [3, 4, 5, 6]);
assert.throws(() => r5.nextInt(5, 2), RangeError);
assert.throws(() => r5.nextInt(1.5, 2), TypeError);
console.log('ok  nextInt inclusive bounds and input validation');

// 6. Forked generators are deterministic, label-separated, and independent of
// how many values the parent has already drawn.
const f1 = new Rng('world').fork('roads');
const f2 = new Rng('world').fork('roads');
for (let i = 0; i < 10; i++) assert.strictEqual(f1.next(), f2.next());
assert.notStrictEqual(new Rng('world').fork('roads').next(), new Rng('world').fork('terrain').next());
const parentUsed = new Rng('world');
for (let i = 0; i < 50; i++) parentUsed.next();
const fa = new Rng('world').fork('traffic'), fb = parentUsed.fork('traffic');
for (let i = 0; i < 10; i++) assert.strictEqual(fa.next(), fb.next());
console.log('ok  fork() deterministic, label-separated, and independent of parent draws');

// 7. Numeric seeds accepted; invalid seeds rejected.
assert.strictEqual(new Rng(42).next(), new Rng(42).next());
assert.throws(() => new Rng(NaN), TypeError);
assert.throws(() => new Rng({}), TypeError);
console.log('ok  numeric seeds and invalid seed rejection');

console.log('PASS rng tests.');
