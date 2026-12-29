"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadShader() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "shader.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "shader.js" });
  return DA.renderShader;
}

// Minimal WebGL stub for shader compilation logic.
function stubGL(failOn) {
  let id = 1;
  const shaders = new Map(), programs = new Map();
  const gl = {
    VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632,
    COMPILE_STATUS: 35713, LINK_STATUS: 35714,
    ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35720,
    createShader() { const s = { id: id++, log: "" }; shaders.set(s.id, s); return s; },
    shaderSource(s, src) { s.src = src; },
    compileShader(s) { if (failOn === "compile") s.log = "syntax error at line 3"; },
    getShaderParameter(s, p) { return failOn === "compile" ? false : true; },
    getShaderInfoLog(s) { return s.log; },
    deleteShader(s) { shaders.delete(s.id); },
    createProgram() { const p = { id: id++, uniforms: ["uColor", "uLight[0]"], attribs: ["aPos"] }; programs.set(p.id, p); return p; },
    attachShader() {},
    linkProgram(p) { if (failOn === "link") p.log = "link failure"; },
    getProgramParameter(p, param) {
      if (param === this.LINK_STATUS) return failOn === "link" ? false : true;
      if (param === this.ACTIVE_UNIFORMS) return p.uniforms.length;
      if (param === this.ACTIVE_ATTRIBUTES) return p.attribs.length;
      return 0;
    },
    getProgramInfoLog(p) { return p.log || ""; },
    getActiveUniform(p, i) { return { name: p.uniforms[i] }; },
    getActiveAttrib(p, i) { return { name: p.attribs[i] }; },
    getUniformLocation(p, name) { return { programId: p.id, name }; },
    getAttribLocation(p, name) { return p.attribs.indexOf(name); },
    deleteProgram(p) { programs.delete(p.id); },
  };
  return gl;
}

const VS = "attribute vec3 aPos; void main(){ gl_Position = vec4(aPos,1.0); }";
const FS = "precision mediump float; uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor,1.0); }";

test("shader: successful program exposes uniforms and attributes", () => {
  const mod = loadShader();
  const mgr = new mod.ShaderManager(stubGL());
  const handle = mgr.create(VS, FS);
  assert.ok(handle.program);
  assert.ok(handle.uniforms.uColor);
  assert.strictEqual(handle.attributes.aPos, 0);
  // Array uniform name is normalized.
  assert.ok(handle.uniforms["uLight"]);
});

test("shader: compile errors surface readable messages", () => {
  const mod = loadShader();
  const mgr = new mod.ShaderManager(stubGL("compile"));
  assert.throws(() => mgr.create(VS, FS), /Shader compile error: syntax error at line 3/);
});

test("shader: link errors surface readable messages", () => {
  const mod = loadShader();
  const mgr = new mod.ShaderManager(stubGL("link"));
  assert.throws(() => mgr.create(VS, FS), /Program link error: link failure/);
});

test("shader: programs are cached by source key", () => {
  const mod = loadShader();
  const mgr = new mod.ShaderManager(stubGL());
  const a = mgr.create(VS, FS);
  const b = mgr.create(VS, FS);
  assert.strictEqual(a, b, "same sources must return the same handle");
  const c = mgr.create(VS + " ", FS);
  assert.notStrictEqual(a, c, "different sources must produce different handles");
});

test("shader: dispose deletes cached programs", () => {
  const mod = loadShader();
  const gl = stubGL();
  const mgr = new mod.ShaderManager(gl);
  const handle = mgr.create(VS, FS);
  mgr.dispose();
  // A fresh create must link a new program (cache cleared).
  const again = mgr.create(VS, FS);
  assert.notStrictEqual(again.program, handle.program);
});
