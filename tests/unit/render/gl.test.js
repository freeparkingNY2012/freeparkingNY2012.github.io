"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadGL() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "gl.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "gl.js" });
  return DA.renderGL;
}

function stubGL(extensionSet, params) {
  const exts = new Set(extensionSet || []);
  return {
    VERSION: 0x1f02, RENDERER: 0x1f01, VENDOR: 0x1f00,
    MAX_TEXTURE_SIZE: 0x0d33, MAX_VERTEX_UNIFORM_VECTORS: 0x8dfb,
    MAX_FRAGMENT_UNIFORM_VECTORS: 0x8dfc, MAX_VARYING_VECTORS: 0x8dfd,
    MAX_RENDERBUFFER_SIZE: 0x84e8,
    getExtension(name) { return exts.has(name) ? {} : null; },
    getParameter(p) { return params[p] !== undefined ? params[p] : 4096; },
  };
}

test("gl: capability detection reports extension availability", () => {
  const mod = loadGL();
  const gl = stubGL(["EXT_color_buffer_float", "EXT_texture_filter_anisotropic"]);
  const caps = mod.detectCapabilities(gl);
  assert.strictEqual(caps.extensions.EXT_color_buffer_float, true);
  assert.strictEqual(caps.extensions.EXT_texture_filter_anisotropic, true);
  assert.strictEqual(caps.extensions.EXT_frag_depth, false);
  assert.strictEqual(caps.features.floatRenderTargets, true);
  assert.strictEqual(caps.features.anisotropicFiltering, true);
  assert.strictEqual(caps.features.fragDepth, false);
});

test("gl: core WebGL2 features are always available", () => {
  const mod = loadGL();
  const caps = mod.detectCapabilities(stubGL());
  assert.strictEqual(caps.features.instancing, true);
  assert.strictEqual(caps.features.vaos, true);
  assert.strictEqual(caps.features.ubos, true);
});

test("gl: capability detection survives a throwing context", () => {
  const mod = loadGL();
  const gl = {
    getExtension() { return null; },
    getParameter() { throw new Error("boom"); },
  };
  const caps = mod.detectCapabilities(gl);
  assert.strictEqual(caps.maxTextureSize, null);
  assert.strictEqual(caps.extensions.EXT_color_buffer_float, false);
});

test("gl: context creation fails gracefully without a document", () => {
  const mod = loadGL();
  const res = mod.createContext("#canvas");
  assert.strictEqual(res.ok, false);
  assert.ok(res.reason);
});

test("gl: context creation fails gracefully with a missing canvas", () => {
  const mod = loadGL();
  // Simulate a document whose querySelector returns nothing.
  const sandboxGlobals = { document: { querySelector: () => null } };
  const DA = {};
  const sandbox = Object.assign({ DA, Math, console }, sandboxGlobals);
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "gl.js"), "utf8"), sandbox);
  const res = DA.renderGL.createContext("#missing");
  assert.strictEqual(res.ok, false);
  assert.ok(/canvas not found/.test(res.reason));
});
