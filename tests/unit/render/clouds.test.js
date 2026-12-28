"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadClouds() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "clouds.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "render";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA.renderClouds;
}

test("clouds: deterministic seeded distribution", () => {
  const mod = loadClouds();
  const a = mod.create(4242);
  const b = mod.create(4242);
  assert.strictEqual(a.params().seed, b.params().seed);
  assert.strictEqual(a.params().coverage, b.params().coverage);
});

test("clouds: different seeds produce different seeds", () => {
  const mod = loadClouds();
  assert.notStrictEqual(mod.create(1).params().seed, mod.create(2).params().seed);
});

test("clouds: coverage follows the weather state", () => {
  const mod = loadClouds();
  const clear = mod.coverageForWeather("clear", { nextFloat: () => 0.5 });
  const rain = mod.coverageForWeather("rain");
  const fog = mod.coverageForWeather("fog");
  const snow = mod.coverageForWeather("snow");
  assert.ok(clear < 0.5, "clear sky must be sparse: " + clear);
  assert.ok(rain >= 0.85, "rain must be overcast: " + rain);
  assert.ok(fog >= 0.9, "fog must be overcast: " + fog);
  assert.ok(snow >= 0.8, "snow must be heavy: " + snow);
});

test("clouds: update integrates time and weather", () => {
  const mod = loadClouds();
  const c = mod.create(7);
  c.update(60, "rain");
  assert.strictEqual(c.params().time, 60);
  assert.ok(c.params().coverage >= 0.85);
  c.update(60, "clear");
  assert.strictEqual(c.params().time, 120);
  assert.ok(c.params().coverage < 0.5);
});

test("clouds: wind direction and speed flow into shader params", () => {
  const mod = loadClouds();
  const weather = { state: "clear", wind: { speed: 8, direction: Math.PI / 4 } };
  const c = mod.create(3, weather);
  const p = c.params();
  assert.ok(Math.abs(p.wind[0] - 8 * Math.cos(Math.PI / 4)) < 1e-9);
  assert.ok(Math.abs(p.wind[1] - 8 * Math.sin(Math.PI / 4)) < 1e-9);
});

test("clouds: shader sources are balanced and complete", () => {
  const mod = loadClouds();
  const p = mod.create(1).params();
  for (const [name, src] of [["vertex", p.vertexShader], ["fragment", p.fragmentShader]]) {
    assert.strictEqual((src.match(/\{/g) || []).length, (src.match(/\}/g) || []).length, name + " unbalanced");
    assert.ok(src.includes("void main"), name + " missing main");
    assert.ok(src.includes("gl_FragColor") || src.includes("gl_Position"), name + " incomplete");
  }
});
