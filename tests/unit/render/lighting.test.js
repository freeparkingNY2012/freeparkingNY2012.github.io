"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadLighting() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "lighting.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "lighting.js" });
  return DA.renderLighting;
}

test("lighting: directional light normalizes the sun direction", () => {
  const mod = loadLighting();
  const light = mod.directionalLight([3, 4, 0], 1.2);
  const m = Math.hypot(light.direction[0], light.direction[1], light.direction[2]);
  assert.ok(Math.abs(m - 1) < 1e-9, "light direction must be unit: " + m);
  assert.strictEqual(light.intensity, 1.2);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(light.color)), JSON.parse(JSON.stringify(mod.SUN_COLOR)));
});

test("lighting: zero sun direction falls back safely", () => {
  const mod = loadLighting();
  const light = mod.directionalLight([0, 0, 0]);
  assert.strictEqual(light.direction[0], 0);
  assert.ok(Number.isFinite(light.direction[0]));
});

test("lighting: cascade configurations scale with quality tier", () => {
  const mod = loadLighting();
  const low = mod.cascadeForQuality("low");
  const ultra = mod.cascadeForQuality("ultra");
  assert.strictEqual(low.count, 1);
  assert.strictEqual(ultra.count, 4);
  // Far cascade distance must grow with quality.
  assert.ok(ultra.distances[ultra.distances.length - 1] > low.distances[0]);
});

test("lighting: unknown quality tier throws", () => {
  const mod = loadLighting();
  assert.throws(() => mod.cascadeForQuality("bogus"), /Unknown quality tier/);
});

test("lighting: shadow cascade frustum covers the distance", () => {
  const mod = loadLighting();
  const c = mod.shadowCascade(200, 1);
  assert.strictEqual(c.distance, 200);
  assert.strictEqual(c.maxX - c.minX, 400);
  assert.ok(c.far >= 400);
  assert.ok(c.textureSize >= 256 && c.textureSize <= 4096);
});

test("lighting: shadow cascade texture size respects texel budget", () => {
  const mod = loadLighting();
  // A large distance with a big texel size must stay bounded.
  const c = mod.shadowCascade(2000, 100);
  assert.ok(c.textureSize <= 4096);
  assert.ok(c.textureSize >= 256);
});

test("lighting: shadow bias values are in safe ranges", () => {
  const mod = loadLighting();
  const b = mod.shadowBias();
  assert.ok(b.depth < 0, "depth bias must push surfaces away from light");
  assert.ok(b.slope > 0);
  assert.ok(b.slopeScale > 0);
});

test("lighting: shadow sampling returns lit/shadowed correctly", () => {
  const mod = loadLighting();
  const depths = new Float32Array([0.5, 0.5, 0.5, 0.5]); // flat map
  // Sample near a stored depth of 0.5: a fragment closer than the stored
  // occluder is lit; one farther away is shadowed.
  assert.strictEqual(mod.sampleShadow(depths, 2, 2, 0, 0, 0.4), 1, "closer than occluder = lit");
  assert.strictEqual(mod.sampleShadow(depths, 2, 2, 0, 0, 0.6), 0, "farther than occluder = shadowed");
  // Out-of-range coordinates clamp to the map (stored depth 0.5).
  assert.strictEqual(mod.sampleShadow(depths, 2, 2, -5, -5, 0.4), 1, "clamped sample closer = lit");
  // Past the array end returns shadowed.
  assert.strictEqual(mod.sampleShadow(depths, 2, 2, 1e9, 1e9, 0.6), 0);
});

test("lighting: shader hooks declare all light uniforms", () => {
  const mod = loadLighting();
  const hooks = mod.LIGHT_SHADER_HOOKS;
  for (const u of ["uLightDir", "uLightColor", "uLightIntensity", "uAmbientColor", "uShadowMap", "uLightViewProjection", "uShadowTexel", "uShadowBias"]) {
    assert.ok(hooks.includes(u), "missing uniform " + u);
  }
});

test("lighting: all quality tiers have valid cascade arrays", () => {
  const mod = loadLighting();
  for (const tier of ["low", "medium", "high", "ultra"]) {
    const c = mod.CASCADES[tier];
    assert.strictEqual(c.distances.length, c.count);
    for (const d of c.distances) assert.ok(d > 0);
    // Distances must be strictly increasing.
    for (let i = 1; i < c.distances.length; i++) {
      assert.ok(c.distances[i] > c.distances[i - 1]);
    }
  }
});
