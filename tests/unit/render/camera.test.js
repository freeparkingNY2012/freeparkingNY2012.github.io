"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadCamera() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "camera.js"]) {
    const dir = f === "math.js" ? "core" : "render";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA.renderCamera;
}

test("camera: chase camera positions behind the vehicle", () => {
  const mod = loadCamera();
  const cam = mod.create();
  // Vehicle at origin heading +x (yaw = -PI/2 gives forward +x? check convention).
  // forward = (-sin(yaw), 0, -cos(yaw)); yaw = -PI/2 -> forward = (1, 0, 0).
  cam.updateChase({ position: [0, 0, 0], heading: -Math.PI / 2 }, 1);
  // Camera must be behind: negative x relative to forward +x.
  assert.ok(cam.position[0] < 0, "camera not behind: " + cam.position[0]);
  assert.ok(cam.position[1] > 0.5, "camera height not positive");
});

test("camera: look target is ahead of the vehicle along the heading", () => {
  const mod = loadCamera();
  const cam = mod.create();
  cam.updateChase({ position: [10, 0, 20], heading: -Math.PI / 2 }, 1);
  // Forward is +x; target must be further +x than the vehicle.
  assert.ok(cam.target[0] > 10, "look-ahead missing: " + cam.target[0]);
  assert.ok(Math.abs(cam.target[2] - 20) < 1e-9);
});

test("camera: smoothing converges without overshoot flipping", () => {
  const mod = loadCamera();
  const cam = mod.create();
  // Start far away; run many steps toward a fixed vehicle.
  cam.position = [50, 50, 50];
  for (let i = 0; i < 200; i++) {
    cam.updateChase({ position: [0, 0, 0], heading: 0 }, 1 / 60);
  }
  assert.ok(Math.abs(cam.position[0]) < 1.0, "position not converged: " + cam.position[0]);
  assert.ok(cam.position[1] >= 0.6, "height must not flip below ground");
  assert.ok(Number.isFinite(cam.position[1]));
});

test("camera: view and projection matrices are finite and consistent", () => {
  const mod = loadCamera();
  const cam = mod.create();
  cam.updateChase({ position: [0, 0, 0], heading: 0.3 }, 1);
  cam.setAspect(16 / 9);
  const v = cam.viewMatrix();
  const p = cam.projectionMatrix();
  const vp = cam.viewProjection();
  for (const m of [v, p, vp]) {
    for (const x of m) assert.ok(Number.isFinite(x), "non-finite matrix entry");
  }
  assert.strictEqual(v.length, 16);
  assert.strictEqual(p.length, 16);
  // Perspective matrix must have the standard WebGL structure.
  assert.strictEqual(p[11], -1);
});

test("camera: free camera sets position and target directly", () => {
  const mod = loadCamera();
  const cam = mod.create();
  cam.setFree([1, 2, 3], [4, 5, 6]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(cam.position)), [1, 2, 3]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(cam.target)), [4, 5, 6]);
});

test("camera: lens distortion parameters are exposed", () => {
  const mod = loadCamera();
  const cam = mod.create();
  cam.lens.barrel = 0.02;
  cam.lens.pincushion = -0.01;
  const d = cam.distortion();
  assert.strictEqual(d.barrel, 0.02);
  assert.strictEqual(d.pincushion, -0.01);
});
