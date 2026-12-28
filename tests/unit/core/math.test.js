"use strict";
const test = require("node:test");
const assert = require("node:assert");

// Load the module exactly as the bundle does: attach to a shared DA namespace.
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function eq(actual, expected) {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)));
}

function loadCore() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "events.js", "clock.js"]) {
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "core", f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

test("math: vector operations produce correct results", () => {
  const { math } = loadCore();
  const { V3 } = math;
  eq(V3.add([1, 2, 3], [4, 5, 6]), [5, 7, 9]);
  eq(V3.sub([5, 7, 9], [4, 5, 6]), [1, 2, 3]);
  eq(V3.scale([1, 2, 3], 2), [2, 4, 6]);
  assert.strictEqual(V3.dot([1, 0, 0], [0, 1, 0]), 0);
  eq(V3.cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
  assert.ok(math.util.approxEqual(V3.length([3, 4, 0]), 5));
  eq(V3.normalize([0, 0, 5]), [0, 0, 1]);
  eq(V3.normalize([0, 0, 0]), [0, 0, 0]);
  assert.ok(math.util.approxEqual(V3.distance([0, 0, 0], [1, 2, 2]), 3));
});

test("math: matrix multiply and perspective are correct", () => {
  const { math } = loadCore();
  const { M4, V3 } = math;
  const id = M4.identity();
  const m = M4.translate(id, [1, 2, 3]);
  eq(M4.transformPoint(m, [0, 0, 0]), [1, 2, 3]);
  const p = M4.perspective(math.util.degToRad(60), 16 / 9, 0.1, 100);
  assert.ok(Number.isFinite(p[0]) && p[10] < 0 && p[11] === -1);
  const cam = M4.lookAt([0, 5, 10], [0, 0, 0], [0, 1, 0]);
  const eye = M4.transformPoint(cam, [0, 5, 10]);
  assert.ok(math.util.approxEqual(V3.length(eye), 0, 1e-6));
});

test("math: quaternions normalize and compose", () => {
  const { math } = loadCore();
  const { Q } = math;
  const q = Q.fromAxisAngle([0, 1, 0], Math.PI / 2);
  const nq = Q.normalize(q);
  const len = Math.sqrt(nq[0] ** 2 + nq[1] ** 2 + nq[2] ** 2 + nq[3] ** 2);
  assert.ok(math.util.approxEqual(len, 1));
  const id = Q.identity();
  const composed = Q.multiply(id, nq);
  eq(composed, nq);
});

test("math: util helpers", () => {
  const { math } = loadCore();
  assert.strictEqual(math.util.clamp(5, 0, 3), 3);
  assert.strictEqual(math.util.clamp(-5, 0, 3), 0);
  assert.ok(math.util.approxEqual(math.util.lerp(0, 10, 0.25), 2.5));
  assert.strictEqual(math.util.smoothstep(0, 1, -1), 0);
  assert.strictEqual(math.util.smoothstep(0, 1, 2), 1);
  assert.ok(math.util.approxEqual(math.util.easeInOut(0.5), 0.5));
});
