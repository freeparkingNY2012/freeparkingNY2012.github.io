// DRIVE AMERICA — render/weather.js
// Lightweight screen-space weather effects: rain (falling lines with wind)
// and a darkened, wet-looking sky tint. DOM-free; driven by an update(dt)
// call and drawn as a transparent overlay in screen space. (SPEC §3.8.1.1)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.weather = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VS = `#version 300 es
  in vec2 aPos;       // screen-space position, pixels
  in float aAlpha;    // per-drop opacity
  uniform vec2 uViewport; // (width, height) in pixels
  out float vAlpha;
  void main(){
    // map pixel coords to NDC
    vec2 ndc = vec2(aPos.x / uViewport.x * 2.0 - 1.0, 1.0 - aPos.y / uViewport.y * 2.0);
    gl_Position = vec4(ndc, 0.0, 1.0);
    vAlpha = aAlpha;
  }`;

  const FS = `#version 300 es
  precision highp float;
  in float vAlpha;
  uniform vec3 uColor;
  out vec4 frag;
  void main(){ frag = vec4(uColor, vAlpha); }`;

  function createWeather(gl, renderer) {
    const prog = renderer.createProgram(gl, VS, FS);
    const loc = {
      aPos: gl.getAttribLocation(prog.program, 'aPos'),
      aAlpha: gl.getAttribLocation(prog.program, 'aAlpha'),
      uViewport: gl.getUniformLocation(prog.program, 'uViewport'),
      uColor: gl.getUniformLocation(prog.program, 'uColor'),
    };

    // Rain drops: each is a short vertical line. We store both endpoints
    // as vertices (aPos = pixel x,y; aAlpha = opacity). N drops.
    const N = 320;
    const verts = new Float32Array(N * 2 * 3); // x, y, alpha per endpoint
    const drops = new Array(N);
    let width = 800, height = 600;

    function spawnDrop(d, atTop) {
      d.x = Math.random() * width;
      d.y = atTop ? -Math.random() * height : Math.random() * height;
      d.len = 10 + Math.random() * 14;
      d.speed = 900 + Math.random() * 600; // px/s
      d.alpha = 0.25 + Math.random() * 0.5;
    }
    for (let i = 0; i < N; i++) {
      drops[i] = {};
      spawnDrop(drops[i], true);
    }
    function regenBuffer() {
      for (let i = 0; i < N; i++) {
        const d = drops[i];
        // two endpoints: top and bottom of the line
        const top = i * 6, bot = i * 6 + 3;
        verts[top] = d.x; verts[top + 1] = d.y; verts[top + 2] = d.alpha;
        verts[bot] = d.x; verts[bot + 1] = d.y + d.len; verts[bot + 2] = d.alpha;
      }
    }
    let buf = null;
    function ensureBuffer() {
      if (buf) return buf;
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
      return buf;
    }

    let state = 'clear'; // 'clear' | 'rain'
    let wind = 0.25;

    function setWeather(w) {
      state = (w === 'rain') ? 'rain' : 'clear';
    }
    function getWeather() { return state; }

    function setViewport(w, h) { width = w; height = h; }

    function update(dt) {
      if (state !== 'rain') { regenBuffer(); return; }
      dt = dt || 0;
      for (let i = 0; i < N; i++) {
        const d = drops[i];
        d.y += d.speed * dt;
        d.x += wind * d.speed * dt;
        if (d.y > height + 20 || d.x > width + 20 || d.x < -20) {
          spawnDrop(d, true);
        }
      }
      regenBuffer();
    }

    function draw() {
      if (state !== 'rain') return;
      gl.useProgram(prog.program);
      gl.uniform2f(loc.uViewport, width, height);
      gl.uniform3f(loc.uColor, 0.75, 0.82, 0.95);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const b = ensureBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 12, 0);
      gl.enableVertexAttribArray(loc.aAlpha);
      gl.vertexAttribPointer(loc.aAlpha, 1, gl.FLOAT, false, 12, 8);
      gl.drawArrays(gl.LINES, 0, N * 2);
      gl.disable(gl.BLEND);
    }

    return {
      setWeather: setWeather,
      getWeather: getWeather,
      setViewport: setViewport,
      update: update,
      draw: draw,
    };
  }

  return { createWeather: createWeather };
});
