"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadAdaptive() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "perf", "adaptive.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "adaptive.js" });
  return DA.perf_adaptive;
}

function makeController(params) {
  const mod = loadAdaptive();
  return mod.createAdaptiveController({ params: params || {} });
}

// Feed `count` frames of the given value; returns the last decision.
function feed(controller, value, count) {
  let last = null;
  for (let i = 0; i < (count || 1); i++) last = controller.observe(value);
  return last;
}

// Feed enough frames to complete `windows` full windows.
function feedWindows(controller, value, windows) {
  return feed(controller, value, windows * 30);
}

test("adaptive: quality degrades from sustained slow frames", () => {
  const c = makeController();
  c.setManual("high", false);
  // First bad window: collected, no change yet.
  let d = feedWindows(c, 40, 1);
  assert.strictEqual(d.changed, false, "one bad window is not enough");
  // Second bad window: still in cooldown (default 2).
  d = feedWindows(c, 40, 1);
  assert.strictEqual(d.changed, false, "cooldown guards the change");
  // Third bad window: degrade fires one tier.
  d = feedWindows(c, 40, 1);
  assert.strictEqual(d.changed, true);
  assert.strictEqual(d.action, "degrade");
  assert.strictEqual(c.current(), "medium");
});

test("adaptive: degrade steps one tier at a time", () => {
  // Position at high, then feed slow windows: exactly one step down.
  const c2 = makeController();
  c2.setManual("high");
  c2.unlock();
  feedWindows(c2, 10, 1);    // warm: one good window (no change)
  feedWindows(c2, 40, 1);    // cooldown window
  const d = feedWindows(c2, 40, 1); // second bad window -> degrade
  assert.strictEqual(d.changed, true);
  assert.strictEqual(d.action, "degrade");
  assert.strictEqual(c2.current(), "medium", "one tier step at a time");
});

test("adaptive: quality upgrades from sustained fast frames", () => {
  const c = makeController();
  c.setManual("low");
  c.unlock();
  feedWindows(c, 10, 1);     // one good window: no change
  feedWindows(c, 10, 1);     // cooldown
  const d = feedWindows(c, 10, 1);  // second good window: upgrade
  assert.strictEqual(d.changed, true);
  assert.strictEqual(d.action, "upgrade");
  assert.strictEqual(c.current(), "medium");
});

test("adaptive: adjustments avoid oscillation", () => {
  const c = makeController();
  c.setManual("medium");
  c.unlock();
  // Alternate good and bad windows: neither run reaches two
  // consecutive, so no change ever fires.
  for (let i = 0; i < 8; i++) {
    const d = feedWindows(c, i % 2 === 0 ? 8 : 40, 1);
    assert.strictEqual(d.changed, false, "no oscillation on alternating windows");
  }
  assert.strictEqual(c.current(), "medium");
});

test("adaptive: cooldown prevents rapid consecutive changes", () => {
  const c = makeController();
  c.setManual("high");
  c.unlock();
  // Two bad windows -> step to medium.
  feedWindows(c, 10, 1);
  feedWindows(c, 40, 1);
  const d1 = feedWindows(c, 40, 1);
  assert.strictEqual(d1.changed, true);
  assert.strictEqual(c.current(), "medium");
  // Immediately more bad windows: cooldown blocks another change.
  const d2 = feedWindows(c, 40, 1);
  assert.strictEqual(d2.changed, false, "cooldown after a change");
  assert.strictEqual(d2.reason, "cooldown");
});

test("adaptive: user manual settings are respected", () => {
  const c = makeController();
  c.setManual("high", true);   // manual + lock
  // Slow frames cannot move a locked controller.
  const d = feedWindows(c, 40, 5);
  assert.strictEqual(d.changed, false);
  assert.strictEqual(d.reason, "manual-lock");
  assert.strictEqual(c.current(), "high");
  // Unlocking restores adaptation.
  c.unlock();
  feedWindows(c, 10, 2);
  feedWindows(c, 40, 1);
  const d2 = feedWindows(c, 40, 1);
  assert.strictEqual(d2.changed, true, "adapts again after unlock");
});

test("adaptive: manual tier changes without lock are respected immediately", () => {
  const c = makeController();
  c.setManual("high", false);
  assert.strictEqual(c.current(), "high");
  // The controller keeps the manual tier until it adapts.
  const d = feedWindows(c, 10, 3);
  // Good frames may upgrade... but high is the top: no change.
  assert.strictEqual(c.current(), "high");
  assert.strictEqual(d.changed, false, "already-highest");
});

test("adaptive: degrade cannot go below the lowest tier", () => {
  const c = makeController();
  for (let i = 0; i < 10; i++) feedWindows(c, 40, 1);
  assert.strictEqual(c.current(), "low");
  const d = feedWindows(c, 40, 1);
  assert.strictEqual(d.changed, false, "already-lowest");
});

test("adaptive: upgrade cannot exceed the highest tier", () => {
  const c = makeController();
  c.setManual("high", false);
  for (let i = 0; i < 10; i++) feedWindows(c, 8, 1);
  assert.strictEqual(c.current(), "high");
});

test("adaptive: invalid samples are ignored", () => {
  const c = makeController();
  for (const bad of [NaN, Infinity, -5, "16", null]) {
    const d = c.observe(bad);
    assert.strictEqual(d.changed, false);
    assert.strictEqual(d.reason, "invalid-sample");
  }
  assert.strictEqual(c.current(), "low");
});

test("adaptive: onChange callback fires on adjustments", () => {
  const mod = loadAdaptive();
  const changes = [];
  const c = mod.createAdaptiveController({
    params: {},
    onChange: (tier, action) => changes.push([tier, action]),
  });
  c.setManual("high", false);
  feedWindows(c, 10, 1);
  feedWindows(c, 40, 1);
  feedWindows(c, 40, 1);   // degrade to medium
  feedWindows(c, 40, 1);   // cooldown
  feedWindows(c, 40, 1);   // cooldown
  feedWindows(c, 40, 1);   // degrade to low
  const expected = [["medium", "degrade"], ["low", "degrade"]];
  assert.deepStrictEqual(JSON.parse(JSON.stringify(changes)), JSON.parse(JSON.stringify(expected)));
});

test("adaptive: reset clears state to the minimum tier", () => {
  const c = makeController();
  c.setManual("high", false);
  feedWindows(c, 40, 4);
  c.reset();
  assert.strictEqual(c.current(), "low");
  assert.strictEqual(c.isLocked(), false);
  assert.strictEqual(c.state.window.length, 0);
  assert.strictEqual(c.state.history.length, 0);
});

test("adaptive: observe collects partial windows without changes", () => {
  const c = makeController();
  for (let i = 0; i < 29; i++) {
    const d = c.observe(40);
    assert.strictEqual(d.changed, false);
    assert.strictEqual(d.reason, "window-incomplete");
  }
});
