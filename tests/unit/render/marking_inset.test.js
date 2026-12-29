"use strict";
// Regression cover for markingStrip's `inset` option. Junction mouths used to
// get the crossing street's dashes and edge lines painted straight across them,
// because a strip always ran the full length of its centreline segment; the
// rasterised rain/fog frames showed that as white scribble inside intersections.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

function load() {
  const DA = {};
  for (const f of ["core/math.js", "render/buffer.js", "render/geometry3d.js"]) {
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", f), "utf8");
    new Function("DA", "window", "performance", code)(DA, {}, { now: () => 0 });
  }
  return DA;
}

const STRIDE = 11;

// Summary of a returned marking geo: triangle count plus how far along X the
// painted vertices reach. markingStrip takes plan positions {x, y}.
function span(geo) {
  assert.ok(geo && Array.isArray(geo.vertices), "markingStrip must return a geo object");
  assert.strictEqual(geo.vertices.length % STRIDE, 0, "vertex buffer is not 11-wide");
  assert.strictEqual(geo.indices.length % 3, 0, "index buffer is not triangle-aligned");
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < geo.vertices.length; i += STRIDE) {
    lo = Math.min(lo, geo.vertices[i]);
    hi = Math.max(hi, geo.vertices[i]);
  }
  return { lo, hi, tris: geo.indices.length / 3 };
}

const FROM = { x: 0, y: 0 }, TO = { x: 100, y: 0 };
const strip = (geo, opts, dash, gap, offset) => geo.markingStrip(FROM, TO, offset || 0, 0.24, 0, [1, 1, 1], dash, gap, opts);

test("markingStrip: without inset the paint runs the whole segment", () => {
  const geo = load().renderGeo3D;
  const out = span(strip(geo, {}, 3, 4));
  assert.ok(out.tris > 0, "expected dash geometry");
  assert.ok(out.lo < 1, "starts at the segment origin, got " + out.lo);
  // dashes step by dash+gap, so the last painted dash ends within one step of the end
  assert.ok(out.hi > 100 - 7, "reaches the far end, got " + out.hi);
});

test("markingStrip: inset trims both ends", () => {
  const geo = load().renderGeo3D;
  const out = span(strip(geo, { inset: 14 }, 3, 4));
  assert.ok(out.tris > 0, "inset must not erase the strip");
  assert.ok(out.lo >= 14 - 1e-6, "near end not held back: " + out.lo);
  assert.ok(out.hi <= 100 - 14 + 7 + 1e-6, "far end not held back: " + out.hi);
});

test("markingStrip: solid edge lines are trimmed too", () => {
  const geo = load().renderGeo3D;
  const out = span(strip(geo, { inset: 12 }, 0, 0, 2.6));
  assert.ok(out.tris > 0, "solid line still drawn");
  assert.ok(out.lo >= 12 - 1e-6, "solid line starts past the inset, got " + out.lo);
  // offset 2.6 to the right of a +X heading puts the line at +y
  assert.ok(out.hi <= 100 - 12 + 1e-6, "solid line ends before the inset, got " + out.hi);
});

test("markingStrip: inset is clamped so a short stub is never erased or looped", () => {
  const geo = load().renderGeo3D;
  const short = geo.markingStrip({ x: 0, y: 0 }, { x: 10, y: 0 }, 0, 0.24, 0, [1, 1, 1], 3, 4, { inset: 999 });
  const out = span(short);
  assert.ok(out.tris >= 1, "must still draw something on a stub");
  assert.ok(out.lo >= -1e-6 && out.hi <= 10 + 1e-6, "paint stayed inside the segment");
});

test("markingStrip: elevAt lifts every corner independently", () => {
  const geo = load().renderGeo3D;
  const out = geo.markingStrip(FROM, TO, 0, 0.24, 0, [1, 1, 1], 0, 0, {
    elevAt: (x) => x * 0.1,
  });
  const g = span(out);
  assert.ok(g.tris >= 1);
  const ys = [];
  for (let i = 1; i < out.vertices.length; i += STRIDE) ys.push(out.vertices[i]);
  assert.ok(Math.max(...ys) > Math.min(...ys) + 1, "height varies along the strip");
});
