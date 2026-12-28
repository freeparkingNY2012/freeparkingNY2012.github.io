"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadRoads() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "roads.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "roads.js" });
  return DA.renderRoads;
}

function makeSegment(from, to, cls, width, length, friction) {
  return {
    from, to,
    dir: [to.x - from.x, to.y - from.y],
    length, class: cls, width,
    elevation: 0,
    surface: { friction, material: "asphalt" },
  };
}

test("roads: instances are aligned with segment geometry", () => {
  const mod = loadRoads();
  const segs = [makeSegment({ x: 0, y: 0 }, { x: 0, y: 50 }, "interstate", 12, 50, 0.9)];
  const { instances } = mod.buildRoadInstances(segs);
  assert.strictEqual(instances.length, 1);
  const inst = instances[0];
  assert.ok(Math.abs(inst.position[0] - 0) < 1e-9);
  assert.ok(Math.abs(inst.position[2] - 25) < 1e-9, "midpoint along z");
  assert.strictEqual(inst.length, 50);
  assert.strictEqual(inst.width, 12);
});

test("roads: instance angle follows segment direction", () => {
  const mod = loadRoads();
  const segs = [makeSegment({ x: 0, y: 0 }, { x: 30, y: 40 }, "arterial", 10, 50, 0.8)];
  const { instances } = mod.buildRoadInstances(segs);
  const inst = instances[0];
  // Angle measured as atan2(dx, dz) for the XZ-plane orientation.
  const expected = Math.atan2(30, 40);
  assert.ok(Math.abs(inst.angle - expected) < 1e-9);
});

test("roads: surface tint reflects friction", () => {
  const mod = loadRoads();
  const segs = [
    makeSegment({ x: 0, y: 0 }, { x: 0, y: 10 }, "local", 6, 10, 0.4),
    makeSegment({ x: 5, y: 0 }, { x: 5, y: 10 }, "local", 6, 10, 1.0),
  ];
  const { instances } = mod.buildRoadInstances(segs);
  assert.ok(instances[0].tint < instances[1].tint, "low friction must tint darker");
  assert.ok(instances[0].tint >= 0 && instances[0].tint <= 1);
});

test("roads: instance buffer packs all instances with class codes", () => {
  const mod = loadRoads();
  const segs = [
    makeSegment({ x: 0, y: 0 }, { x: 0, y: 10 }, "highway", 12, 10, 0.9),
    makeSegment({ x: 1, y: 0 }, { x: 1, y: 10 }, "local", 6, 10, 0.8),
  ];
  const { instances } = mod.buildRoadInstances(segs);
  const buf = mod.buildInstanceBuffer(instances, mod.CLASS_CODES);
  assert.strictEqual(buf.length, 2 * 8);
  // Class codes land in the last slot of each row.
  assert.strictEqual(buf[7], mod.CLASS_CODES.highway);
  assert.strictEqual(buf[15], mod.CLASS_CODES.local);
});

test("roads: draw plan reports a single instanced draw", () => {
  const mod = loadRoads();
  const segs = [
    makeSegment({ x: 0, y: 0 }, { x: 0, y: 10 }, "highway", 12, 10, 0.9),
    makeSegment({ x: 1, y: 0 }, { x: 1, y: 10 }, "highway", 12, 10, 0.9),
    makeSegment({ x: 2, y: 0 }, { x: 2, y: 10 }, "highway", 12, 10, 0.9),
  ];
  const { instances } = mod.buildRoadInstances(segs);
  const plan = mod.draw({}, null, instances, mod.CLASS_CODES);
  assert.strictEqual(plan.drawMode, "instanced");
  assert.strictEqual(plan.instanceCount, 3);
  assert.strictEqual(plan.buffer.length, 3 * 8);
});

test("roads: empty input produces no draw plan", () => {
  const mod = loadRoads();
  const plan = mod.draw({}, null, [], mod.CLASS_CODES);
  assert.strictEqual(plan, 0);
});

test("roads: instances are deterministic for the same input", () => {
  const mod = loadRoads();
  const segs = [makeSegment({ x: 0, y: 0 }, { x: 3, y: 4 }, "collector", 8, 5, 0.7)];
  const a = mod.buildRoadInstances(segs);
  const b = mod.buildRoadInstances(segs);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.instances)), JSON.parse(JSON.stringify(b.instances)));
});
