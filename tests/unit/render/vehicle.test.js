"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadVehicle() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "vehicle.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "vehicle.js" });
  return DA.renderVehicle;
}

test("vehicle: body mesh is a closed box with consistent winding", () => {
  const mod = loadVehicle();
  const body = mod.buildBody();
  assert.strictEqual(body.indices.length, 36); // 6 faces * 2 triangles
  assert.strictEqual(body.positions.length, 24 * 3); // 6 faces * 4 verts
  assert.strictEqual(body.normals.length, 24 * 3);
  // Normals must be unit length.
  for (let i = 0; i < body.normals.length / 3; i++) {
    const m = Math.hypot(body.normals[i * 3], body.normals[i * 3 + 1], body.normals[i * 3 + 2]);
    assert.ok(Math.abs(m - 1) < 1e-6);
  }
});

test("vehicle: body dimensions match the parametric spec", () => {
  const mod = loadVehicle();
  const body = mod.buildBody();
  const xs = [], ys = [], zs = [];
  for (let i = 0; i < body.positions.length / 3; i++) {
    xs.push(body.positions[i * 3]);
    ys.push(body.positions[i * 3 + 1]);
    zs.push(body.positions[i * 3 + 2]);
  }
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - mod.BODY.length) < 1e-6);
  assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - mod.BODY.height) < 1e-6);
  assert.ok(Math.abs(Math.max(...zs) - Math.min(...zs) - mod.BODY.width) < 1e-6);
});

test("vehicle: cabin mesh sits on top of the body", () => {
  const mod = loadVehicle();
  const cabin = mod.buildCabin();
  let minY = Infinity;
  for (let i = 0; i < cabin.positions.length / 3; i++) {
    minY = Math.min(minY, cabin.positions[i * 3 + 1]);
  }
  // Cabin bottom must be at or above the body top (height/2).
  assert.ok(minY >= mod.BODY.height / 2 - 1e-6, "cabin must be above body top: " + minY);
});

test("vehicle: four wheels at correct positions", () => {
  const mod = loadVehicle();
  const wheels = mod.wheelPositions();
  assert.strictEqual(wheels.length, 4);
  const names = new Set(wheels.map((w) => w.name));
  assert.deepStrictEqual([...names].sort(), ["front_left", "front_right", "rear_left", "rear_right"]);
  for (const w of wheels) {
    // Wheels on the ground: y at -radius.
    assert.ok(Math.abs(w.y + mod.BODY.wheelRadius) < 1e-6);
    // Wheelbase symmetric about the origin.
    assert.ok(Math.abs(Math.abs(w.x) - mod.BODY.wheelBase / 2) < 1e-6);
    assert.ok(Math.abs(Math.abs(w.z) - mod.BODY.trackWidth / 2) < 1e-6);
  }
});

test("vehicle: wheel angle advances with speed", () => {
  const mod = loadVehicle();
  const a0 = mod.wheelAngle(10, 1); // 10 m/s
  const a1 = mod.wheelAngle(20, 1);
  assert.ok(a1 > a0, "faster speed must rotate more");
  assert.ok(Math.abs(a0 - (10 / mod.BODY.wheelRadius)) < 1e-9);
  // Stationary vehicle: no rotation.
  assert.strictEqual(mod.wheelAngle(0, 1), 0);
});

test("vehicle: render state transforms with heading and speed", () => {
  const mod = loadVehicle();
  const st = mod.buildRenderState({ position: [5, 0, 9], heading: 1.0, speed: 12 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st.transform.position)), [5, 0, 9]);
  assert.ok(Math.abs(st.transform.rotationY - (1.0 + Math.PI / 2)) < 1e-9);
  for (const w of st.wheels) {
    assert.ok(Math.abs(w.angle - (12 / mod.BODY.wheelRadius)) < 1e-9);
  }
  assert.ok(st.glass.opacity > 0 && st.glass.opacity < 1);
  assert.ok(st.glass.reflectivity > 0);
});

test("vehicle: render state is deterministic", () => {
  const mod = loadVehicle();
  const state = { position: [1, 2, 3], heading: 0.7, speed: 8 };
  const a = mod.buildRenderState(state);
  const b = mod.buildRenderState(state);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.wheels)), JSON.parse(JSON.stringify(b.wheels)));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(Array.from(a.body.indices))),
                         JSON.parse(JSON.stringify(Array.from(b.body.indices))));
});
