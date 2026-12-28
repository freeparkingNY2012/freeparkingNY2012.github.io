"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadBoot() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "ui", "boot.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "boot.js" });
  return DA.ui_boot;
}

// Mock environment with a canvas whose getContext returns a fake GL.
function mockEnv(gl2) {
  const elements = {
    "boot-title": { textContent: null },
    "boot-message": { textContent: null },
    "boot-loading": { textContent: null },
  };
  const canvas = {
    getContext(name) {
      if (name === "webgl2") return gl2 ? { getParameter: () => "Mock" } : null;
      if (name === "webgl") return { getParameter: () => "Mock" };
      return null;
    },
  };
  const document = {
    createElement(tag) {
      if (tag === "canvas") return canvas;
      return { style: {} };
    },
    getElementById(id) {
      return elements[id] || null;
    },
  };
  const env = {
    document,
    navigator: { userAgent: "test" },
    window: {
      WebGL2RenderingContext: gl2 ? function WebGL2RenderingContext() {} : undefined,
      requestAnimationFrame: (cb) => cb(0),
    },
    requestAnimationFrame: (cb) => cb(0),
  };
  env.elements = elements;
  return env;
}

test("boot: capability check passes on a WebGL2 environment", () => {
  const mod = loadBoot();
  const result = mod.checkCapabilities(mockEnv(true));
  assert.strictEqual(result.supported, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(result.missing)), []);
  assert.strictEqual(result.capabilities.webgl2, true);
  assert.strictEqual(result.capabilities.canvas, true);
  assert.strictEqual(result.capabilities.requestAnimationFrame, true);
});

test("boot: capability check fails without WebGL2", () => {
  const mod = loadBoot();
  const result = mod.checkCapabilities(mockEnv(false));
  assert.strictEqual(result.supported, false);
  assert.ok(result.missing.includes("webgl2"));
});

test("boot: capability check fails without rAF", () => {
  const mod = loadBoot();
  const env = mockEnv(true);
  delete env.window.requestAnimationFrame;
  delete env.requestAnimationFrame;
  const result = mod.checkCapabilities(env);
  assert.strictEqual(result.supported, false);
  assert.ok(result.missing.includes("requestAnimationFrame"));
});

test("boot: capability check fails without a document", () => {
  const mod = loadBoot();
  const env = { window: { WebGL2RenderingContext: function W() {} }, navigator: {} };
  const result = mod.checkCapabilities(env);
  assert.strictEqual(result.supported, false);
});

test("boot: unsupported environment shows the unsupported screen", () => {
  const mod = loadBoot();
  let unsupported = null;
  const boot = mod.createBoot(mockEnv(false), {
    onUnsupported: (s) => { unsupported = s; },
  });
  const result = boot.check();
  assert.strictEqual(result.supported, false);
  assert.strictEqual(boot.state.phase, "unsupported");
  assert.ok(boot.state.message.length > 0);
  assert.strictEqual(boot.state.title, mod.DEFAULTS.unsupportedTitle);
  assert.ok(unsupported, "onUnsupported callback fired");
  // Rendering the screen fills the elements.
  assert.strictEqual(boot.renderUnsupported(boot.env), true);
  assert.strictEqual(boot.env.elements["boot-title"].textContent, mod.DEFAULTS.unsupportedTitle);
  assert.ok(boot.env.elements["boot-message"].textContent.includes("WebGL"));
});

test("boot: renderUnsupported is a no-op when supported", () => {
  const mod = loadBoot();
  const boot = mod.createBoot(mockEnv(true));
  boot.check();
  assert.strictEqual(boot.renderUnsupported(boot.env), false);
});

test("boot: supported environment runs through loading to ready", () => {
  const mod = loadBoot();
  let ready = null;
  const boot = mod.createBoot(mockEnv(true), {
    onReady: (s) => { ready = s; },
  });
  boot.check();
  assert.strictEqual(boot.state.phase, "loading");
  // run() completes loading synchronously (asset-free, delay 0).
  const final = boot.run();
  assert.strictEqual(final.phase, "ready");
  assert.strictEqual(final.finished, true);
  assert.ok(ready, "onReady fired");
});

test("boot: loading completes without network access", () => {
  const mod = loadBoot();
  const boot = mod.createBoot(mockEnv(true));
  boot.check();
  // No fetch/XHR anywhere in the flow; run() must still finish.
  assert.doesNotThrow(() => boot.run());
  assert.strictEqual(boot.state.phase, "ready");
});

test("boot: loading tick respects the minimum frame count", () => {
  const mod = loadBoot();
  const boot = mod.createBoot(mockEnv(true), {
    params: { loadingMinFrames: 3 },
  });
  boot.check();
  assert.strictEqual(boot.tick(0), false, "first tick not done");
  assert.strictEqual(boot.tick(0), false, "second tick not done");
  assert.strictEqual(boot.tick(0), true, "third tick completes");
  assert.strictEqual(boot.state.phase, "ready");
});

test("boot: loading tick respects the delay", () => {
  const mod = loadBoot();
  const boot = mod.createBoot(mockEnv(true), {
    params: { loadingMinFrames: 1, loadingDelay: 500 },
  });
  boot.check();
  assert.strictEqual(boot.tick(100), false, "delay not elapsed");
  assert.strictEqual(boot.tick(400), false, "delay not elapsed");
  assert.strictEqual(boot.tick(600), true, "delay elapsed");
  assert.strictEqual(boot.state.phase, "ready");
});

test("boot: loading renders a loading message while loading", () => {
  const mod = loadBoot();
  const boot = mod.createBoot(mockEnv(true));
  boot.check();
  assert.strictEqual(boot.renderLoading(boot.env), true);
  assert.strictEqual(boot.env.elements["boot-loading"].textContent, "Loading Drive America...");
  // Once ready, loading rendering stops.
  boot.finishLoading();
  assert.strictEqual(boot.renderLoading(boot.env), false);
});

test("boot: tick after ready stays finished", () => {
  const mod = loadBoot();
  const boot = mod.createBoot(mockEnv(true));
  boot.run();
  assert.strictEqual(boot.tick(0), true);
  assert.strictEqual(boot.tick(0), true);
  assert.strictEqual(boot.state.phase, "ready");
});

test("boot: unsupported flow is terminal", () => {
  const mod = loadBoot();
  const boot = mod.createBoot(mockEnv(false));
  boot.check();
  assert.strictEqual(boot.tick(0), false);
  assert.strictEqual(boot.finishLoading(), false);
  assert.strictEqual(boot.state.phase, "unsupported");
  assert.strictEqual(boot.state.finished, false);
});

test("boot: capability check is deterministic", () => {
  const mod = loadBoot();
  const a = mod.checkCapabilities(mockEnv(true));
  const b = mod.checkCapabilities(mockEnv(true));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
  const c = mod.checkCapabilities(mockEnv(false));
  assert.strictEqual(c.supported, false);
});
