"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadAudioCore() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "audio", "core.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "core.js" });
  return DA.audio_core;
}

// Fake AudioContext with gain nodes and a resume() stub.
function fakeAudioContextFactory(options) {
  const opts = options || {};
  const makeNode = () => {
    const node = {
      gain: { value: 1, setValueAtTime: () => {} },
      connect: () => ({}),
    };
    return node;
  };
  return () => {
    const nodes = [];
    const context = {
      state: "suspended",
      destination: { id: "dest" },
      createGain: () => {
        const node = makeNode();
        nodes.push(node);
        return node;
      },
      resume: () => {
        context.state = "running";
        if (opts.resumeRejects) return Promise.reject(new Error("blocked"));
        if (opts.resumeAsync) return Promise.resolve();
        return undefined;
      },
    };
    return context;
  };
}

function fakeSave(data) {
  return { load: () => data, save: (d) => { data = d; } };
}

test("audio core: init creates the context and gain chain", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory() });
  assert.strictEqual(core.ensure(), true);
  assert.strictEqual(core.supported(), true);
  assert.strictEqual(core.created(), true);
  assert.strictEqual(core.running(), false, "not running before user gesture");
});

test("audio core: resume starts audio after a user gesture", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory() });
  core.ensure();
  assert.strictEqual(core.resume(), true);
  assert.strictEqual(core.running(), true);
});

test("audio core: async resume marks running when it resolves", async () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory({ resumeAsync: true }) });
  core.ensure();
  core.resume();
  assert.strictEqual(core.running(), false, "still suspended while resolving");
  await new Promise((r) => setTimeout(r, 5));
  assert.strictEqual(core.running(), true);
});

test("audio core: missing Web Audio degrades gracefully", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({});
  assert.strictEqual(core.ensure(), false);
  assert.strictEqual(core.supported(), false);
  assert.strictEqual(core.resume(), false);
  // Mix controls still accept valid values (they apply when available).
  assert.strictEqual(core.setVolume("music", 0.5).ok, true);
  assert.strictEqual(core.getVolume("music"), 0.5);
});

test("audio core: a throwing factory degrades gracefully", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({
    audioContextFactory: () => { throw new Error("no web audio"); },
  });
  assert.strictEqual(core.ensure(), false);
  assert.strictEqual(core.supported(), false);
});

test("audio core: an incomplete context factory is rejected", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: () => ({ createGain: () => ({}) }) });
  assert.strictEqual(core.ensure(), false, "missing resume() rejected");
});

test("audio core: mix levels apply to the gain chain", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory() });
  core.ensure();
  core.setVolume("music", 0.3);
  core.setVolume("sfx", 0.6);
  assert.strictEqual(core.state.buses.music.node.gain.value, 0.3);
  assert.strictEqual(core.state.buses.sfx.node.gain.value, 0.6);
  // Master gain applies the master volume (and mute) to everything.
  core.setVolume("master", 0.5);
  assert.strictEqual(core.state.buses.master.node.gain.value, 0.5);
});

test("audio core: mute zeroes the effective gain", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory() });
  core.ensure();
  core.setVolume("sfx", 0.8);
  core.setMuted("sfx", true);
  assert.strictEqual(core.state.buses.sfx.node.gain.value, 0, "muted bus silent");
  core.setMuted("sfx", false);
  assert.strictEqual(core.state.buses.sfx.node.gain.value, 0.8, "unmute restores");
});

test("audio core: master mute silences the mix", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory() });
  core.ensure();
  core.setMasterMuted(true);
  assert.strictEqual(core.state.buses.master.node.gain.value, 0);
  assert.strictEqual(core.isMuted("master"), true);
  core.setMasterMuted(false);
  assert.strictEqual(core.state.buses.master.node.gain.value, 1.0);
});

test("audio core: invalid volumes and buses are rejected", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory() });
  core.ensure();
  assert.strictEqual(core.setVolume("music", 1.5).ok, false);
  assert.strictEqual(core.setVolume("music", -0.1).ok, false);
  assert.strictEqual(core.setVolume("music", "0.5").ok, false);
  assert.strictEqual(core.setVolume("nonexistent", 0.5).ok, false);
  assert.strictEqual(core.setMuted("music", "yes").ok, false);
  assert.strictEqual(core.getVolume("nonexistent"), null);
});

test("audio core: mix levels persist and restore", () => {
  const mod = loadAudioCore();
  const save = fakeSave(null);
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory(), saveSystem: save });
  core.ensure();
  core.setVolume("music", 0.25);
  core.setVolume("sfx", 0.4);
  core.setMasterMuted(true);
  assert.strictEqual(core.persist(), true);
  const data = save.load();
  assert.strictEqual(data.audio.musicVolume, 0.25);
  assert.strictEqual(data.audio.sfxVolume, 0.4);
  assert.strictEqual(data.audio.masterMuted, true);

  // A fresh core restores the mix levels.
  const core2 = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory(), saveSystem: save });
  assert.strictEqual(core2.restore(), true);
  core2.ensure();
  assert.strictEqual(core2.getVolume("music"), 0.25);
  assert.strictEqual(core2.getVolume("sfx"), 0.4);
  assert.strictEqual(core2.state.buses.music.node.gain.value, 0.25, "applied to the chain");
  assert.strictEqual(core2.state.buses.master.node.gain.value, 0, "mute applied");
});

test("audio core: restore without save data keeps defaults", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory(), saveSystem: fakeSave(null) });
  assert.strictEqual(core.restore(), false);
  assert.strictEqual(core.getVolume("music"), 0.7, "default preserved");
});

test("audio core: settings apply to the chain when the context is created later", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory() });
  // Configure before the context exists.
  core.setVolume("sfx", 0.35);
  core.setMuted("sfx", true);
  core.ensure();
  assert.strictEqual(core.state.buses.sfx.node.gain.value, 0, "muted gain applied on creation");
  core.setMuted("sfx", false);
  assert.strictEqual(core.state.buses.sfx.node.gain.value, 0.35, "volume applied on creation");
});

test("audio core: destroy tears down without losing settings", () => {
  const mod = loadAudioCore();
  const core = mod.createAudioCore({ audioContextFactory: fakeAudioContextFactory() });
  core.ensure();
  core.resume();
  core.setVolume("music", 0.5);
  core.destroy();
  assert.strictEqual(core.created(), false);
  assert.strictEqual(core.running(), false);
  assert.strictEqual(core.supported(), false);
  assert.strictEqual(core.getVolume("music"), 0.5, "mix levels kept for re-init");
});
