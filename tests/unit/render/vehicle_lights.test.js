"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadLights() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "vehicle_lights.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "vehicle_lights.js" });
  return DA.renderVehicleLights;
}

test("lights: lamp set covers headlights, taillights, brakes, and signals", () => {
  const mod = loadLights();
  const names = Object.keys(mod.LAMPS);
  assert.ok(names.some((n) => n.startsWith("headlight")));
  assert.ok(names.some((n) => n.startsWith("taillight")));
  assert.ok(names.some((n) => n.startsWith("brake")));
  assert.ok(names.some((n) => n.startsWith("turn")));
  assert.strictEqual(names.length, 8);
});

test("lights: headlights activate only at night", () => {
  const mod = loadLights();
  const day = mod.buildLights({ dayFactor: 1 });
  const headDay = day.lights.filter((l) => l.name.startsWith("headlight"));
  assert.ok(headDay.every((l) => !l.active), "headlights must be off in daylight");
  assert.strictEqual(day.cones.length, 0);

  const night = mod.buildLights({ dayFactor: 0.2 });
  const headNight = night.lights.filter((l) => l.name.startsWith("headlight"));
  assert.ok(headNight.every((l) => l.active && l.intensity === 1.0));
  assert.strictEqual(night.cones.length, 2, "two headlight cones at night");
});

test("lights: taillights are always lit", () => {
  const mod = loadLights();
  const lights = mod.buildLights({ dayFactor: 1 });
  const tails = lights.lights.filter((l) => l.name.startsWith("taillight"));
  assert.ok(tails.every((l) => l.active));
  assert.ok(tails.every((l) => l.color[0] > 0.7 && l.color[1] < 0.2));
});

test("lights: brake lights respond to braking", () => {
  const mod = loadLights();
  const coasting = mod.buildLights({ dayFactor: 1, brake: false });
  const braking = mod.buildLights({ dayFactor: 1, brake: true });
  const brakeOff = coasting.lights.filter((l) => l.name.startsWith("brake"));
  const brakeOn = braking.lights.filter((l) => l.name.startsWith("brake"));
  assert.ok(brakeOff.every((l) => !l.active));
  assert.ok(brakeOn.every((l) => l.active && l.intensity === 1.0));
});

test("lights: turn signals follow the turn direction", () => {
  const mod = loadLights();
  const left = mod.buildLights({ turn: "left" });
  const right = mod.buildLights({ turn: "right" });
  const off = mod.buildLights({ turn: "none" });

  const leftSignals = left.lights.filter((l) => l.name.startsWith("turn"));
  const leftActive = leftSignals.filter((l) => l.active);
  assert.strictEqual(leftActive.length, 1);
  assert.ok(leftActive[0].name.endsWith("left"));

  const rightSignals = right.lights.filter((l) => l.name.startsWith("turn"));
  assert.ok(rightSignals.filter((l) => l.active)[0].name.endsWith("right"));

  assert.ok(off.lights.filter((l) => l.name.startsWith("turn")).every((l) => !l.active));
});

test("lights: cone parameters are valid when active", () => {
  const mod = loadLights();
  const { cones } = mod.buildLights({ dayFactor: 0 });
  for (const cone of cones) {
    assert.strictEqual(cone.type, undefined);
    assert.ok(cone.angle > 0 && cone.angle < Math.PI / 2);
    assert.ok(cone.range > 0);
    assert.ok(cone.intensity > 0);
    assert.strictEqual(cone.direction.length, 3);
  }
});

test("lights: build is deterministic", () => {
  const mod = loadLights();
  const state = { dayFactor: 0.3, brake: true, turn: "left" };
  const a = mod.buildLights(state);
  const b = mod.buildLights(state);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
});
