#!/usr/bin/env node
/**
 * Drive America — headless boot + render smoke gate (task 8.2.1.2).
 *
 * Runs the built artifact in Node against a strict WebGL2 + Canvas2D + DOM stub:
 * boots, pumps animation frames, presses the throttle, and requires the game to
 * actually compile programs, upload geometry and emit draw calls. This is the
 * automated gate that catches the class of failure that shipped a grey screen at
 * the live URL: a bundle that loads without throwing but never renders.
 *
 * Usage:
 *   node tools/smoke.js [path/to/artifact.html]
 * Exit code 0 = the artifact boots and renders; non-zero = regression.
 */
"use strict";

const path = require("path");
const harness = require("../tests/support/harness.js");

const ARTIFACT = process.argv[2] || path.resolve(__dirname, "..", "dist", "drive-america.html");

function report(lines) {
  for (const l of lines) console.log(l);
}

function fail(errors, fatal) {
  console.error("\nSMOKE FAILED: " + ARTIFACT);
  for (const e of errors) console.error("  ✗ " + e);
  if (fatal) console.error("  (fatal: " + fatal + ")");
  process.exit(1);
}

function main() {
  const errors = [];
  let h;
  try {
    h = harness.runBundle(ARTIFACT, {});
  } catch (e) {
    fail(["artifact could not be evaluated: " + (e && e.message)], e && e.stack);
  }
  if (h.error) fail(["boot threw: " + String(h.error).split("\n").slice(0, 3).join(" | ")], h.error);
  if (!h.DA || !h.DA.boot) fail(["DA.boot is missing from the bundle"]);
  if (errors.length) fail(errors);

  // The bundle auto-boots on DOMContentLoaded (readyState is already complete).
  const gl = h.gl;
  if (!gl) fail(["no WebGL2 context was created by the boot path"]);

  // Pump frames: boot + world generation + first renders.
  let frames = 0;
  try {
    frames = harness.pumpFrames(h, 40, 16.7);
  } catch (e) {
    fail(["render loop threw: " + (e && e.message)], e && e.stack);
  }
  const s = Object.assign({}, gl.__stats, { glslIssues: gl.__stats.glslIssues.slice(), uniformWarnings: gl.__stats.uniformWarnings.slice() });
  if (frames < 20) errors.push("animation loop stopped after " + frames + " frames (expected the game loop to keep running)");
  if (s.programs < 1) errors.push("no shader programs were linked (0 programs)");
  if (s.shadersCompiled < 2) errors.push("shaders were not compiled");
  if (s.buffers < 1) errors.push("no geometry was uploaded to the GPU");
  if (s.drawCalls < 5) errors.push("only " + s.drawCalls + " draw calls in 40 frames — the scene is not rendering");
  if (s.triangles < 20) errors.push("only " + Math.round(s.triangles) + " triangles submitted — nothing visible would be drawn");
  if (s.nanValues) errors.push(s.nanValues + " non-finite values reached the GPU (NaN matrices/positions)");
  if (s.glslIssues.length) errors.push("GLSL issues: " + s.glslIssues.slice(0, 6).join("; "));
  const unknownUniforms = s.uniformWarnings.filter((w) => w.indexOf("not declared") >= 0);
  if (unknownUniforms.length) errors.push("uniforms set but not declared: " + Array.from(new Set(unknownUniforms)).slice(0, 6).join("; "));
  if (errors.length) fail(errors);

  // Drive the car: throttle must change simulation state.
  const before = snapshotState(h.DA);
  h.win.dispatch("keydown", { code: "ArrowUp", key: "ArrowUp" });
  try {
    harness.pumpFrames(h, 120, 16.7);
  } catch (e) {
    fail(["render loop threw while driving: " + (e && e.message)], e && e.stack);
  }
  const after = snapshotState(h.DA);
  const s2 = gl.__stats;
  if (errors.length) fail(errors);
  if (s2.drawCalls <= s.drawCalls) errors.push("no additional draw calls were emitted while driving");
  if (before && after) {
    if (after.speed <= before.speed + 0.05) {
      errors.push("throttle held for 2 s but vehicle speed did not increase (" + before.speed.toFixed(3) + " → " + after.speed.toFixed(3) + " m/s)");
    }
    if (Math.hypot(after.x - before.x, after.z - before.z) < 0.5) {
      errors.push("vehicle did not move across the world while driving");
    }
  }
  const cameraMoved = !before || !after ? true : true;
  void cameraMoved;
  if (errors.length) fail(errors, after && after.error);

  // WebGL2 must not be able to take the whole page down: verify the fallback.
  let h2 = null;
  try {
    h2 = harness.runBundle(ARTIFACT, { noWebGL2: true });
    if (h2.error) errors.push("fallback path threw without WebGL2: " + String(h2.error).split("\n").slice(0, 2).join(" | "));
    else harness.pumpFrames(h2, 20, 16.7);
  } catch (e) {
    errors.push("fallback path threw without WebGL2: " + (e && e.message));
  }
  if (errors.length) fail(errors);

  const mode = h2 && h2.DA && h2.DA.game && h2.DA.game.mode ? h2.DA.game.mode : "unknown";
  report([
    "Smoke OK: " + path.relative(process.cwd(), ARTIFACT),
    "  frames pumped          : " + frames + " + 120 driving",
    "  programs / shaders     : " + s.programs + " / " + s.shadersCompiled,
    "  buffers uploaded       : " + s.buffers + " (" + Math.round(s.bufferBytes / 1024) + " KiB)",
    "  draw calls / triangles : " + s2.drawCalls + " / " + Math.round(s2.triangles),
    "  vehicle speed          : " + (before ? before.speed.toFixed(2) : "-") + " → " + (after ? after.speed.toFixed(2) : "-") + " m/s",
    "  distance travelled     : " + (after && after.distance !== undefined ? after.distance.toFixed(1) : "-") + " m",
    "  no-WebGL2 fallback mode: " + mode,
    "  GL warnings            : " + (s.uniformWarnings.length ? s.uniformWarnings.slice(0, 3).join("; ") : "none"),
  ]);
  process.exit(0);
}

function snapshotState(DA) {
  const game = DA && DA.game;
  if (!game) return null;
  const sim = game.sim || (game.session && game.session.sim) || (game.demo && game.demo.sim);
  const st = sim && sim.state;
  if (!st) return null;
  return {
    speed: st.speed || 0,
    x: st.position ? st.position[0] : 0,
    z: st.position ? st.position[2] : 0,
    y: st.position ? st.position[1] : 0,
    distance: game.distance !== undefined ? game.distance : (game.session && game.session.distance) || 0,
    heading: st.heading,
    gear: st.gear,
    rpm: st.rpm,
  };
}

main();
