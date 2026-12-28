/*
 * render/view.js — scene renderer over render/gl.js + render/meshes.js.
 *
 * Rendering model (measured, honest):
 *  - WebGL2 preferred, WebGL1 fallback (same ES 1.00 shaders).
 *  - One lit-mesh program (lambert sun + hemisphere ambient + exp2 fog +
 *    headlight cone) with modes: lit, road markings, emissive, blob shadow.
 *  - Sky dome shader: gradient, sun disc/glow, stars at night.
 *  - Terrain is a camera-following heightfield grid, flattened onto the
 *    road elevation near the road so the ribbon never clips.
 *  - Shadows are blob shadows (projected ellipses). A shadow-map pipeline
 *    is cataloged (VIS-*) and deferred with rationale: blob shadows meet
 *    the perf budget on low tiers; shadow maps are a later increment.
 *  - Cars are drawn with per-wheel matrices (spin + front steer).
 */
(function (global) {
  'use strict';
  const DA = (global.DA = global.DA || {});
  const { clamp, lerp, smoothstep } = DA.math;
  const M = DA.meshes;
  const G = DA.gl;

  const MESH_VS = [
    'attribute vec3 aPos;',
    'attribute vec3 aNormal;',
    'attribute vec3 aColor;',
    'attribute vec2 aUV;',
    'uniform mat4 uModel;',
    'uniform mat4 uVP;',
    'uniform mat3 uNormalMat;',
    'varying vec3 vColor;',
    'varying vec3 vNormal;',
    'varying vec3 vWorld;',
    'varying vec2 vUV;',
    'void main(){',
    '  vec4 wp = uModel * vec4(aPos, 1.0);',
    '  vWorld = wp.xyz;',
    '  vNormal = uNormalMat * aNormal;',
    '  vColor = aColor;',
    '  vUV = aUV;',
    '  gl_Position = uVP * wp;',
    '}',
  ].join('\n');

  const MESH_FS = [
    'precision highp float;',
    'uniform vec3 uSunDir;',
    'uniform vec3 uSunColor;',
    'uniform vec3 uAmbient;',
    'uniform vec3 uFogColor;',
    'uniform float uFogDensity;',
    'uniform vec3 uTint;',
    'uniform float uMode;',
    'uniform float uAlpha;',
    'uniform float uEmissiveBoost;',
    'uniform vec3 uHeadPos;',
    'uniform vec3 uHeadDir;',
    'uniform float uHeadOn;',
    'uniform vec3 uCamPos;',
    'uniform float uWet;',
    'varying vec3 vColor;',
    'varying vec3 vNormal;',
    'varying vec3 vWorld;',
    'varying vec2 vUV;',
    'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
    'void main(){',
    '  if (uMode > 2.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, uAlpha); return; }',
    '  vec3 base = vColor * uTint;',
    '  if (uMode > 1.5) { gl_FragColor = vec4(base * uEmissiveBoost, 1.0); return; }',
    '  if (uMode > 0.5) {',
    '    float u = vUV.x; float v = vUV.y;',
    '    float n1 = hash12(floor(vec2(u * 300.0, v * 2.0)));',
    '    float n2 = hash12(floor(vec2(u * 700.0, v * 9.0)));',
    '    vec3 asphalt = vec3(0.16, 0.16, 0.165) * (0.82 + 0.36 * n1) * (0.9 + 0.2 * n2);',
    '    vec3 gravel = vec3(0.40, 0.36, 0.30) * (0.8 + 0.4 * n2);',
    '    vec3 col = asphalt;',
    '    if (u < 0.10 || u > 0.90) col = gravel;',
    '    if ((u > 0.115 && u < 0.148) || (u > 0.852 && u < 0.885)) col = vec3(0.82, 0.83, 0.82);',
    '    if (u > 0.480 && u < 0.492) col = vec3(0.78, 0.60, 0.10);',
    '    if (u > 0.508 && u < 0.520) col = vec3(0.78, 0.60, 0.10);',
    '    float dash = step(0.5, fract(v / 9.0));',
    '    if (u > 0.497 && u < 0.503) col = mix(vec3(0.8), asphalt, 1.0 - dash);',
    '    base = col * (1.0 - 0.35 * uWet);',
    '  }',
    '  vec3 N = normalize(vNormal);',
    '  float diff = max(dot(N, uSunDir), 0.0);',
    '  vec3 col = base * (uAmbient + uSunColor * diff);',
    '  if (uMode < 0.5 && diff > 0.0) {',
    '    vec3 V = normalize(uCamPos - vWorld);',
    '    vec3 H = normalize(uSunDir + V);',
    '    float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.12;',
    '    col += uSunColor * spec;',
    '  }',
    '  if (uHeadOn > 0.5) {',
    '    vec3 L = uHeadPos - vWorld; float hd = length(L); L /= max(hd, 0.001);',
    '    float cone = smoothstep(0.35, 0.75, dot(-L, uHeadDir));',
    '    float att = cone * clamp(1.0 - hd / 75.0, 0.0, 1.0);',
    '    float upness = clamp(N.y * 0.6 + 0.4, 0.0, 1.0);',
    '    col += base * att * vec3(1.0, 0.93, 0.78) * 1.35 * upness;',
    '  }',
    '  float dist = length(uCamPos - vWorld);',
    '  float f = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);',
    '  col = mix(col, uFogColor, clamp(f, 0.0, 1.0));',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n');

  const SKY_VS = [
    'attribute vec3 aPos;',
    'attribute vec3 aNormal;',
    'attribute vec3 aColor;',
    'attribute vec2 aUV;',
    'uniform mat4 uModel;',
    'uniform mat4 uVP;',
    'varying vec3 vLocal;',
    'void main(){',
    '  vLocal = aPos;',
    '  gl_Position = uVP * uModel * vec4(aPos, 1.0);',
    '}',
  ].join('\n');

  const SKY_FS = [
    'precision highp float;',
    'uniform vec3 uTopColor;',
    'uniform vec3 uHorizonColor;',
    'uniform vec3 uSunDir;',
    'uniform vec3 uSunColor;',
    'uniform float uNightF;',
    'varying vec3 vLocal;',
    'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
    'void main(){',
    '  vec3 dir = normalize(vLocal);',
    '  float h = max(dir.y, 0.0);',
    '  vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));',
    '  if (dir.y < 0.0) col = uHorizonColor;',
    '  float s = max(dot(dir, uSunDir), 0.0);',
    '  col += uSunColor * (pow(s, 600.0) * 2.0 + pow(s, 24.0) * 0.35 + pow(s, 4.0) * 0.12);',
    '  if (uNightF > 0.02 && dir.y > 0.02) {',
    '    vec2 sp = vec2(atan(dir.z, dir.x) * 57.0, dir.y * 140.0);',
    '    float cell = hash12(floor(sp));',
    '    float star = step(0.997, cell) * smoothstep(0.05, 0.45, dir.y);',
    '    col += vec3(0.9, 0.95, 1.0) * star * uNightF;',
    '  }',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n');

  function sunState(hour) {
    // hour 0..24. Elevation peaks at 13:00, azimuth sweeps E->W.
    const t = (hour - 6) / 12; // 6h sunrise -> 18h sunset
    const elev = Math.sin(clamp(t, -0.2, 1.2) * Math.PI);
    const az = lerp(-Math.PI * 0.85, Math.PI * 0.85, clamp(t, 0, 1));
    const dir = [Math.cos(az) * Math.cos(elev * 0.9), Math.sin(elev * 0.9) + 0.0001, -0.45];
    const dl = Math.hypot(dir[0], dir[1], dir[2]);
    dir[0] /= dl; dir[1] /= dl; dir[2] /= dl;
    const dayF = smoothstep(-0.05, 0.25, elev);
    const duskF = clamp(1 - Math.abs(elev - 0.05) * 4, 0, 1) * (elev > -0.15 ? 1 : 0);
    return { dir, elev, dayF, duskF, nightF: 1 - smoothstep(-0.18, 0.02, elev) };
  }

  function lerp3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  function paletteFor(sun, weather) {
    const over = weather === 'overcast' || weather === 'rain' ? 0.55 : weather === 'foggy' ? 0.3 : 0;
    let top = lerp3([0.02, 0.03, 0.07], [0.36, 0.55, 0.85], sun.dayF);
    let hor = lerp3([0.05, 0.06, 0.1], [0.75, 0.82, 0.9], sun.dayF);
    // dusk tint
    top = lerp3(top, [0.25, 0.3, 0.55], sun.duskF * 0.5);
    hor = lerp3(hor, [0.98, 0.55, 0.3], sun.duskF * 0.75);
    top = lerp3(top, [0.42, 0.46, 0.5], over);
    hor = lerp3(hor, [0.55, 0.57, 0.58], over);
    const sunCol = lerp3([0.9, 0.55, 0.3], [1.05, 1.0, 0.92], sun.dayF);
    const amb = lerp3([0.10, 0.12, 0.18], [0.42, 0.46, 0.5], sun.dayF);
    const ambScaled = amb.map((v) => v * (weather === 'rain' ? 0.75 : 1));
    return {
      top, hor, sunCol, ambient: ambScaled,
      sunI: sun.dayF * (weather === 'rain' ? 0.15 : weather === 'overcast' ? 0.45 : 1.0),
      fog: hor,
      fogDensity: weather === 'foggy' ? 0.0085 : weather === 'rain' ? 0.0038 : 0.0016,
    };
  }

  function createRenderer(canvas, opts) {
    opts = opts || {};
    const ctx = G.createContext(canvas, { antialias: opts.antialias !== false });
    if (!ctx) return null;
    const gl = ctx.gl;
    const prog = G.createProgram(gl, MESH_VS, MESH_FS);
    const skyProg = G.createProgram(gl, SKY_VS, SKY_FS);

    const R = {
      gl, ctx, prog, skyProg, canvas,
      quality: opts.quality || 'medium',
      pixelRatioCap: 1.5,
      terrainN: 97, terrainSpacing: 8,
      width: 0, height: 0,
      world: null, roadGrid: null,
      roadMesh: null, objectMesh: null, skyMesh: null, shadowMesh: null,
      terrainMesh: null, terrainCx: Infinity, terrainCz: Infinity,
      orbitYaw: Math.PI, orbitPitch: 0.32, orbitDist: 10,
      camSmooth: null,
      frameMs: 0, drawCalls: 0,
    };
    R.skyMesh = G.createMesh(gl, M.buildSkyData());
    R.shadowMesh = G.createMesh(gl, M.buildShadowData());

    R.resize = function (w, h, dpr) {
      const pr = Math.min(window.devicePixelRatio || 1, R.pixelRatioCap);
      R.width = Math.floor(w * pr); R.height = Math.floor(h * pr);
      canvas.width = R.width; canvas.height = R.height;
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      gl.viewport(0, 0, R.width, R.height);
      R.aspect = w / Math.max(1, h);
    };

    R.setQuality = function (q) {
      R.quality = q;
      if (q === 'low') { R.pixelRatioCap = 1; R.terrainN = 49; R.terrainSpacing = 16; }
      else if (q === 'high') { R.pixelRatioCap = 2; R.terrainN = 129; R.terrainSpacing = 6; }
      else { R.pixelRatioCap = 1.5; R.terrainN = 97; R.terrainSpacing = 8; }
      R.terrainCx = Infinity; // force rebuild
      if (R.width) R.resize(R.width / Math.min(window.devicePixelRatio || 1, 2), R.height / Math.min(window.devicePixelRatio || 1, 2));
    };

    R.loadWorld = function (world) {
      if (R.roadMesh) G.deleteMesh(gl, R.roadMesh);
      if (R.objectMesh) G.deleteMesh(gl, R.objectMesh);
      if (R.terrainMesh) G.deleteMesh(gl, R.terrainMesh);
      R.world = world;
      R.roadGrid = M.buildRoadGrid(world, 16);
      R.roadMesh = G.createMesh(gl, M.buildRoadData(world));
      R.objectMesh = G.createMesh(gl, M.buildObjectsData(world));
      R.terrainMesh = null;
      R.terrainCx = Infinity;
      R.camSmooth = null;
    };

    function buildTerrain(cx, cz) {
      const world = R.world;
      const N = R.terrainN, sp = R.terrainSpacing;
      const count = N * N;
      const pos = new Float32Array(count * 3);
      const nor = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const heights = new Float32Array(count);
      const x0 = cx - (N - 1) * sp / 2, z0 = cz - (N - 1) * sp / 2;
      const terrNoise = DA.noise.makeNoise2D(1234567);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = x0 + i * sp, z = z0 + j * sp;
        let y = world.sampleTerrain(x, z);
        const near = M.nearestRoadPoint(R.roadGrid, x, z, 3);
        if (near && near.dist < 44) {
          const target = near.point.y - 0.15;
          const t = smoothstep(9, 44, near.dist);
          y = lerp(target, y, t);
        }
        const idx = j * N + i;
        heights[idx] = y;
        pos[idx * 3] = x; pos[idx * 3 + 1] = y; pos[idx * 3 + 2] = z;
        uv[idx * 2] = x * 0.02; uv[idx * 2 + 1] = z * 0.02;
        // color by patch noise + height
        const n = DA.noise.fbm2D(terrNoise, x * 0.012, z * 0.012, 3, 2, 0.5) * 0.5 + 0.5;
        let r = lerp(0.16, 0.32, n), g = lerp(0.34, 0.48, n), b = lerp(0.12, 0.2, n);
        if (y > 55) { const t = clamp((y - 55) / 40, 0, 1); r = lerp(r, 0.45, t); g = lerp(g, 0.43, t); b = lerp(b, 0.4, t); }
        if (y < -25) { const t = clamp((-25 - y) / 30, 0, 1); r = lerp(r, 0.36, t); g = lerp(g, 0.3, t); b = lerp(b, 0.22, t); }
        col[idx * 3] = r; col[idx * 3 + 1] = g; col[idx * 3 + 2] = b;
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const idx = j * N + i;
        const hl = heights[j * N + Math.max(0, i - 1)], hr = heights[j * N + Math.min(N - 1, i + 1)];
        const hd = heights[Math.max(0, j - 1) * N + i], hu = heights[Math.min(N - 1, j + 1) * N + i];
        let nx = (hl - hr) / (2 * sp), nz = (hd - hu) / (2 * sp), ny = 1;
        const l = Math.hypot(nx, ny, nz) || 1;
        nor[idx * 3] = nx / l; nor[idx * 3 + 1] = ny / l; nor[idx * 3 + 2] = nz / l;
        // rocky tint on steep slopes
        const slope = 1 - ny / l;
        if (slope > 0.12) {
          const t = clamp((slope - 0.12) * 3, 0, 0.7);
          col[idx * 3] = lerp(col[idx * 3], 0.42, t);
          col[idx * 3 + 1] = lerp(col[idx * 3 + 1], 0.4, t);
          col[idx * 3 + 2] = lerp(col[idx * 3 + 2], 0.37, t);
        }
      }
      const idxArr = [];
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
        const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
        idxArr.push(a, c, b, b, c, d);
      }
      const idxType = count > 65535 ? Uint32Array : Uint16Array;
      const data = { pos, nor, col, uv, idx: new idxType(idxArr) };
      if (R.terrainMesh) {
        G.deleteMesh(gl, R.terrainMesh);
      }
      R.terrainMesh = G.createMesh(gl, data);
      R.terrainCx = cx; R.terrainCz = cz;
    }

    R.buildCarMeshes = function (spec, color) {
      const d = M.buildCar(spec, color);
      return {
        body: G.createMesh(gl, d.body),
        emissive: G.createMesh(gl, d.emissive),
        wheel: G.createMesh(gl, d.wheel),
        wheelPos: d.wheelPos, length: d.length, width: d.width, spec,
      };
    };
    R.buildPoliceMeshes = function (spec) {
      const d = M.buildPoliceOverlay(spec);
      return G.createMesh(gl, d);
    };

    function drawCarParts(parts, x, y, z, heading, pitch, roll, opts2) {
      opts2 = opts2 || {};
      const yaw = -heading;
      const bodyM = M.modelMatrix(x, y, z, yaw, pitch || 0, roll || 0);
      const tint = opts2.tint || [1, 1, 1];
      setUniforms(0, tint, 1, 1, 0);
      G.drawMesh(gl, R.prog, parts.body, bodyM);
      // wheels
      const spin = opts2.wheelSpin || 0;
      const steerA = opts2.steerAngle || 0;
      const wpos = parts.wheelPos;
      const entries = [['FL', true], ['FR', true], ['RL', false], ['RR', false]];
      for (const [k, front] of entries) {
        const p = wpos[k];
        // wheel local: built around origin at ground (center y = radius). Rotate about its center:
        // translate to axle point, rotate about Z (lateral) by spin, translate back.
        let wm = DA.gl.m4multiply(bodyM, DA.gl.m4translate(DA.gl.m4identity(), p[0], p[1], p[2]));
        if (front && steerA) wm = DA.gl.m4multiply(wm, DA.gl.m4rotateY(DA.gl.m4identity(), -steerA));
        wm = DA.gl.m4multiply(wm, DA.gl.m4rotateZ(DA.gl.m4identity(), -spin));
        wm = DA.gl.m4multiply(wm, DA.gl.m4translate(DA.gl.m4identity(), 0, -parts.spec.wheelRadius, 0));
        G.drawMesh(gl, R.prog, parts.wheel, wm);
      }
      // emissive parts
      setUniforms(2, tint, opts2.emissiveBoost || 1, 1, 0);
      G.drawMesh(gl, R.prog, parts.emissive, bodyM);
      if (opts2.policeMesh) {
        setUniforms(2, opts2.policeTint || [1, 1, 1], opts2.policeBoost || 2, 1, 0);
        G.drawMesh(gl, R.prog, opts2.policeMesh, bodyM);
      }
    }

    function setUniforms(mode, tint, emissiveBoost, alpha, wet) {
      const u = (n) => G.uni(R.prog, gl, n);
      gl.uniform1f(u('uMode'), mode);
      gl.uniform3f(u('uTint'), tint[0], tint[1], tint[2]);
      gl.uniform1f(uEmissiveBoostU(), emissiveBoost);
      gl.uniform1f(u('uAlpha'), alpha);
      gl.uniform1f(u('uWet'), wet || 0);
    }
    function uEmissiveBoostU() { return G.uni(R.prog, gl, 'uEmissiveBoost'); }

    // opts: {player:{x,y,z,heading,pitch,roll,parts,wheelSpin,steerAngle},
    //        traffic:[{x,y,z,heading,parts,...}], policeLightsT (0..1 phase),
    //        timeOfDay, weather, lightsOn, camMode, pausedOverlay}
    R.render = function (frame) {
      const t0 = performance.now();
      const world = R.world;
      const hour = frame.timeOfDay;
      const sun = sunState(hour);
      const pal = paletteFor(sun, frame.weather || 'clear');
      const P = frame.player;
      const headPos = [P.x + Math.cos(P.heading) * 1.2, P.y + 0.8, P.z + Math.sin(P.heading) * 1.2];
      const headDir = [Math.cos(P.heading), -0.06, Math.sin(P.heading)];

      // camera
      let eye, center;
      const camMode = frame.camMode || 'chase';
      if (camMode === 'hood') {
        eye = [P.x + Math.cos(P.heading) * 1.6, P.y + 1.15, P.z + Math.sin(P.heading) * 1.6];
        center = [P.x + Math.cos(P.heading) * 30, P.y + 0.9, P.z + Math.sin(P.heading) * 30];
        R.camSmooth = { eye: eye.slice(), center: center.slice() };
      } else if (camMode === 'orbit' || camMode === 'cinematic') {
        if (camMode === 'cinematic') R.orbitYaw += 0.0006;
        const d = R.orbitDist;
        eye = [
          P.x + Math.sin(R.orbitYaw) * Math.cos(R.orbitPitch) * d,
          P.y + 1 + Math.sin(R.orbitPitch) * d,
          P.z + Math.cos(R.orbitYaw) * Math.cos(R.orbitPitch) * d,
        ];
        center = [P.x, P.y + 0.8, P.z];
        R.camSmooth = { eye: eye.slice(), center: center.slice() };
      } else {
        // chase
        const back = 9.5, up = 3.2;
        const fx = Math.cos(P.heading), fz = Math.sin(P.heading);
        const wantEye = [P.x - fx * back, P.y + up, P.z - fz * back];
        const wantCenter = [P.x + fx * 6, P.y + 1.1, P.z + fz * 6];
        if (!R.camSmooth) R.camSmooth = { eye: wantEye.slice(), center: wantCenter.slice() };
        const k = 1 - Math.exp(-8 * (frame.dt || 0.016));
        for (let i = 0; i < 3; i++) {
          R.camSmooth.eye[i] = lerp(R.camSmooth.eye[i], wantEye[i], k);
          R.camSmooth.center[i] = lerp(R.camSmooth.center[i], wantCenter[i], k);
        }
        eye = R.camSmooth.eye; center = R.camSmooth.center;
      }

      const proj = G.m4perspective(DA.math.deg2rad(62), R.aspect || 1.6, 0.1, 2600);
      const view = G.m4lookAt(eye, center, [0, 1, 0]);
      const vp = G.m4multiply(proj, view);

      // terrain follow (cell-snapped rebuild)
      const sp = R.terrainSpacing * 4;
      const tcx = Math.round(P.x / sp) * sp, tcz = Math.round(P.z / sp) * sp;
      if (!R.terrainMesh || tcx !== R.terrainCx || tcz !== R.terrainCz) {
        buildTerrain(tcx, tcz);
      }

      gl.clearColor(pal.fog[0], pal.fog[1], pal.fog[2], 1);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      let calls = 0;
      // sky
      gl.useProgram(R.skyProg);
      gl.depthMask(false);
      {
        const u = (n) => G.uni(R.skyProg, gl, n);
        gl.uniformMatrix4fv(u('uVP'), false, vp);
        gl.uniformMatrix4fv(u('uModel'), false, M.modelMatrix(eye[0], eye[1], eye[2], 0, 0, 0));
        gl.uniform3f(u('uTopColor'), pal.top[0], pal.top[1], pal.top[2]);
        gl.uniform3f(u('uHorizonColor'), pal.hor[0], pal.hor[1], pal.hor[2]);
        gl.uniform3f(u('uSunColor'), pal.sunCol[0] * (0.25 + sun.dayF), pal.sunCol[1] * (0.25 + sun.dayF), pal.sunCol[2] * (0.25 + sun.dayF));
        gl.uniform3f(u('uSunDir'), sun.dir[0], sun.dir[1], sun.dir[2]);
        gl.uniform1f(u('uNightF'), sun.nightF * (frame.weather === 'rain' || frame.weather === 'overcast' || frame.weather === 'foggy' ? 0.25 : 1));
        G.drawMesh(gl, R.skyProg, R.skyMesh, M.modelMatrix(eye[0], eye[1], eye[2], 0, 0, 0));
        calls++;
      }
      gl.depthMask(true);

      // mesh program shared uniforms
      const lightsOn = frame.lightsOn || sun.nightF > 0.4 || sun.elev < 0.12;
      gl.useProgram(R.prog);
      {
        const u = (n) => G.uni(R.prog, gl, n);
        gl.uniformMatrix4fv(u('uVP'), false, vp);
        gl.uniform3f(u('uSunDir'), sun.dir[0], Math.max(sun.dir[1], 0.02), sun.dir[2]);
        gl.uniform3f(u('uSunColor'), pal.sunCol[0] * pal.sunI, pal.sunCol[1] * pal.sunI, pal.sunCol[2] * pal.sunI);
        gl.uniform3f(u('uAmbient'), pal.ambient[0], pal.ambient[1], pal.ambient[2]);
        gl.uniform3f(u('uFogColor'), pal.fog[0], pal.fog[1], pal.fog[2]);
        gl.uniform1f(u('uFogDensity'), pal.fogDensity);
        gl.uniform3f(u('uCamPos'), eye[0], eye[1], eye[2]);
        gl.uniform3f(u('uHeadPos'), headPos[0], headPos[1], headPos[2]);
        gl.uniform3f(u('uHeadDir'), headDir[0], headDir[1], headDir[2]);
        gl.uniform1f(u('uHeadOn'), lightsOn ? 1 : 0);
      }
      const wet = frame.weather === 'rain' ? 1 : frame.weather === 'overcast' ? 0.3 : 0;

      const I = G.m4identity();
      // terrain
      setUniforms(0, [1, 1, 1], 1, 1, 0);
      G.drawMesh(gl, R.prog, R.terrainMesh, I); calls++;
      // road
      setUniforms(1, [1, 1, 1], 1, 1, wet);
      G.drawMesh(gl, R.prog, R.roadMesh, I); calls++;
      // objects
      setUniforms(0, [1, 1, 1], 1, 1, 0);
      G.drawMesh(gl, R.prog, R.objectMesh, I); calls++;

      // blob shadows (transparent)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      const shadowAlpha = clamp(0.34 * sun.dayF + 0.06, 0.05, 0.4);
      function blobShadow(x, y, z, heading, len, wid) {
        const m = M.modelMatrix(x, y + 0.04, z, -heading, 0, 0, len, 1, wid);
        setUniforms(3, [1, 1, 1], 1, shadowAlpha, 0);
        G.drawMesh(gl, R.prog, R.shadowMesh, m);
        calls++;
      }
      // traffic shadows first
      for (const c of frame.traffic || []) {
        blobShadow(c.x, c.y, c.z, c.heading, (c.parts.length || 4.6) * 1.12, (c.parts.width || 1.9) * 1.25);
      }
      blobShadow(P.x, P.y, P.z, P.heading, (P.parts.length || 4.6) * 1.12, (P.parts.width || 1.9) * 1.25);
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      // traffic cars
      for (const c of frame.traffic || []) {
        drawCarParts(c.parts, c.x, c.y, c.z, c.heading, 0, 0, {
          wheelSpin: c.wheelSpin || 0, steerAngle: c.steerAngle || 0,
          tint: c.tint || [1, 1, 1],
          policeMesh: c.policeMesh, policeTint: c.policeTint, policeBoost: c.policeBoost,
          emissiveBoost: lightsOn ? 1.5 : 0.85,
        });
        calls += 7;
      }
      // player
      drawCarParts(P.parts, P.x, P.y, P.z, P.heading, P.pitch || 0, P.roll || 0, {
        wheelSpin: P.wheelSpin || 0, steerAngle: P.steerAngle || 0,
        emissiveBoost: lightsOn ? 1.6 : 0.9,
      });
      calls += 7;

      R.frameMs = performance.now() - t0;
      R.drawCalls = calls;
      R.eye = eye;
      return { sun, pal };
    };

    R.capabilities = function () {
      const glx = gl;
      return {
        api: ctx.api,
        isWebGL2: ctx.isWebGL2,
        renderer: (glx.getParameter(glx.RENDERER) || '') + '',
        maxTextureSize: glx.getParameter(glx.MAX_TEXTURE_SIZE),
      };
    };

    return R;
  }

  const api = { createRenderer, sunState, paletteFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.view = api;
})(typeof window !== 'undefined' ? window : globalThis);
