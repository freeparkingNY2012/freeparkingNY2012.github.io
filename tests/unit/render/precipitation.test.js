"use strict";
// The rain/snow curtain is drawn with the existing surface program so it needs
// no new shader. That only pays off if it stays gated on the weather state: a
// curtain that drew in clear weather would put white slivers over every sunny
// frame, and one that never drew would leave "rain" as nothing but a fog tweak.
// One bundle boot is shared across the weather states, because booting the
// artifact and rendering a frame is the expensive part (~60 s under software GL).
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const harness = require("../../support/harness.js");

const ARTIFACT = path.join(__dirname, "..", "..", "..", "dist", "drive-america.html");

// Boot once, then return { state -> draw calls issued in a single frame }.
// Weather must be forced after the first pump: boot() is deferred to a rAF tick,
// so DA.game.session does not exist when runBundle returns.
function drawsByState(states) {
  let draws = 0, counting = false;
  const canvas = { width: 320, height: 200, clientWidth: 320, clientHeight: 200, style: {} };
  const gl = harness.makeGL({
    canvas,
    trace: (rec) => { if (counting && (rec.kind === "draw" || rec.kind === "drawElements")) draws++; },
  });
  const h = harness.runBundle(ARTIFACT, { glFactory: () => gl });
  assert.ok(!h.error, "bundle booted: " + String(h.error).split("\n")[0]);
  harness.pumpFrames(h, 30, 16.7);
  const session = h.DA.game && h.DA.game.session;
  assert.ok(session, "DA.game.session exists after pumping frames");
  const wx = session.world.weather;
  wx._nextChange = 1e9;                       // do not drift out of the state

  const out = {};
  for (const state of states) {
    wx.setWeather(state, state === "clear" ? 0 : 1);
    assert.strictEqual(wx.state, state, "weather force took effect for " + state);
    draws = 0; counting = true;
    harness.pumpFrames(h, 1, 16.7);
    counting = false;
    out[state] = draws;
    assert.ok(draws > 0, "the scene issues draw calls in " + state);
  }
  return out;
}

const counts = drawsByState(["clear", "rain", "snow", "fog"]);

test("precipitation: rain draws a curtain, and stays cheap", () => {
  const extra = counts.rain - counts.clear;
  assert.ok(extra > 0, "rain must draw the curtain (rain " + counts.rain + ", clear " + counts.clear + ")");
  assert.ok(extra <= 8, "the curtain must be a handful of draws, got +" + extra);
});

test("precipitation: snow draws flakes too", () => {
  assert.ok(counts.snow - counts.clear > 0, "snow must draw flakes (+" + (counts.snow - counts.clear) + ")");
});

test("precipitation: clear and fog draw no curtain at all", () => {
  assert.strictEqual(counts.fog, counts.clear, "fog is a lighting/fog change, not precipitation");
  assert.ok(counts.clear < counts.rain, "clear must be the baseline");
});
