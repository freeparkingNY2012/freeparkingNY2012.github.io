"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadPause() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "ui", "pause.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "pause.js" });
  return DA.ui_pause;
}

// A minimal fake simulation that records pause/resume calls.
function fakeSim() {
  return {
    paused: false,
    pauses: 0,
    resumes: 0,
    pause() { this.paused = true; this.pauses++; },
    resume() { this.paused = false; this.resumes++; },
  };
}

test("pause: starts running and not visible", () => {
  const mod = loadPause();
  const c = mod.createPause({});
  assert.strictEqual(c.state.status, mod.STATE.RUNNING);
  assert.strictEqual(c.state.visible, false);
  assert.strictEqual(c.isPaused(), false);
});

test("pause: pausing halts the simulation without quitting", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  assert.strictEqual(c.pause(), true);
  assert.strictEqual(c.state.status, mod.STATE.PAUSED);
  assert.strictEqual(sim.paused, true);
  assert.strictEqual(sim.pauses, 1);
  assert.strictEqual(sim.resumes, 0, "not quit, not resumed");
  assert.strictEqual(c.state.visible, true);
});

test("pause: resuming continues correctly", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  c.pause();
  assert.strictEqual(c.resume(), true);
  assert.strictEqual(c.state.status, mod.STATE.RUNNING);
  assert.strictEqual(sim.paused, false);
  assert.strictEqual(sim.resumes, 1);
  assert.strictEqual(c.state.visible, false);
});

test("pause: quit returns to the menu cleanly", () => {
  const mod = loadPause();
  let quitFired = 0;
  const sim = fakeSim();
  const c = mod.createPause({ sim, onQuit: () => { quitFired++; } });
  c.pause();
  assert.strictEqual(c.requestQuit(), "confirm-required");
  const r = c.requestQuit();
  assert.strictEqual(r, true);
  assert.strictEqual(c.state.status, mod.STATE.QUITTING);
  assert.strictEqual(quitFired, 1);
  assert.strictEqual(c.state.visible, false);
});

test("pause: quit confirmation is required by default", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  c.pause();
  assert.strictEqual(c.requestQuit(), "confirm-required");
  assert.strictEqual(c.state.status, mod.STATE.PAUSED, "still paused");
  assert.strictEqual(c.state.pendingQuit, true);
  // A second request quits.
  assert.strictEqual(c.requestQuit(), true);
  assert.strictEqual(c.state.status, mod.STATE.QUITTING);
});

test("pause: cancelQuit clears a pending quit", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  c.pause();
  c.requestQuit(); // confirm-required
  assert.strictEqual(c.cancelQuit(), true);
  assert.strictEqual(c.state.pendingQuit, false);
  assert.strictEqual(c.state.status, mod.STATE.PAUSED);
});

test("pause: quit can be configured without confirmation", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim, params: { quitConfirm: false } });
  c.pause();
  assert.strictEqual(c.requestQuit(), true);
  assert.strictEqual(c.state.status, mod.STATE.QUITTING);
});

test("pause: keyboard Escape toggles pause and resume", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  assert.strictEqual(c.handleKey("Escape", 0), "paused");
  assert.strictEqual(c.isPaused(), true);
  assert.strictEqual(c.handleKey("Escape", 1), "resumed");
  assert.strictEqual(c.isPaused(), false);
  // P key also pauses from running.
  assert.strictEqual(c.handleKey("p", 2), "paused");
  assert.strictEqual(c.handleKey("P", 3), null, "P is only handled while running");
});

test("pause: keyboard Enter resumes from pause", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  c.pause();
  assert.strictEqual(c.handleKey("Enter", 0), "resumed");
  assert.strictEqual(c.state.status, mod.STATE.RUNNING);
});

test("pause: keyboard Q quits with confirmation", () => {
  const mod = loadPause();
  let quitFired = 0;
  const sim = fakeSim();
  const c = mod.createPause({ sim, onQuit: () => { quitFired++; } });
  c.pause();
  assert.strictEqual(c.handleKey("q", 0), "quit-confirm");
  assert.strictEqual(quitFired, 0);
  assert.strictEqual(c.handleKey("q", 1), "quit");
  assert.strictEqual(quitFired, 1);
});

test("pause: keyboard S opens settings without quitting", () => {
  const mod = loadPause();
  let settingsCount = 0;
  const sim = fakeSim();
  const c = mod.createPause({ sim, onSettings: () => { settingsCount++; } });
  c.pause();
  assert.strictEqual(c.handleKey("s", 0), "settings");
  assert.strictEqual(settingsCount, 1);
  assert.strictEqual(c.state.status, mod.STATE.PAUSED, "still paused");
  assert.strictEqual(sim.paused, true, "sim still halted");
});

test("pause: controller inputs drive the state machine", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  assert.strictEqual(c.handleController("back", 0), "paused");
  assert.strictEqual(c.handleController("a", 1), "resumed");
  c.handleController("pause", 2);
  assert.strictEqual(c.handleController("b", 3), "quit-confirm");
  assert.strictEqual(c.handleController("a", 4), "quit-cancelled");
  assert.strictEqual(c.handleController("y", 5), "settings");
  assert.strictEqual(c.isPaused(), true);
});

test("pause: touch actions drive resume, quit, and settings", () => {
  const mod = loadPause();
  let quitFired = 0;
  const sim = fakeSim();
  const c = mod.createPause({ sim, onQuit: () => { quitFired++; } });
  c.pause();
  assert.strictEqual(c.handleTouch({ action: "resume" }), "resumed");
  c.pause();
  assert.strictEqual(c.handleTouch({ action: "quit" }), "quit-confirm");
  assert.strictEqual(c.handleTouch({ action: "confirm-quit" }), "quit-cancelled");
  assert.strictEqual(c.handleTouch({ action: "quit" }), "quit-confirm");
  // Touching quit a second time confirms.
  assert.strictEqual(c.handleTouch({ action: "quit" }), "quit");
  assert.strictEqual(quitFired, 1);
});

test("pause: pause while paused is a no-op", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  c.pause();
  assert.strictEqual(c.pause(), false);
  assert.strictEqual(sim.pauses, 1);
});

test("pause: resume while running is a no-op", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  assert.strictEqual(c.resume(), false);
  assert.strictEqual(sim.resumes, 0);
});

test("pause: quit while running is a no-op", () => {
  const mod = loadPause();
  let quitFired = 0;
  const sim = fakeSim();
  const c = mod.createPause({ sim, onQuit: () => { quitFired++; } });
  assert.strictEqual(c.requestQuit(), false);
  assert.strictEqual(quitFired, 0);
});

test("pause: onChange fires on status transitions", () => {
  const mod = loadPause();
  const changes = [];
  const sim = fakeSim();
  const c = mod.createPause({ sim, onChange: (s) => changes.push(s) });
  c.pause();
  c.resume();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(changes)), [mod.STATE.PAUSED, mod.STATE.RUNNING]);
});

test("pause: quit then restart is a fresh running state", () => {
  const mod = loadPause();
  const sim = fakeSim();
  const c = mod.createPause({ sim });
  c.pause();
  c.requestQuit();
  c.requestQuit(); // no-op while quitting
  assert.strictEqual(c.state.status, mod.STATE.QUITTING);
  assert.strictEqual(c.isQuitting(), true);
  // A new controller starts running again.
  const c2 = mod.createPause({ sim });
  assert.strictEqual(c2.state.status, mod.STATE.RUNNING);
});
