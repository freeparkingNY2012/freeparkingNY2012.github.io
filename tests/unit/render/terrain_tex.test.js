"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadTerrainTex() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "terrain_tex.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "render";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA.renderTerrainTex;
}

test("terrain tex: all seven terrain classes have complete materials", () => {
  const mod = loadTerrainTex();
  const classes = ["water", "rock", "grass", "forest", "desert", "wetland", "urban"];
  for (const c of classes) {
    const m = mod.getMaterial(c);
    for (const key of ["baseColor", "specular", "shininess", "tiling", "detailScale", "roughness"]) {
      assert.ok(m[key] !== undefined, c + " missing " + key);
    }
    assert.strictEqual(m.baseColor.length, 3);
    assert.ok(m.specular >= 0 && m.specular <= 1);
    assert.ok(m.roughness >= 0 && m.roughness <= 1);
    assert.ok(m.tiling > 0);
  }
});

test("terrain tex: unknown class throws", () => {
  const mod = loadTerrainTex();
  assert.throws(() => mod.getMaterial("bogus"), /Unknown terrain class/);
});

test("terrain tex: blending interpolates between material sets", () => {
  const mod = loadTerrainTex();
  const half = mod.blendMaterials("grass", "forest", 0.5);
  const g = mod.getMaterial("grass");
  const f = mod.getMaterial("forest");
  // baseColor should be the average at t = 0.5.
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(half.baseColor[i] - (g.baseColor[i] + f.baseColor[i]) / 2) < 1e-9);
  }
  assert.ok(Math.abs(half.roughness - (g.roughness + f.roughness) / 2) < 1e-9);
});

test("terrain tex: blending at t=0 and t=1 returns endpoints", () => {
  const mod = loadTerrainTex();
  const a = mod.blendMaterials("grass", "rock", 0);
  const b = mod.blendMaterials("grass", "rock", 1);
  const ga = mod.getMaterial("grass");
  const rb = mod.getMaterial("rock");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.baseColor)), JSON.parse(JSON.stringify(ga.baseColor)));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(b.baseColor)), JSON.parse(JSON.stringify(rb.baseColor)));
});

test("terrain tex: detail mask is deterministic per position and class", () => {
  const mod = loadTerrainTex();
  const rngA = { stream: (seed, name) => ({ nextFloat: () => 0.42 }) };
  const rngB = { stream: (seed, name) => ({ nextFloat: () => 0.42 }) };
  const pos = [12.5, 0, -8.2];
  const a = mod.detailMask("grass", pos, rngA);
  const b = mod.detailMask("grass", pos, rngB);
  assert.strictEqual(a, b, "same inputs must give same detail");
  assert.ok(a >= 0 && a <= 1);
});

test("terrain tex: materialFor with neighbor blends and attaches detail", () => {
  const mod = loadTerrainTex();
  const rng = { stream: (seed, name) => ({ nextFloat: () => 0.5 }) };
  const m = mod.materialFor("grass", "forest", 0.5, [0, 0, 0], rng);
  assert.ok(Array.isArray(m.baseColor));
  assert.strictEqual(m.detail, 0.5 + 0.5 * 0.5);
  // No neighbor: returns pure class material.
  const pure = mod.materialFor("rock", null, 0, [0, 0, 0], rng);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(pure.baseColor)), JSON.parse(JSON.stringify(mod.getMaterial("rock").baseColor)));
});

test("terrain tex: shader hooks declare all material uniforms", () => {
  const mod = loadTerrainTex();
  const hooks = mod.MATERIAL_SHADER_HOOKS;
  for (const u of ["uBaseColor", "uSpecular", "uShininess", "uTiling", "uDetailScale", "uRoughness", "uDetailUV"]) {
    assert.ok(hooks.includes(u), "missing uniform " + u);
  }
});

test("terrain tex: no external texture references", () => {
  const mod = loadTerrainTex();
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "terrain_tex.js"), "utf8");
  assert.ok(!/texture2D\s*\(/.test(src), "must not reference external textures");
  assert.ok(!/createTexture|texImage2D/.test(src), "must not create textures here");
});
