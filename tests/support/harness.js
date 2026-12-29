// Drive America — headless test harness: a strict-enough WebGL2 + DOM stub to
// boot and drive the real bundled artifact in Node. This is what keeps the
// "grey screen at the live URL" class of regression out of the gate: it runs the
// shipped index.html, presses the throttle, and requires the renderer to
// compile programs, upload geometry, and emit draw calls.
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

// ---------------------------------------------------------------- WebGL2 stub
function makeGL(opts) {
  const o = opts || {};
  let nextId = 1;
  const gl = {
    canvas: o.canvas || { width: 1280, height: 720, style: {} },
    __stats: {
      drawCalls: 0, triangles: 0, programs: 0, shadersCompiled: 0, buffers: 0,
      vaos: 0, textures: 0, bufferBytes: 0, uniformWarnings: [], glslIssues: [],
      nanValues: 0, stateChanges: 0,
    },
  };

  // Enum constants (values only need to be unique).
  const ENUMS = [
    "DEPTH_TEST", "CULL_FACE", "BLEND", "POLYGON_OFFSET_FILL", "SCISSOR_TEST",
    "LEQUAL", "LESS", "ALWAYS", "BACK", "FRONT", "CCW", "CW",
    "TRIANGLES", "LINES", "LINE_STRIP", "POINTS",
    "UNSIGNED_SHORT", "UNSIGNED_INT", "FLOAT", "UINT", "INT",
    "ARRAY_BUFFER", "ELEMENT_ARRAY_BUFFER", "STATIC_DRAW", "DYNAMIC_DRAW", "STREAM_DRAW",
    "VERTEX_SHADER", "FRAGMENT_SHADER", "COMPILE_STATUS", "LINK_STATUS", "VALIDATE_STATUS",
    "ACTIVE_UNIFORMS", "ACTIVE_ATTRIBUTES", "COLOR_BUFFER_BIT", "DEPTH_BUFFER_BIT",
    "SRC_ALPHA", "ONE_MINUS_SRC_ALPHA", "ONE",
    "VERSION", "RENDERER", "VENDOR", "MAX_TEXTURE_SIZE", "MAX_VERTEX_UNIFORM_VECTORS",
    "MAX_FRAGMENT_UNIFORM_VECTORS", "MAX_VARYING_VECTORS", "MAX_RENDERBUFFER_SIZE",
    "MAX_TEXTURE_IMAGE_UNITS", "MAX_VERTEX_TEXTURE_IMAGE_UNITS", "MAX_COMBINED_TEXTURE_IMAGE_UNITS",
    "TEXTURE_2D", "TEXTURE0", "FRAMEBUFFER", "RENDERBUFFER", "COLOR_ATTACHMENT0",
    "DEPTH_ATTACHMENT", "DEPTH_COMPONENT", "DEPTH24_STENCIL8", "FRAMEBUFFER_COMPLETE",
    "TEXTURE_MIN_FILTER", "TEXTURE_MAG_FILTER", "LINEAR", "NEAREST",
    "TEXTURE_WRAP_S", "TEXTURE_WRAP_T", "CLAMP_TO_EDGE", "REPEAT",
    "RGBA", "RGB", "RED", "UNSIGNED_BYTE", "HALF_FLOAT", "FLOAT_32_UNSIGNED_INT_24_8_DEPRECATED",
  ];
  for (let i = 0; i < ENUMS.length; i++) gl[ENUMS[i]] = 1000 + i;

  const state = {
    bindings: {}, programs: new Map(), currentProgram: null,
    depthMask: true, clear: [0, 0, 0, 1], viewport: [0, 0, 0, 0], enabled: {},
    frontFace: null, cullFace: null,
  };
  gl.__state = state;
  gl.__programSource = (p) => {
    const vs = p && p.shaders ? p.shaders.find((sh) => sh.type === gl.VERTEX_SHADER) : null;
    const fs2 = p && p.shaders ? p.shaders.find((sh) => sh.type === gl.FRAGMENT_SHADER) : null;
    return { vs: vs ? vs.source : "", fs: fs2 ? fs2.source : "" };
  };

  function checkFinite(label, values) {
    if (!values) return;
    const len = values.length || 0;
    for (let i = 0; i < len; i++) {
      const v = values[i];
      if (typeof v === "number" && !Number.isFinite(v)) {
        gl.__stats.nanValues++;
        if (gl.__stats.nanValues < 12) {
          gl.__stats.uniformWarnings.push("non-finite value passed to " + label + " at index " + i);
        }
        return;
      }
    }
  }

  // ---- GLSL lint (ES 1.00 and ES 3.00 with explicit locations) ----------
  const DECL_RE = /\b(attribute|varying|uniform|in|out)\s+(?:layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*)?(lowp |mediump |highp )?(\w+)\s+([A-Za-z_]\w*)\s*(\[\s*\d+\s*\])?\s*;/g;
  function parseDecls(src, stage) {
    const out = { attribute: [], varying: [], uniform: [], locations: {}, outputs: [] };
    let m;
    DECL_RE.lastIndex = 0;
    while ((m = DECL_RE.exec(src))) {
      const kind = m[1], loc = m[2], type = m[4], name = m[5];
      if (kind === "uniform") { out.uniform.push(name); continue; }
      if (kind === "attribute") { out.attribute.push(name); if (loc) out.locations[name] = +loc; continue; }
      if (kind === "varying") { out.varying.push(name); continue; }
      if (kind === "in") {
        if (stage === "vs") { out.attribute.push(name); if (loc) out.locations[name] = +loc; }
        else out.varying.push(name);
        continue;
      }
      if (kind === "out") {
        if (stage === "vs") out.varying.push(name);
        else out.outputs.push(name);
      }
    }
    return out;
  }
  function balanced(src, label) {
    const pairs = { "}": "{", ")": "(", "]": "[" };
    const stack = [];
    let inLine = false, inBlock = false, str = null;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i], nx = src[i + 1];
      if (inLine) { if (ch === "\n") inLine = false; continue; }
      if (inBlock) { if (ch === "*" && nx === "/") { inBlock = false; i++; } continue; }
      if (str) { if (ch === str) str = null; continue; }
      if (ch === "/" && nx === "/") { inLine = true; i++; continue; }
      if (ch === "/" && nx === "*") { inBlock = true; i++; continue; }
      if (ch === '"' || ch === "'") { str = ch; continue; }
      if (ch === "{" || ch === "(" || ch === "[") stack.push(ch);
      else if (pairs[ch]) {
        if (stack.pop() !== pairs[ch]) { gl.__stats.glslIssues.push(label + ": unbalanced " + ch + " at offset " + i); return; }
      }
    }
    if (stack.length) gl.__stats.glslIssues.push(label + ": " + stack.length + " unclosed bracket(s)");
  }
  function lintProgram(vs, fs2) {
    const label = "program#" + gl.__stats.programs;
    balanced(vs, label + " vs");
    balanced(fs2, label + " fs");
    if (!/void\s+main\s*\(/.test(vs)) gl.__stats.glslIssues.push(label + ": vertex shader has no main()");
    if (!/void\s+main\s*\(/.test(fs2)) gl.__stats.glslIssues.push(label + ": fragment shader has no main()");
    if (!/precision\s+\w+\s+float/.test(fs2)) gl.__stats.glslIssues.push(label + ": fragment shader missing float precision qualifier");
    const versioned = /^\s*#version\s+300\s+es\s*\n/.test(vs) && /^\s*#version\s+300\s+es\s*\n/.test(fs2);
    if (versioned) {
      if (!/\bout\s+\w+\s+\w+\s*;/.test(fs2)) gl.__stats.glslIssues.push(label + ": GLSL3 fragment shader declares no output");
      if (/gl_FragColor|gl_Position\s*=\s*[^;]*;[\s\S]*gl_FragColor/.test(fs2)) gl.__stats.glslIssues.push(label + ": GLSL3 shader uses removed builtins");
    } else {
      if (!/gl_FragColor\s*=/.test(fs2)) gl.__stats.glslIssues.push(label + ": fragment shader writes nothing (ES1: gl_FragColor)");
    }
    const v = parseDecls(vs, "vs"), f = parseDecls(fs2, "fs");
    for (const name of v.varying) {
      if (f.varying.indexOf(name) < 0) gl.__stats.glslIssues.push(label + ": varying " + name + " declared in VS but not FS");
    }
    for (const name of f.varying) {
      if (v.varying.indexOf(name) < 0) gl.__stats.glslIssues.push(label + ": varying " + name + " declared in FS but not VS");
    }
    for (const name of f.attribute) {
      if (v.attribute.indexOf(name) < 0) gl.__stats.glslIssues.push(label + ": attribute " + name + " declared in FS (invalid)");
    }
    return {
      uniforms: new Set(v.uniform.concat(f.uniform)),
      attributes: new Set(v.attribute),
      locations: v.locations,
    };
  }

  // ---- shader / program objects -----------------------------------------
  gl.createShader = (type) => ({ __shader: nextId++, type, source: "" });
  gl.shaderSource = (sh, src) => {
    if (!sh) throw new Error("shaderSource: null shader");
    if (typeof src !== "string" || src.length === 0) throw new Error("shaderSource: empty source");
    sh.source = src;
  };
  gl.compileShader = (sh) => {
    if (!sh || !sh.source) throw new Error("compileShader: no source");
    balanced(sh.source, "shader");
    sh.compiled = true;
    gl.__stats.shadersCompiled++;
    return true;
  };
  gl.getShaderParameter = (sh, p) => (p === gl.COMPILE_STATUS ? !!(sh && sh.compiled) : true);
  gl.getShaderInfoLog = () => "";
  gl.deleteShader = () => {};
  gl.createProgram = () => ({ __program: nextId++, shaders: [], linked: false, decls: null, names: new Set() });
  gl.attachShader = (p, sh) => { p.shaders.push(sh); };
  gl.linkProgram = (p) => {
    const vs = p.shaders.find((s) => s.type === gl.VERTEX_SHADER);
    const fs2 = p.shaders.find((s) => s.type === gl.FRAGMENT_SHADER);
    if (!vs || !fs2) throw new Error("linkProgram: missing vertex or fragment shader");
    if (!vs.compiled || !fs2.compiled) throw new Error("linkProgram: shader not compiled");
    p.decls = lintProgram(vs.source, fs2.source);
    p.linked = true;
    gl.__stats.programs++;
    state.programs.set(p, true);
    return true;
  };
  gl.getProgramParameter = (p, what) => {
    if (what === gl.LINK_STATUS) return !!(p && p.linked);
    if (what === gl.ACTIVE_UNIFORMS) return p && p.decls ? p.decls.uniforms.size : 0;
    if (what === gl.ACTIVE_ATTRIBUTES) return p && p.decls ? p.decls.attributes.size : 0;
    return 1;
  };
  gl.getProgramInfoLog = () => "";
  gl.deleteProgram = (p) => { state.programs.delete(p); };
  gl.getActiveUniform = (p, i) => {
    const names = p && p.decls ? Array.from(p.decls.uniforms) : [];
    return names[i] ? { name: names[i], size: 1, type: gl.FLOAT } : null;
  };
  gl.getActiveAttrib = (p, i) => {
    const names = p && p.decls ? Array.from(p.decls.attributes) : [];
    return names[i] ? { name: names[i], size: 1, type: gl.FLOAT } : null;
  };
  gl.getAttribLocation = (p, name) => {
    if (!p || !p.decls || !p.decls.attributes.has(name)) return -1;
    return p.decls.locations && p.decls.locations[name] !== undefined ? p.decls.locations[name] : 0;
  };
  gl.getUniformLocation = (p, name) => {
    if (!p) return null;
    if (p.decls && !p.decls.uniforms.has(name)) {
      gl.__stats.uniformWarnings.push("uniform '" + name + "' is not declared in the linked program");
      return null;
    }
    return { __loc: name, program: p };
  };
  gl.useProgram = (p) => { state.currentProgram = p; };

  // ---- uniforms ----------------------------------------------------------
  function recordUniform(loc, value) {
    if (!o.trace || !loc || !loc.program) return;
    const p = loc.program;
    if (!p.__uniforms) p.__uniforms = {};
    p.__uniforms[loc.__loc] = value && value.length !== undefined ? Array.from(value) : [value];
  }
  gl.uniformMatrix4fv = (loc, transpose, value) => {
    recordUniform(loc, value && value.length !== undefined ? value : null);
    if (!loc) return;
    if (transpose !== false) throw new Error("uniformMatrix4fv: transpose must be false");
    const arr = value && value.length !== undefined ? value : null;
    if (!arr || arr.length !== 16) throw new Error("uniformMatrix4fv: expected 16 floats, got " + (arr ? arr.length : typeof value));
    checkFinite("uModel/uViewProj " + loc.__loc, arr);
  };
  gl.uniform3f = (loc, x, y, z) => { recordUniform(loc, [x, y, z]); if (!loc) return; checkFinite(loc.__loc, [x, y, z]); };
  gl.uniform2f = (loc, x, y) => { recordUniform(loc, [x, y]); if (!loc) return; checkFinite(loc.__loc, [x, y]); };
  gl.uniform1f = (loc, x) => { recordUniform(loc, [x]); if (!loc) return; checkFinite(loc.__loc, [x]); };
  gl.uniform1i = (loc, x) => { recordUniform(loc, [x]); if (!loc) return; checkFinite(loc.__loc, [x]); };
  gl.uniform3fv = (loc, v) => { recordUniform(loc, v); if (!loc) return; checkFinite(loc.__loc, v); };

  // ---- buffers / VAOs ----------------------------------------------------
  gl.createBuffer = () => ({ __buffer: nextId++, size: 0 });
  gl.deleteBuffer = () => {};
  gl.bindBuffer = (target, buf) => {
    state.bindings[target] = buf;
    if (target === gl.ELEMENT_ARRAY_BUFFER && state.currentVao) state.currentVao.indexBuffer = buf;
  };
  gl.bufferData = (target, data, usage) => {
    const b = state.bindings[target];
    if (!b) throw new Error("bufferData: no buffer bound to target " + target);
    if (data === undefined || data === null) throw new Error("bufferData: null data");
    const len = data.length !== undefined ? data.length : 0;
    if (len === 0) throw new Error("bufferData: empty buffer upload");
    checkFinite("bufferData", data);
    b.size = len;
    b.data = data;
    gl.__stats.buffers++;
    gl.__stats.bufferBytes += len * 4;
  };
  gl.bufferSubData = (target, offset, data) => {
    const b = state.bindings[target];
    if (!b) throw new Error("bufferSubData: no buffer bound");
    if (!data || !data.length) throw new Error("bufferSubData: empty data");
    checkFinite("bufferSubData", data);
  };
  gl.createVertexArray = () => ({ __vao: nextId++, attribs: {}, indexBuffer: null });
  gl.deleteVertexArray = () => {};
  gl.bindVertexArray = (vao) => { state.currentVao = vao; gl.__stats.vaos++; };
  gl.enableVertexAttribArray = (index) => {
    const vao = state.currentVao;
    if (!vao) throw new Error("enableVertexAttribArray called with no VAO bound");
    if (!(index >= 0)) throw new Error("enableVertexAttribArray: invalid index " + index);
    vao.attribs[index] = vao.attribs[index] || {};
  };
  gl.vertexAttribPointer = (index, size, type, normalized, stride, offset) => {
    if (size === 0) throw new Error("vertexAttribPointer: size must be > 0");
    const vao = state.currentVao;
    if (!vao) throw new Error("vertexAttribPointer called with no VAO bound");
    if ([1, 2, 3, 4].indexOf(size) < 0) throw new Error("vertexAttribPointer: invalid size " + size);
    if (stride === undefined || offset === undefined) throw new Error("vertexAttribPointer: missing stride/offset");
    vao.attribs[index] = { size, type, stride, offset, buffer: state.bindings[gl.ARRAY_BUFFER] || null };
  };
  gl.vertexAttribDivisor = (index, divisor) => {
    const vao = state.currentVao;
    if (vao && vao.attribs[index]) vao.attribs[index].divisor = divisor;
  };

  function countTriangles(mode, count) {
    if (mode === gl.TRIANGLES) return count / 3;
    if (mode === gl.LINE_STRIP || mode === gl.LINES) return 0;
    return 0;
  }
  function assertDrawable(kind) {
    const vao = state.currentVao;
    if (!vao) throw new Error(kind + ": no VAO bound");
    if (!Object.keys(vao.attribs).length) throw new Error(kind + ": VAO has no enabled attributes");
    if (!state.currentProgram) throw new Error(kind + ": no program bound");
    if (!state.currentProgram.linked) throw new Error(kind + ": program not linked");
  }
  function emitTrace(kind, mode, count, type, offset, instances) {
    if (!o.trace || !state.currentProgram) return;
    const vs = state.currentProgram.shaders.find((sh) => sh.type === gl.VERTEX_SHADER);
    const fs2 = state.currentProgram.shaders.find((sh) => sh.type === gl.FRAGMENT_SHADER);
    o.trace({
      gl, kind, mode, count, type, offset, instances,
      program: state.currentProgram,
      // Snapshot: the uniform map is mutated in place across frames, and a
      // trace consumer that rasterizes later must see the values at draw time.
      uniforms: Object.assign({}, state.currentProgram.__uniforms),
      vs: vs ? vs.source : "", fs: fs2 ? fs2.source : "",
      vao: state.currentVao,
      attribs: state.currentVao ? state.currentVao.attribs : {},
      indexBuffer: state.currentVao ? state.currentVao.indexBuffer : null,
      viewport: state.viewport.slice(), clearColor: state.clear.slice(),
      depthTest: !!state.enabled[gl.DEPTH_TEST], depthMask: state.depthMask,
      cull: !!state.enabled[gl.CULL_FACE], blend: !!state.enabled[gl.BLEND],
      frontFace: state.frontFace, cullFace: state.cullFace,
    });
  }
  gl.drawElements = (mode, count, type, offset) => {
    assertDrawable("drawElements");
    emitTrace("drawElements", mode, count, type, offset, 1);
    if (!(count > 0)) throw new Error("drawElements: count must be > 0");
    if (type !== gl.UNSIGNED_SHORT && type !== gl.UNSIGNED_INT) throw new Error("drawElements: invalid index type");
    gl.__stats.drawCalls++;
    gl.__stats.triangles += countTriangles(mode, count);
  };
  gl.drawArrays = (mode, first, count) => {
    assertDrawable("drawArrays");
    if (!(count > 0)) throw new Error("drawArrays: count must be > 0");
    gl.__stats.drawCalls++;
    gl.__stats.triangles += countTriangles(mode, count);
  };
  gl.drawElementsInstanced = (mode, count, type, offset, instanceCount) => {
    emitTrace("drawElementsInstanced", mode, count, type, offset, instanceCount);
    const vaoInst = state.currentVao;
    if (vaoInst) {
      const divisors = Object.keys(vaoInst.attribs).map((k) => vaoInst.attribs[k].divisor || 0);
      if (!divisors.some((d) => d > 0)) gl.__stats.uniformWarnings.push("drawElementsInstanced with no instanced (divisor>0) attributes");
    }
    assertDrawable("drawElementsInstanced");
    if (!(instanceCount > 0)) throw new Error("drawElementsInstanced: instanceCount must be > 0");
    gl.__stats.drawCalls++;
    gl.__stats.triangles += countTriangles(mode, count) * instanceCount;
  };
  gl.drawArraysInstanced = (mode, first, count, instanceCount) => {
    assertDrawable("drawArraysInstanced");
    gl.__stats.drawCalls++;
    gl.__stats.triangles += countTriangles(mode, count) * instanceCount;
  };

  // ---- state -------------------------------------------------------------
  gl.enable = (cap) => { state.enabled[cap] = true; gl.__stats.stateChanges++; };
  gl.disable = (cap) => { state.enabled[cap] = false; gl.__stats.stateChanges++; };
  gl.isEnabled = (cap) => !!state.enabled[cap];
  gl.depthFunc = () => {};
  gl.depthMask = (v) => { state.depthMask = v; };
  gl.colorMask = () => {};
  gl.cullFace = (m) => { state.cullFace = m; };
  gl.frontFace = (w) => { state.frontFace = w; };
  gl.blendFunc = () => {};
  gl.blendFuncSeparate = () => {};
  gl.polygonOffset = (a, b) => { checkFinite("polygonOffset", [a, b]); };
  gl.lineWidth = () => {};
  gl.clearColor = (r, g, b, a) => {
    checkFinite("clearColor", [r, g, b, a]);
    for (const v of [r, g, b, a]) if (v < 0 || v > 1) throw new Error("clearColor out of range: " + v);
    state.clear = [r, g, b, a];
  };
  gl.clearDepth = () => {};
  gl.clear = (mask) => { if (o.trace) o.trace({ kind: "clear", mask, clearColor: state.clear.slice(), viewport: state.viewport.slice(), label: "clear" }); gl.__stats.clears = (gl.__stats.clears || 0) + 1; void mask; };
  gl.viewport = (x, y, w, h) => {
    if (!(w > 0 && h > 0)) throw new Error("viewport: zero-size drawing buffer " + w + "x" + h);
    state.viewport = [x, y, w, h];
  };
  gl.getParameter = (p) => {
    if (p === gl.VERSION) return "WebGL 2.0 (Arena Stub)";
    if (p === gl.RENDERER) return "Arena Headless GL2";
    if (p === gl.VENDOR) return "Arena";
    if (p === gl.MAX_TEXTURE_SIZE) return 8192;
    if (p === gl.MAX_VERTEX_UNIFORM_VECTORS) return 256;
    if (p === gl.MAX_FRAGMENT_UNIFORM_VECTORS) return 224;
    if (p === gl.MAX_VARYING_VECTORS) return 15;
    if (p === gl.MAX_RENDERBUFFER_SIZE) return 8192;
    if (p === gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) return 32;
    return 4096;
  };
  gl.getExtension = (name) => (o.extensions && o.extensions[name] ? {} : null);
  gl.getSupportedExtensions = () => Object.keys(o.extensions || {});

  // ---- textures / fb (minimal) ------------------------------------------
  gl.createTexture = () => ({ __texture: nextId++ });
  gl.deleteTexture = () => {};
  gl.bindTexture = (target, tex) => { state.bindings[target] = tex; };
  gl.texImage2D = (target, level, internal, w, h, border, format, type, data) => {
    if (typeof w !== "number") throw new Error("texImage2D: expected width/height form");
    gl.__stats.textures++;
  };
  gl.texParameteri = () => {};
  gl.generateMipmap = () => {};
  gl.activeTexture = () => {};
  gl.uniform1iv = (loc, v) => { if (loc) checkFinite(loc.__loc, v); };
  gl.createFramebuffer = () => ({ __fbo: nextId++ });
  gl.deleteFramebuffer = () => {};
  gl.bindFramebuffer = (target, fbo) => { state.bindings[target] = fbo; };
  gl.framebufferTexture2D = () => {};
  gl.checkFramebufferStatus = () => gl.FRAMEBUFFER_COMPLETE;
  gl.createRenderbuffer = () => ({ __rbo: nextId++ });
  gl.deleteRenderbuffer = () => {};
  gl.bindRenderbuffer = () => {};
  gl.renderbufferStorage = () => {};
  gl.framebufferRenderbuffer = () => {};
  gl.flush = () => {};
  gl.finish = () => {};
  gl.getError = () => 0;
  gl.isContextLost = () => false;

  gl.__state = state;
  return gl;
}

// ------------------------------------------------------------------- DOM stub
function makeElement(tag, doc, elOpts) {
  const o = elOpts || {};
  const el = {
    tagName: String(tag).toUpperCase(),
    id: "", className: "", textContent: "", innerHTML: "",
    style: {}, dataset: {}, children: [], parentNode: null,
    attrs: {}, listeners: {},
    classList: {
      _set: new Set(),
      add(...c) { c.forEach((x) => this._set.add(x)); },
      remove(...c) { c.forEach((x) => this._set.delete(x)); },
      toggle(c, on) { if (on === undefined) { this._set.has(c) ? this._set.delete(c) : this._set.add(c); } else if (on) this._set.add(c); else this._set.delete(c); },
      contains(c) { return this._set.has(c); },
    },
    appendChild(child) { child.parentNode = el; el.children.push(child); doc && doc.__register(child); return child; },
    removeChild(child) { const i = el.children.indexOf(child); if (i >= 0) el.children.splice(i, 1); child.parentNode = null; return child; },
    insertBefore(child) { return el.appendChild(child); },
    setAttribute(k, v) { el.attrs[k] = String(v); if (k === "id") el.id = String(v); },
    getAttribute(k) { return el.attrs[k] !== undefined ? el.attrs[k] : null; },
    removeAttribute(k) { delete el.attrs[k]; },
    addEventListener(type, fn) { (el.listeners[type] = el.listeners[type] || []).push(fn); },
    removeEventListener(type, fn) { const l = el.listeners[type] || []; const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); },
    dispatchEvent_(type, ev) { (el.listeners[type] || []).slice().forEach((fn) => fn(Object.assign({ type, preventDefault() {}, stopPropagation() {} }, ev || {}))); },
    getBoundingClientRect() { return { left: 0, top: 0, right: el.__w || 1280, bottom: el.__h || 720, width: el.__w || 1280, height: el.__h || 720 }; },
    querySelector(sel) { return doc ? doc.querySelector(sel) : null; },
    querySelectorAll(sel) { return doc ? doc.querySelectorAll(sel) : []; },
    focus() {},
    blur() {},
    click() { el.dispatchEvent_("click", {}); },
    getContext(kind, attrs) {
      if (kind === "webgl2" && !el.__noWebGL2) {
        if (!el.__gl) {
          el.__gl = o.glFactory ? o.glFactory(el) : makeGL(Object.assign({ canvas: el }, el.__glOpts || o.glOpts || {}));
        }
        return el.__gl;
      }
      if (kind === "2d" && !el.__no2d) return make2D(el);
      return null;
    },
    toDataURL() { return "data:image/png;base64,"; },
    width: 1280,
    height: 720,
  };
  Object.defineProperty(el, "__w", { value: 1280, writable: true });
  Object.defineProperty(el, "__h", { value: 720, writable: true });
  return el;
}

// Canvas2D stub: records what the HUD/minimap painted so tests can assert it.
function make2D(canvas) {
  const calls = [];
  const rec = (name) => (...args) => { calls.push([name, args]); };
  const ctx = {
    canvas, calls,
    save: rec("save"), restore: rec("restore"), beginPath: rec("beginPath"), closePath: rec("closePath"),
    moveTo: rec("moveTo"), lineTo: rec("lineTo"), arc: rec("arc"), rect: rec("rect"), roundRect: rec("roundRect"),
    ellipse: rec("ellipse"), clip: rec("clip"), closePath: rec("closePath"),
    quadraticCurveTo: rec("quadraticCurveTo"), bezierCurveTo: rec("bezierCurveTo"), arcTo: rec("arcTo"),
    fill: rec("fill"), stroke: rec("stroke"), fillRect: rec("fillRect"),
    strokeRect: rec("strokeRect"), clearRect: rec("clearRect"), fillText: rec("fillText"),
    strokeText: rec("strokeText"), translate: rec("translate"), rotate: rec("rotate"), scale: rec("scale"),
    setTransform: rec("setTransform"), transform: rec("transform"), setLineDash: rec("setLineDash"),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createPattern: () => null,
    drawImage: rec("drawImage"),
    measureText: (t) => ({ width: String(t).length * 6 }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h }),
    putImageData: rec("putImageData"),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h }),
    isPointInPath: () => false,
    strokeStyle2: null,
    globalAlpha: 1, fillStyle: "#000", strokeStyle: "#000", lineWidth: 1, font: "10px sans-serif",
    textAlign: "left", textBaseline: "alphabetic", lineCap: "butt", lineJoin: "miter", globalCompositeOperation: "source-over",
    filter: "none", shadowBlur: 0, shadowColor: "transparent", miterLimit: 10, imageSmoothingEnabled: true,
  };
  return ctx;
}

function makeDOM(opts) {
  const o = opts || {};
  const byId = new Map();
  const doc = {
    readyState: "complete",
    documentElement: { style: {}, classList: { add() {}, remove() {}, contains() { return false; } } },
    body: null,
    listeners: {},
    createElement(tag) {
      const el = makeElement(tag, doc, o);
      if (String(tag).toLowerCase() === "canvas") {
        el.__noWebGL2 = !!o.noWebGL2;
        el.__no2d = false;
        el.__glOpts = o.glOptions || {};
      }
      return el;
    },
    createElementNS(ns, tag) { return doc.createElement(tag); },
    createTextNode(t) { const el = makeElement("#text", doc, o); el.textContent = String(t); return el; },
    __register(el) { if (el.id) byId.set(el.id, el); },
    getElementById(id) { return byId.get(id) || null; },
    querySelector(sel) {
      if (sel && sel[0] === "#") return doc.getElementById(sel.slice(1));
      return null;
    },
    querySelectorAll() { return []; },
    addEventListener(type, fn) { (doc.listeners[type] = doc.listeners[type] || []).push(fn); },
    removeEventListener(type, fn) { const l = doc.listeners[type] || []; const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); },
    dispatchEvent_(type, ev) { (doc.listeners[type] || []).slice().forEach((fn) => fn(Object.assign({ type, preventDefault() {} }, ev || {}))); },
    hidden: false,
    visibilityState: "visible",
  };
  doc.body = makeElement("body", doc, o);

  // Pre-register the artifact's DOM shell.
  const root = makeElement("div", doc, o);
  root.id = "da-root";
  doc.__register(root);
  doc.body.appendChild(root);
  const canvas = makeElement("canvas", doc, o);
  canvas.id = "da-canvas";
  canvas.__noWebGL2 = !!o.noWebGL2;
  canvas.__glOpts = o.glOptions || {};
  doc.__register(canvas);
  root.appendChild(canvas);

  if (o.ids) for (const id of o.ids) { const el = makeElement("div", doc, o); el.id = id; doc.__register(el); root.appendChild(el); }
  return doc;
}

// ------------------------------------------------------------- window + clock
function makeWindow(doc, opts) {
  const o = opts || {};
  const listeners = {};
  const rafQueue = [];
  let now = o.startNow || 0;
  const store = new Map();
  const win = {
    document: doc,
    innerWidth: o.innerWidth || 1280,
    innerHeight: o.innerHeight || 720,
    devicePixelRatio: o.dpr || 1,
    listeners,
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(type === "keydown" || type === "keyup" ? fn : fn); },
    removeEventListener(type, fn) { const l = listeners[type] || []; const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); },
    dispatch(type, ev) {
      (listeners[type] || []).slice().forEach((fn) => fn(Object.assign({ type, preventDefault() {}, code: ev && ev.code, key: ev && ev.key }, ev || {})));
      doc.dispatchEvent_(type, ev);
    },
    requestAnimationFrame(fn) { rafQueue.push(fn); return rafQueue.length; },
    cancelAnimationFrame() {},
    setTimeout(fn, ms) { return { fn, at: now + (ms || 0) }; },
    clearTimeout() {},
    setInterval() { return 0; },
    clearInterval() {},
    performance: { now: () => now },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
      key: (i) => Array.from(store.keys())[i] || null,
      get length() { return store.size; },
    },
    navigator: {
      userAgent: o.userAgent || "Mozilla/5.0 (Arena headless)",
      getGamepads: o.gamepads ? () => o.gamepads : () => [],
      maxTouchPoints: o.maxTouchPoints || 0,
      platform: o.platform || "Linux x86_64",
    },
    __store: store,
    __raf: rafQueue,
    __now: () => now,
    __advance(ms) { now += ms; },
    __listeners: listeners,
    WebGL2RenderingContext: o.noWebGL2 ? undefined : function WebGL2RenderingContext() {},
    AudioContext: o.noAudio ? undefined : makeAudioContext(),
    console,
  };
  win.window = win;
  win.self = win;
  win.top = win;
  return win;
}

function makeAudioContext() {
  const node = () => ({
    connect: () => node(), disconnect() {}, start() {}, stop() {},
    gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} },
    frequency: { value: 440, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
    Q: { value: 1 }, detune: { value: 0 }, type: "sine",
    threshold: { value: 0.5 }, knee: { value: 6 }, ratio: { value: 1 }, attack: { value: 0.01 }, release: { value: 0.1 },
    buffer: null, playbackRate: { value: 1 }, loop: false, onended: null,
  });
  class AudioContextStub {
    constructor() {
      this.currentTime = 0;
      this.sampleRate = 48000;
      this.state = "running";
      this.destination = node();
      this.listener = { positionX: { value: 0 }, positionY: { value: 0 }, positionZ: { value: 0 }, forwardX: { value: 0 }, forwardZ: { value: -1 } };
    }
    resume() { this.state = "running"; return Promise.resolve(); }
    suspend() { this.state = "suspended"; return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createGain() { return node(); }
    createOscillator() { return node(); }
    createBiquadFilter() { return node(); }
    createBufferSource() { return node(); }
    createDynamicsCompressor() { return node(); }
    createWaveShaper() { return node(); }
    createConvolver() { return node(); }
    createDelay() { const n = node(); n.delayTime = { value: 0, setValueAtTime() {} }; return n; }
    createStereoPanner() { const n = node(); n.pan = { value: 0, setValueAtTime() {} }; return n; }
    createPanner() { const n = node(); n.setPosition = () => {}; n.positionX = { value: 0 }; return n; }
    createAnalyser() { const n = node(); n.fftSize = 2048; n.getByteFrequencyData = (a) => a.fill(10); n.frequencyBinCount = 1024; return n; }
    createBuffer(ch, len) { return { length: len, numberOfChannels: ch, sampleRate: 48000, getChannelData: () => new Float32Array(len) }; }
    createNoiseBuffer() { return this.createBuffer(1, 4096); }
    decodeAudioData() { return Promise.resolve(this.createBuffer(1, 1024)); }
  }
  return AudioContextStub;
}

// ----------------------------------------------------------- bundle execution
function extractScript(html) {
  const out = [];
  const re = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out.join("\n;\n");
}

// Run the bundled artifact in a sandbox. Returns the handles the tests need.
function runBundle(filePath, opts) {
  const o = opts || {};
  const html = fs.readFileSync(path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath), "utf8");
  const script = extractScript(html);
  if (!script.trim()) throw new Error("no inline script found in " + filePath);
  const doc = makeDOM(o);
  const win = makeWindow(doc, o);
  const sandbox = win;
  sandbox.globalThis = sandbox;
  sandbox.self = win;
  const context = vm.createContext(sandbox, { name: "drive-america-smoke" });
  const errors = [];
  vm.runInContext(
    "try { (function () {\n" + script + "\n}).call(globalThis); } catch (e) { globalThis.__bootError = e && (e.stack || String(e)); }",
    context,
    { filename: filePath, timeout: o.timeout || 30000 }
  );
  const DA = sandbox.DA || {};
  return {
    html, script, doc, win, DA, sandbox,
    error: sandbox.__bootError || (errors[0] && String(errors[0])),
    canvas: doc.getElementById("da-canvas"),
    gl: doc.getElementById("da-canvas").__gl || (doc.getElementById("da-canvas").getContext && doc.getElementById("da-canvas").getContext("webgl2")),
  };
}

// Drive n animation frames with a fixed step, invoking queued rAF callbacks.
function pumpFrames(harness, frames, msPerFrame, opts) {
  const o = opts || {};
  const t = o.startMs === undefined ? harness.win.__now() : o.startMs;
  harness.win.__advance(t - harness.win.__now());
  const ran = [];
  for (let i = 0; i < frames; i++) {
    const queue = harness.win.__raf.splice(0, harness.win.__raf.length);
    if (!queue.length) break;
    harness.win.__advance(msPerFrame);
    const now = harness.win.__now();
    for (const fn of queue) {
      try { fn(now); ran.push(now); } catch (e) { harness.error = harness.error || (e && e.stack) || String(e); throw e; }
    }
    if (o.onFrame) o.onFrame(i, harness);
  }
  return ran.length;
}

module.exports = { makeGL, makeDOM, makeWindow, make2D, makeAudioContext, extractScript, runBundle, pumpFrames };
