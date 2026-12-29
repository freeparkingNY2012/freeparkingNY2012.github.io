"use strict";
// Regression cover for the geometry3d matrix helpers. rotX once mixed the
// translation column instead of the basis, which scaled vehicle wheels to
// hundreds of metres; nothing else caught it because the result still "looked"
// like a matrix.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const harness = require("../../support/harness.js");

function load() {
  const DA = {};
  for (const f of ["core/math.js", "render/geometry3d.js"]) {
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", f), "utf8");
    new Function("DA", "window", "performance", code)(DA, {}, { now: () => 0 });
  }
  return DA;
}

const COLS = (m) => [0, 4, 8].map((c) => Math.hypot(m[c], m[c + 1], m[c + 2]));
const TRANS = (m) => [m[12], m[13], m[14]];
const near = (a, b, eps) => assert.ok(Math.abs(a - b) < (eps || 1e-9), a + " vs " + b);

test("geometry3d: rotX rotates the basis, never the translation column", () => {
  const DA = load(), geo = DA.renderGeo3D, M = DA.math.M4;
  const m = M.translate(M.identity(), [1, 2, 3]);
  const r = geo.rotX(m, 0.7);
  for (const n of COLS(r)) near(n, 1, 1e-9);
  for (let i = 0; i < 3; i++) near(r[12 + i], m[12 + i], 1e-9);
  // +90 deg about X must send the local Y axis onto the local Z axis.
  const q = geo.rotX(M.identity(), Math.PI / 2);
  near(q[4], 0); near(q[5], 0); near(q[6], 1);
});

test("geometry3d: rotX matches m * Rx for an arbitrary matrix", () => {
  const DA = load(), geo = DA.renderGeo3D, M = DA.math.M4;
  const m = M.translate(M.rotateY(M.identity(), 0.4), [-7.82, 46.03, 2.16]);
  const rad = 1.2, c = Math.cos(rad), s = Math.sin(rad);
  // column-major Rx(+rad): post-multiplying it rotates the local basis about X
  const Rx = [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  const want = M.multiply(m, Rx), got = geo.rotX(m, rad);
  for (let i = 0; i < 16; i++) near(got[i], want[i], 1e-9);
});

test("geometry3d: rotZ and compose stay orthonormal and anchored", () => {
  const DA = load(), geo = DA.renderGeo3D, M = DA.math.M4;
  const m = M.translate(M.identity(), [4, -5, 6]);
  const z = geo.rotZ(m, 2.3);
  for (const n of COLS(z)) near(n, 1, 1e-9);
  for (let i = 0; i < 3; i++) near(z[12 + i], m[12 + i], 1e-9);
  const cmp = geo.compose({ x: 2, y: 3, z: 4, yaw: 0.9, pitch: 0.5, roll: -0.3, scale: [1, 1, 1] });
  for (const n of COLS(cmp)) near(n, 1, 1e-6);
  for (let i = 0; i < 3; i++) near(cmp[12 + i], [2, 3, 4][i], 1e-6);
});
