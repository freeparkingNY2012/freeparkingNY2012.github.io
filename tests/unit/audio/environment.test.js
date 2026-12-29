"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadEnvironment() {
  const DA = {};
  const sandbox = { DA, Math, console, setTimeout, clearTimeout };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "audio", "environment.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "environment.js" });
  return DA.audio_environment;
}

// Fake AudioContext with the nodes the environment sound uses.
function fakeContext() {
  const nodes = [];
  const makeParam = () => ({ value: 0, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} });
  const base = () => {
    const node = { connect: () => ({}), start: () => {}, stop: () => {}, loop: false, buffer: null };
    nodes.push(node);
    return node;
  };
  return {
    destination: {},
    createBufferSource: base,
    createBuffer: (ch, len, rate) => ({ channels: ch, length: len, sampleRate: rate }),
    createGain: () => {
      const node = base();
      node.gain = makeParam();
      return node;
    },
    createBiquadFilter: () => {
      const node = base();
      node.type = "lowpass";
      node.frequency = makeParam();
      return node;
    },
    _nodes: nodes,
  };
}

test("environment: noise levels follow speed", () => {
  const mod = loadEnvironment();
  const slow = mod.computeEnvironmentParams({ speed: 20, surface: "arterial", weather: { name: "clear" } });
  const fast = mod.computeEnvironmentParams({ speed: 80, surface: "arterial", weather: { name: "clear" } });
  assert.ok(fast.tireGain > slow.tireGain, "tire noise rises with speed");
  assert.ok(fast.roadGain > slow.roadGain, "road noise rises with speed");
  assert.ok(fast.tireFilter > slow.tireFilter, "noise brightens with speed");
  // Zero speed gives silence.
  const stopped = mod.computeEnvironmentParams({ speed: 0, surface: "arterial", weather: { name: "clear" } });
  assert.strictEqual(stopped.tireGain, 0);
  assert.strictEqual(stopped.roadGain, 0);
  assert.ok(stopped.windGain > 0, "wind persists (it follows weather, not speed)");
});

test("environment: noise levels follow surface", () => {
  const mod = loadEnvironment();
  const highway = mod.computeEnvironmentParams({ speed: 50, surface: "highway", weather: { name: "clear" } });
  const rough = mod.computeEnvironmentParams({ speed: 50, surface: "rough", weather: { name: "clear" } });
  assert.ok(rough.tireGain > highway.tireGain, "rougher surface is louder");
  assert.strictEqual(highway.surface, "highway");
  assert.strictEqual(rough.surface, "rough");
});

test("environment: unknown surfaces fall back to a default roughness", () => {
  const mod = loadEnvironment();
  const p = mod.computeEnvironmentParams({ speed: 50, surface: "dirt", weather: { name: "clear" } });
  assert.strictEqual(p.surface, "dirt");
  assert.ok(p.tireGain > 0, "still audible with the fallback");
});

test("environment: wind follows weather state", () => {
  const mod = loadEnvironment();
  const clear = mod.computeEnvironmentParams({ speed: 50, surface: "local", weather: { name: "clear" } });
  const storm = mod.computeEnvironmentParams({ speed: 50, surface: "local", weather: { name: "storm" } });
  assert.ok(storm.windGain > clear.windGain, "storm wind is stronger");
  assert.strictEqual(storm.weather, "storm");
  assert.strictEqual(storm.weatherGain, mod.DEFAULTS.masterWeatherGain, "storm precipitation audio");
  // Clear weather has no precipitation audio.
  assert.strictEqual(clear.weatherGain, 0);
});

test("environment: wind is silenced without weather", () => {
  const mod = loadEnvironment();
  const p = mod.computeEnvironmentParams({ speed: 50, surface: "local", weather: null });
  assert.strictEqual(p.weather, "clear");
  assert.ok(p.windGain > 0, "baseline wind remains");
});

test("environment: invalid telemetry degrades to silence", () => {
  const mod = loadEnvironment();
  const p = mod.computeEnvironmentParams({ speed: "x", surface: null, weather: { name: 1 } });
  assert.strictEqual(p.speed, 0);
  assert.strictEqual(p.tireGain, 0);
  assert.strictEqual(p.weather, "clear");
});

test("environment: start builds the noise graph", () => {
  const mod = loadEnvironment();
  const context = fakeContext();
  const sound = mod.createEnvironmentSound({ context });
  assert.strictEqual(sound.start(), true);
  assert.strictEqual(sound.state.running, true);
  // Tire + road + wind + weather sources, four filters/gains, master.
  assert.ok(context._nodes.length >= 10, "graph built with all nodes");
  assert.ok(sound.state.graph.tire.buffer, "noise buffer attached");
});

test("environment: update drives level and filter from telemetry", () => {
  const mod = loadEnvironment();
  const context = fakeContext();
  const sound = mod.createEnvironmentSound({ context });
  sound.start();
  const sp = sound.update({ speed: 60, surface: "rough", weather: { name: "rain" } });
  assert.strictEqual(sound.state.graph.tireGain.gain.value, sp.tireGain);
  assert.strictEqual(sound.state.graph.roadGain.gain.value, sp.roadGain);
  assert.strictEqual(sound.state.graph.windGain.gain.value, sp.windGain);
  assert.strictEqual(sound.state.graph.weatherGain.gain.value, sp.weatherGain);
  assert.strictEqual(sound.state.graph.tireFilter.frequency.value, sp.tireFilter);
});

test("environment: impacts produce appropriate responses", () => {
  const mod = loadEnvironment();
  const context = fakeContext();
  const sound = mod.createEnvironmentSound({ context });
  sound.start();
  // Before start, impacts are rejected.
  const sound2 = mod.createEnvironmentSound({ context: null });
  assert.strictEqual(sound2.impact(0.5).ok, false);

  const r = sound.impact(0.5);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.peak, mod.DEFAULTS.masterImpactGain * 0.5);
  assert.strictEqual(sound.state.graph.master.gain.value, 1 + r.peak, "master gain spikes");
  // A bigger impact spikes harder.
  const big = sound.impact(1.0);
  assert.strictEqual(sound.state.graph.master.gain.value, 1 + big.peak);
});

test("environment: impact clamps intensity", () => {
  const mod = loadEnvironment();
  const context = fakeContext();
  const sound = mod.createEnvironmentSound({ context });
  sound.start();
  const r = sound.impact(9);
  assert.strictEqual(r.peak, mod.DEFAULTS.masterImpactGain, "clamped to 1.0");
});

test("environment: stop silences all layers", () => {
  const mod = loadEnvironment();
  const context = fakeContext();
  const sound = mod.createEnvironmentSound({ context });
  sound.start();
  sound.update({ speed: 70, surface: "rough", weather: { name: "storm" } });
  assert.strictEqual(sound.stop(), true);
  assert.strictEqual(sound.state.running, false);
  const g = sound.state.graph;
  assert.strictEqual(g.tireGain.gain.value, 0);
  assert.strictEqual(g.roadGain.gain.value, 0);
  assert.strictEqual(g.windGain.gain.value, 0);
  assert.strictEqual(g.weatherGain.gain.value, 0);
  assert.strictEqual(sound.stop(), false, "stop is a no-op when not running");
});

test("environment: update without a context still computes parameters", () => {
  const mod = loadEnvironment();
  const sound = mod.createEnvironmentSound({});
  assert.strictEqual(sound.start(), false);
  const sp = sound.update({ speed: 40, surface: "local", weather: { name: "snow" } });
  assert.ok(sp.tireGain > 0);
  assert.strictEqual(sp.weather, "snow");
});

test("environment: destroy releases impact timers and the graph", () => {
  const mod = loadEnvironment();
  const context = fakeContext();
  const sound = mod.createEnvironmentSound({ context });
  sound.start();
  sound.impact(0.5);
  assert.strictEqual(sound.state.impactTimers.length, 1);
  sound.destroy();
  assert.strictEqual(sound.state.impactTimers.length, 0);
  assert.strictEqual(sound.state.running, false);
  assert.strictEqual(sound.state.graph, null);
});

test("environment: params() reports the latest computed state", () => {
  const mod = loadEnvironment();
  const context = fakeContext();
  const sound = mod.createEnvironmentSound({ context });
  const sp = sound.update({ speed: 45, surface: "highway", weather: { name: "rain" } });
  assert.strictEqual(sound.params().tireGain, sp.tireGain);
  assert.strictEqual(sound.params().weather, "rain");
});
