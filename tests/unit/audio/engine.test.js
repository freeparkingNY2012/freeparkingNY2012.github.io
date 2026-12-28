"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadEngine() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "audio", "engine.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "engine.js" });
  return DA.audio_engine;
}

// Fake AudioContext exposing the nodes the engine sound uses.
function fakeContext() {
  const nodes = [];
  const makeParam = () => ({ value: 0, setValueAtTime: () => {} });
  const context = {
    destination: {},
    createOscillator: () => {
      const node = { type: "sine", frequency: makeParam(), connect: () => ({}), start: () => {}, stop: () => {} };
      nodes.push(node);
      return node;
    },
    createBufferSource: () => {
      const node = { buffer: null, connect: () => ({}), start: () => {}, stop: () => {} };
      nodes.push(node);
      return node;
    },
    createGain: () => {
      const node = { gain: makeParam(), connect: () => ({}) };
      nodes.push(node);
      return node;
    },
    createBuffer: (ch, len, rate) => ({ channels: ch, length: len, sampleRate: rate }),
    _nodes: nodes,
  };
  return context;
}

test("engine: pitch follows RPM", () => {
  const mod = loadEngine();
  const idle = mod.computeEngineParams({ rpm: 800, throttle: 0.5 });
  const mid = mod.computeEngineParams({ rpm: 3500, throttle: 0.5 });
  const redline = mod.computeEngineParams({ rpm: 7000, throttle: 0.5 });
  assert.strictEqual(idle.frequency, mod.DEFAULTS.baseFrequency, "idle at base frequency");
  assert.ok(mid.frequency > idle.frequency, "pitch rises with RPM");
  assert.ok(redline.frequency > mid.frequency, "pitch keeps rising");
  assert.strictEqual(redline.frequency, mod.DEFAULTS.baseFrequency + mod.DEFAULTS.freqRange);
  // Intake layer rides above the exhaust tone.
  assert.strictEqual(redline.intakeFrequency, redline.frequency * mod.DEFAULTS.intakeRatio);
});

test("engine: RPM above the redline clamps", () => {
  const mod = loadEngine();
  const p = mod.computeEngineParams({ rpm: 99999, throttle: 1 });
  assert.strictEqual(p.rpm, mod.DEFAULTS.maxRpm);
});

test("engine: load changes tone characteristics", () => {
  const mod = loadEngine();
  const noLoad = mod.computeEngineParams({ rpm: 4000, throttle: 0 });
  const fullLoad = mod.computeEngineParams({ rpm: 4000, throttle: 1 });
  assert.ok(fullLoad.gain > noLoad.gain, "higher throttle raises gain");
  assert.ok(fullLoad.detune > noLoad.detune, "higher throttle adds detune");
  assert.strictEqual(noLoad.gain, mod.DEFAULTS.masterGain * 0.4);
  assert.strictEqual(fullLoad.gain, mod.DEFAULTS.masterGain);
});

test("engine: sound stops cleanly at idle", () => {
  const mod = loadEngine();
  const idle = mod.computeEngineParams({ rpm: 500, throttle: 1 });
  assert.strictEqual(idle.idle, true, "below idle RPM is idle");
  assert.strictEqual(idle.gain, mod.DEFAULTS.idleGain, "idle gain is zero");
  assert.strictEqual(idle.active, false);
  // At exactly idle RPM it is also silent.
  const atIdle = mod.computeEngineParams({ rpm: mod.DEFAULTS.idleRpm, throttle: 1 });
  assert.strictEqual(atIdle.idle, true);
  assert.strictEqual(atIdle.gain, 0);
  // Just above idle it speaks.
  const above = mod.computeEngineParams({ rpm: mod.DEFAULTS.idleRpm + 1, throttle: 1 });
  assert.strictEqual(above.idle, false);
  assert.ok(above.gain > 0);
});

test("engine: invalid telemetry falls back to silence", () => {
  const mod = loadEngine();
  const p = mod.computeEngineParams({ rpm: "x", throttle: "y" });
  assert.strictEqual(p.idle, true);
  assert.strictEqual(p.gain, 0);
});

test("engine: start builds the oscillator and noise graph", () => {
  const mod = loadEngine();
  const context = fakeContext();
  const sound = mod.createEngineSound({ context });
  assert.strictEqual(sound.start(), true);
  assert.strictEqual(sound.state.running, true);
  // One exhaust oscillator, one intake source, one gain node.
  assert.strictEqual(context._nodes.length, 3);
  const exhaust = context._nodes[0];
  assert.strictEqual(exhaust.type, "sawtooth", "exhaust layer is the oscillator");
});

test("engine: update drives frequency and gain from telemetry", () => {
  const mod = loadEngine();
  const context = fakeContext();
  const sound = mod.createEngineSound({ context });
  sound.start();
  const sp = sound.update({ rpm: 5000, throttle: 1 });
  assert.strictEqual(sound.state.graph.exhaust.frequency.value, sp.frequency);
  assert.strictEqual(sound.state.graph.gain.gain.value, sp.gain);
  assert.ok(sp.gain > 0);
});

test("engine: update at idle zeroes the gain (clean stop)", () => {
  const mod = loadEngine();
  const context = fakeContext();
  const sound = mod.createEngineSound({ context });
  sound.start();
  sound.update({ rpm: 6000, throttle: 1 });
  assert.ok(sound.state.graph.gain.gain.value > 0);
  const sp = sound.update({ rpm: 500, throttle: 0 });
  assert.strictEqual(sp.idle, true);
  assert.strictEqual(sound.state.graph.gain.gain.value, 0, "gain zeroed at idle");
});

test("engine: stop silences the graph", () => {
  const mod = loadEngine();
  const context = fakeContext();
  const sound = mod.createEngineSound({ context });
  sound.start();
  sound.update({ rpm: 5000, throttle: 1 });
  assert.strictEqual(sound.stop(), true);
  assert.strictEqual(sound.state.running, false);
  assert.strictEqual(sound.state.graph.gain.gain.value, mod.DEFAULTS.idleGain);
  assert.strictEqual(sound.stop(), false, "stop is a no-op when not running");
});

test("engine: start without a context is a safe no-op", () => {
  const mod = loadEngine();
  const sound = mod.createEngineSound({});
  assert.strictEqual(sound.start(), false);
  assert.strictEqual(sound.state.running, false);
  // Parameter computation still works for telemetry cross-checks.
  const sp = sound.update({ rpm: 4000, throttle: 0.8 });
  assert.ok(sp.frequency > 0);
});

test("engine: double start is a no-op", () => {
  const mod = loadEngine();
  const context = fakeContext();
  const sound = mod.createEngineSound({ context });
  assert.strictEqual(sound.start(), true);
  assert.strictEqual(sound.start(), false);
  assert.strictEqual(context._nodes.length, 3, "graph built once");
});

test("engine: params() reports the latest computed state", () => {
  const mod = loadEngine();
  const context = fakeContext();
  const sound = mod.createEngineSound({ context });
  const sp = sound.update({ rpm: 3000, throttle: 0.5 });
  assert.strictEqual(sound.params().frequency, sp.frequency);
  assert.strictEqual(sound.params().rpm, 3000);
});
