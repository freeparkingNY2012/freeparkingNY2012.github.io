"use strict";
// Two related night-lighting defects that only a rendered frame exposed, pinned
// here so they cannot come back silently:
//   1. lightingFromSky() derived sunColor from skyParams.sunColor even after the
//      sun had set. sunDir keeps a horizontal component below the horizon and a
//      building facade has n.y = 0, so dot(n, sunDir) stayed strongly positive
//      and the skyline was lit gold at midnight.
//   2. The surface/prop fragment shaders clamped ambient with a CONSTANT floor
//      (vec3(0.30)), which overrode lightingFromSky()'s moonFloor and stopped the
//      world ever getting dark. The floor now fades out with uNight.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

function load() {
  const DA = {};
  for (const f of ["core/math.js", "render/shaders3d.js", "render/sky.js"]) {
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", f), "utf8");
    new Function("DA", "window", "performance", code)(DA, {}, { now: () => 0 });
  }
  return DA;
}

const skyAt = (DA, hour) => {
  const sky = DA.renderSky.create({});
  if (sky.update) sky.update(hour * 3600, "clear");
  const sun = DA.renderSky.sunDirection(hour * 3600, 0.3);
  return { sunDir: sun, sunColor: [1, 0.95, 0.85], zenith: [0.05, 0.09, 0.2], horizon: [0.2, 0.24, 0.32], haze: 0.3, timeOfDay: hour * 3600 / 86400 };
};

test("lightingFromSky: the sun stops lighting once it is below the horizon", () => {
  const S = load().renderShaders3D;
  const noon = S.lightingFromSky(skyAt(load(), 13), "clear");
  const night = S.lightingFromSky(skyAt(load(), 22.5), "clear");
  assert.ok(night.sunDir[1] < 0, "the probe frame must actually be after sunset, sunDir.y=" + night.sunDir[1]);
  const mag = (c) => Math.max(c[0], c[1], c[2]);
  assert.ok(mag(noon.sunColor) > 0.2, "daytime sun must light the scene, got " + JSON.stringify(noon.sunColor));
  assert.strictEqual(mag(night.sunColor), 0, "no sun contribution below the horizon, got " + JSON.stringify(night.sunColor));
});

test("lightingFromSky: dusk still gets warm light, it is not switched off early", () => {
  const DA = load();
  const S = DA.renderShaders3D;
  const dusk = S.lightingFromSky(skyAt(DA, 17.9), "clear");
  const mag = Math.max(dusk.sunColor[0], dusk.sunColor[1], dusk.sunColor[2]);
  assert.ok(mag > 0.05, "golden hour must not be black, got sunColor " + JSON.stringify(dusk.sunColor));
  assert.ok(dusk.night >= 0 && dusk.night <= 1);
});

test("lightingFromSky: night ambient stays above a moonlit floor, not zero", () => {
  const DA = load();
  const S = DA.renderShaders3D;
  const night = S.lightingFromSky(skyAt(DA, 22.5), "clear");
  const floor = Math.min(...night.skyAmbient);
  assert.ok(floor > 0.02, "the scene must not be a black void, skyAmbient=" + JSON.stringify(night.skyAmbient));
  assert.strictEqual(night.night, 1);
});

test("shaders: the ambient floor fades with uNight instead of being a constant", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "shaders3d.js"), "utf8");
  const sites = src.split("\n").filter((l) => l.indexOf("vec3 ambient = max(") >= 0);
  assert.strictEqual(sites.length, 2, "expected the surface and prop shaders, found " + sites.length);
  for (const line of sites) {
    assert.ok(line.indexOf("ambFloor") >= 0, "ambient must use the night-scaled floor: " + line.trim());
  }
  const floors = src.split("\n").filter((l) => l.indexOf("vec3 ambFloor = mix(") >= 0);
  assert.strictEqual(floors.length, 2, "ambFloor must be defined at both shader sites");
  for (const line of floors) {
    assert.ok(line.indexOf("uNight") >= 0, "ambFloor must depend on uNight: " + line.trim());
  }
  // A constant vec3(0.30) floor anywhere would silently defeat lightingFromSky.
  assert.ok(src.indexOf("max(mix(uGroundAmbient, uSkyAmbient, hemi), vec3(0.30))") < 0,
    "the constant ambient floor must be gone");
});
