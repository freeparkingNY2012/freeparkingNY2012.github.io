// DRIVE AMERICA — game/main.js
// Entry point: builds the world, vehicle, renderer, camera, input, and UI, then runs
// the fixed-step simulation + render loop. (SYS-001, DEC-003)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.main = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VS = `#version 300 es
  in vec3 aPos;
  in vec3 aNormal;
  uniform mat4 uProj;
  uniform mat4 uView;
  uniform vec3 uCarPos;
  uniform vec3 uColor;
  uniform float uCarScale;
  uniform float uCarYaw;
  uniform float uAmbient;
  uniform int uMode; // 0 = world, 1 = car
  uniform int uInstanced; // 1 = apply aInstance matrix
  in mat4 aInstance;
  in vec4 aColor;
  out vec3 vN;
  out vec3 vWorld;
  out vec4 vColor;
  void main(){
    vec3 p = aPos;
    if (uMode == 1) {
      // transform into car space (scale + yaw) around car position
      float c = cos(uCarYaw), s = sin(uCarYaw);
      vec3 local = vec3(p.x * uCarScale, p.y * uCarScale, p.z * uCarScale);
      p = vec3(local.x * c - local.z * s, local.y, local.x * s + local.z * c) + uCarPos;
    } else if (uInstanced == 1) {
      // instanced world geometry: apply the per-instance transform matrix
      vec4 ip = aInstance * vec4(p, 1.0);
      p = ip.xyz;
    }
    vec4 wp = vec4(p, 1.0);
    gl_Position = uProj * uView * wp;
    vN = aNormal;
    vWorld = p;
    vColor = uInstanced == 1 ? aColor : vec4(uColor, 1.0);
  }`;

  const FS = `#version 300 es
  precision highp float;
  in vec3 vN;
  in vec3 vWorld;
  in vec4 vColor;
  uniform vec3 uLightDir;
  uniform vec3 uColor;
  uniform vec3 uCarPos;
  uniform float uAmbient;
  uniform int uTonemap; // 0 none, 1 reinhard, 2 aces
  out vec4 frag;
  vec3 tonemapReinhard(vec3 c){ return c / (1.0 + c); }
  vec3 tonemapAces(vec3 c){
    vec3 x = c * 1.0;
    return clamp((x * (2.51 * x + 0.03)) / (x * (x + 2.43) + 0.59) + 0.14, 0.0, 1.0);
  }
  void main(){
    vec3 n = normalize(vN);
    float diff = max(dot(n, normalize(uLightDir)), 0.0);
    float ambient = 0.12 + 0.32 * uAmbient;
    // distance fog
    float d = length(vWorld - uCarPos);
    float fog = clamp(1.0 - d / 3500.0, 0.0, 1.0);
    vec3 c = vColor.rgb * (ambient + diff * 0.75) * fog + vec3(0.18, 0.22, 0.30) * (1.0 - fog);
    if (uTonemap == 1) c = tonemapReinhard(c);
    else if (uTonemap == 2) c = tonemapAces(c);
    frag = vec4(c, 1.0);
  }`;

  // Blend two 0xRRGGBB colors by t in [0,1].
  function blendColor(c1, c2, t) {
    t = Math.max(0, Math.min(1, t));
    const r = Math.round((((c1 >> 16) & 255) * (1 - t) + ((c2 >> 16) & 255) * t));
    const g = Math.round((((c1 >> 8) & 255) * (1 - t) + ((c2 >> 8) & 255) * t));
    const b = Math.round(((c1 & 255) * (1 - t) + (c2 & 255) * t));
    return (r << 16) | (g << 8) | b;
  }

  function start(canvas, container) {
    const ctx = DA.gl.createContext(canvas);
    if (!ctx.ok) {
      container.innerHTML = '<div class="panel"><h2>WebGL2 not supported</h2><p>This game requires WebGL2.</p></div>';
      return;
    }
    const gl = ctx.gl;

    // --- Config (loaded + validated against the schema) ---
    const config = DA.config.load();

    // --- Seed + world (chunked streaming) ---
    const seed = DA.main.seed || config.world.seed;
    const prng = DA.prng.createPRNG(seed);
    const network = DA.network.generate(prng, { half: 1500, spacing: 350, cell: 200 });
    const CHUNK_SIZE = config.world.chunkSize;
    const chunkManager = DA.chunks.createChunkManager({
      size: CHUNK_SIZE, seed: seed, half: 1500, spacing: 350, avenueCount: 16, loadRadius: 2,
    });
    const terrain = DA.terrain.createTerrain(network, prng, { terrainAmp: 40, terrainScale: 0.002, chunkManager: chunkManager });
    const world = DA.build.buildWorld(network, terrain);

    // --- Traffic ---
    // Spawn other vehicles on the road network so the world feels alive.
    // Routing + spawn/despawn is handled by the traffic system; we render the
    // vehicles as simple oriented boxes.
    const traffic = DA.traffic.createTrafficSystem(network, {
      density: config.traffic.density,
      maxVehicles: config.traffic.maxVehicles,
      speedLimitScale: config.traffic.speedLimitScale,
    }, seed);
    const trafficColors = [0xcccccc, 0x3366aa, 0xcc4444, 0xddcc66, 0x66aa55, 0xdd7733, 0x666677, 0xb088c8];
    const trafficSpec = DA.specs.get('citycar') || DA.specs.VEHICLES[0];
    const TRAFFIC_SCALE = trafficSpec.wheelbase * 1.4;

    // --- Audio ---\n    // Engine + environment synthesis. Audio starts muted until the player\n    // takes a gesture (pressing Drive), per browser autoplay policy.
    const audioCore = DA.audio.createAudioCore({ storage: (typeof localStorage !== 'undefined' ? localStorage : null) });
    audioCore.load();
    const engineSound = DA.engine.createEngineSound(audioCore, null);
    const envSound = DA.environment.createEnvironmentSound(audioCore, null);
    function startAudio() {
      if (!audioCore.available()) return;
      audioCore.start();
      audioCore.resume();
      engineSound.start();
      envSound.start();
    }
    function stopAudio() { engineSound.stop(); envSound.stop(); }

    // --- Vehicle ---\n    // Start position: the grid intersection nearest the origin, on a grid road.
    // Grid roads are generated identically by network.generate and roadsInRegion
    // (chunks), so the car is on-road for both rendering and surface sampling
    // (avoids the off-road grip penalty from inconsistent road layouts).
    const half = network.half, spacing = network.spacing;
    const kk = Math.round(half / spacing);
    const gx = -half + kk * spacing;
    const gz = -half + kk * spacing;

    // Vehicle + its rendered meshes. `spec`/`vehicle`/buffers are swappable so
    // the garage can pick a different vehicle at any time; every closure below
    // (sim loop, render) reads the current bindings.
    let spec = DA.specs.get('citycar') || DA.specs.VEHICLES[0];
    let vehicle = DA.physics.createVehicle(spec);
    let carBodyBuf = null, carGlassBuf = null, carWheelsBuf = null;

    function loadVehicle(id) {
      const newSpec = DA.specs.get(id) || DA.specs.VEHICLES[0];
      spec = newSpec;
      vehicle = DA.physics.createVehicle(spec);
      vehicle.reset(gx, gz, 0); // face +z along the vertical grid road
      const meshes = DA.vehiclemesh.buildVehicleMeshes(spec);
      // free the old buffers (WebGL GL objects) before re-uploading
      if (carBodyBuf) gl.deleteBuffer(carBodyBuf.pos);
      if (carGlassBuf) gl.deleteBuffer(carGlassBuf.pos);
      if (carWheelsBuf) gl.deleteBuffer(carWheelsBuf.pos);
      carBodyBuf = DA.meshes.upload(gl, meshes.body);
      carGlassBuf = DA.meshes.upload(gl, meshes.glass);
      carWheelsBuf = DA.meshes.upload(gl, meshes.wheels);
      lastValidState = null;
      return vehicle;
    }
    // restore persisted progress, then stream chunks around the start
    DA.save.load().then(function (saved) {
      if (saved && saved.vehicleId) {
        const savedSpec = DA.specs.get(saved.vehicleId);
        if (savedSpec) {
          // resume in the saved vehicle, restoring its position
          loadVehicle(savedSpec.id);
          DA.save.applyTo(vehicle, saved);
          chunkManager.update(vehicle.state.x, vehicle.state.z);
        }
      }
    });
    // (initial vehicle loaded just below, after telemetry state is declared)
    chunkManager.update(gx, gz);
    // auto-save progress periodically during play
    let saveTimer = 0;
    // telemetry: collect + validate each simulation step
    const telemetry = DA.telemetry.createTelemetry();
    let lastValidState = null;
    // build the initial vehicle + meshes now that all closure bindings exist
    loadVehicle(spec.id);

    // --- Renderer state ---
    const prog = DA.gl.createProgram(gl, VS, FS);
    const groundBuf = DA.meshes.upload(gl, world.ground);
    // Per-chunk road buffers: key -> {buf, mesh, color}. Built when a chunk loads,
    // deleted when it unloads.
    const chunkRoadBufs = new Map();
    function ensureChunkBuffer(ch) {
      const k = DA.chunks.chunkKey(ch.cx, ch.cz);
      if (chunkRoadBufs.has(k)) return chunkRoadBufs.get(k);
      // Build a merged road mesh for the chunk's roads (clipped to chunk bounds).
      const merged = mergeRoadMeshes(ch, terrain);
      if (!merged) return null;
      const buf = DA.meshes.upload(gl, merged);
      const entry = { mesh: merged, buf: buf, color: merged.color };
      chunkRoadBufs.set(k, entry);
      return entry;
    }
    function dropChunkBuffer(cx, cz) {
      const k = DA.chunks.chunkKey(cx, cz);
      const entry = chunkRoadBufs.get(k);
      if (entry && entry.buf) {
        gl.deleteBuffer(entry.buf.pos); gl.deleteBuffer(entry.buf.nrm); gl.deleteBuffer(entry.buf.idx);
      }
      chunkRoadBufs.delete(k);
    }
    function mergeRoadMeshes(ch, terrain) {
      // Merge all road ribbons in the chunk into one mesh (single draw call).
      const positions = [], normals = [], indices = [];
      let vertBase = 0;
      for (const r of ch.roads) {
        const mesh = DA.meshes.roadMesh(r.points, r.width, function (x, z) {
          return terrain.sampleSurface(x, z).height;
        });
        for (const v of mesh.positions) positions.push(v);
        for (const v of mesh.normals) normals.push(v);
        for (const i of mesh.indices) indices.push(i + vertBase);
        vertBase += mesh.positions.length / 3;
      }
      if (!positions.length) return null;
      return { positions: positions, normals: normals, indices: indices, color: 0x3a3f47 };
    }
    // Vehicle body/wheels/glass meshes are created by loadVehicle() above.

    // Per-chunk terrain mesh buffers: key -> {buf}. Built from the chunk heightfield
    // with distance-based LOD. Rebuilt when chunks load/unload.
    const chunkTerrainBufs = new Map();
    function ensureTerrainBuffer(ch) {
      const k = DA.chunks.chunkKey(ch.cx, ch.cz);
      if (chunkTerrainBufs.has(k)) return chunkTerrainBufs.get(k);
      const hf = ch.getHeightfield();
      const mesh = DA.terrainmesh.generateTerrainMesh(hf, vehicle.state.x, vehicle.state.z);
      if (!mesh) return null;
      const buf = DA.meshes.upload(gl, mesh);
      const entry = { buf: buf };
      chunkTerrainBufs.set(k, entry);
      return entry;
    }
    function dropTerrainBuffer(cx, cz) {
      const k = DA.chunks.chunkKey(cx, cz);
      const entry = chunkTerrainBufs.get(k);
      if (entry && entry.buf) {
        gl.deleteBuffer(entry.buf.pos); gl.deleteBuffer(entry.buf.nrm); gl.deleteBuffer(entry.buf.idx);
      }
      chunkTerrainBufs.delete(k);
    }

    // Instanced road segment rendering: one shared unit-segment quad, per-chunk
    // instance transform + color buffers. Roads draw with a single instanced call.
    const roadSegmentBuf = DA.meshes.upload(gl, DA.instance.unitRoadSegment());
    // Shared unit box for roadside props (trees, signs, buildings, ...).
    const propBoxBuf = DA.meshes.upload(gl, DA.meshes.unitBox());
    const chunkRoadInstances = new Map();
    function ensureRoadInstances(ch) {
      const k = DA.chunks.chunkKey(ch.cx, ch.cz);
      if (chunkRoadInstances.has(k)) return chunkRoadInstances.get(k);
      const inst = DA.instance.buildRoadInstances(ch.roads);
      if (inst.count === 0) return null;
      const tbuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, tbuf);
      gl.bufferData(gl.ARRAY_BUFFER, inst.transforms, gl.STATIC_DRAW);
      const cbuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, cbuf);
      gl.bufferData(gl.ARRAY_BUFFER, inst.colors, gl.STATIC_DRAW);
      const entry = { inst: inst, tbuf: tbuf, cbuf: cbuf };
      chunkRoadInstances.set(k, entry);
      return entry;
    }
    function dropRoadInstances(cx, cz) {
      const k = DA.chunks.chunkKey(cx, cz);
      const entry = chunkRoadInstances.get(k);
      if (entry) { gl.deleteBuffer(entry.tbuf); gl.deleteBuffer(entry.cbuf); }
      chunkRoadInstances.delete(k);
    }

    // Instanced prop rendering: each prop is one instance (axis-aligned box
    // transform + color). Built per chunk on load so the whole chunk's props
    // draw in a single instanced call instead of one draw per prop.
    const chunkPropInstances = new Map();
    function propInstanceTransform(x, y, z, scale) {
      // axis-aligned scale + translate (mat4, row-major)
      return [
        scale, 0, 0, 0,
        0, scale, 0, 0,
        0, 0, scale, 0,
        x, y, z, 1,
      ];
    }
    function ensurePropInstances(ch) {
      const k = DA.chunks.chunkKey(ch.cx, ch.cz);
      if (chunkPropInstances.has(k)) return chunkPropInstances.get(k);
      const props = propsForChunk(ch);
      const t = [], c = [];
      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        const py = terrain.terrainHeight(p.x, p.z) + (p.scale || 2) * 0.5;
        const m = propInstanceTransform(p.x, py, p.z, p.scale || 2);
        for (let v = 0; v < 16; v++) t.push(m[v]);
        const col = [((p.color >> 16) & 255) / 255, ((p.color >> 8) & 255) / 255, (p.color & 255) / 255, 1];
        for (let v = 0; v < 4; v++) c.push(col[v]);
      }
      if (!t.length) return null;
      const tbuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, tbuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(t), gl.STATIC_DRAW);
      const cbuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, cbuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(c), gl.STATIC_DRAW);
      const entry = { tbuf: tbuf, cbuf: cbuf, count: t.length / 16 };
      chunkPropInstances.set(k, entry);
      return entry;
    }
    function dropPropInstances(cx, cz) {
      const k = DA.chunks.chunkKey(cx, cz);
      const entry = chunkPropInstances.get(k);
      if (entry) { gl.deleteBuffer(entry.tbuf); gl.deleteBuffer(entry.cbuf); }
      chunkPropInstances.delete(k);
    }

    // Road markings: thin raised quads along road centerlines and lane
    // boundaries, instanced like roads/props for a single draw per chunk.
    const chunkRoadMarkings = new Map();
    // Transform a flat unit segment (x: -0.5..0.5, z: 0..1) into world space
    // oriented along (dx,dz), scaled, with a lateral offset and y raise.
    function markingTransform(cx, cz, dx, dz, halfWidth, segLen, yOffset, lateral) {
      const dlen = Math.hypot(dx, dz) || 1;
      const ux = dx / dlen, uz = dz / dlen;       // forward
      const rx = uz, rz = -ux;                      // right (perpendicular)
      // shift center laterally by `lateral` along the right axis
      const ox = cx + rx * lateral, oz = cz + rz * lateral;
      const sx = halfWidth * 2, sz = segLen;
      return [
        rx * sx, 0, ux * sz, 0,
        0, 1, 0, 0,
        rz * sx, 0, uz * sz, 0,
        ox, yOffset, oz, 1,
      ];
    }
    function buildRoadMarkings(ch) {
      const t = [], c = [];
      for (let ri = 0; ri < ch.roads.length; ri++) {
        const r = ch.roads[ri];
        const pts = r.points;
        const halfWidth = r.width / 2;
        const numLanes = DA.lanes ? DA.lanes.lanesForSurface(r.surface && r.surface.type) : 1;
        const laneWidth = r.width / Math.max(1, numLanes);
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b[0] - a[0], dz = b[2] - a[2];
          const segLen = Math.hypot(dx, dz) || 1;
          const cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2;
          // center line (white)
          const cm = markingTransform(cx, cz, dx, dz, 0.05, segLen, 0.03, 0);
          for (let v = 0; v < 16; v++) t.push(cm[v]);
          const cc = [0.85, 0.85, 0.85, 1];
          for (let v = 0; v < 4; v++) c.push(cc[v]);
          // lane boundary lines (yellow) on multi-lane roads
          if (numLanes > 1) {
            for (let k = 1; k < numLanes; k++) {
              const lateral = k * laneWidth - halfWidth;
              const lm = markingTransform(cx, cz, dx, dz, 0.04, segLen, 0.03, lateral);
              for (let v = 0; v < 16; v++) t.push(lm[v]);
              const lc = [1.0, 0.8, 0.2, 1];
              for (let v = 0; v < 4; v++) c.push(lc[v]);
            }
          }
        }
      }
      return { transforms: new Float32Array(t), colors: new Float32Array(c), count: t.length / 16 };
    }
    function ensureRoadMarkings(ch) {
      const k = DA.chunks.chunkKey(ch.cx, ch.cz);
      if (chunkRoadMarkings.has(k)) return chunkRoadMarkings.get(k);
      const m = buildRoadMarkings(ch);
      if (m.count === 0) return null;
      const tbuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, tbuf);
      gl.bufferData(gl.ARRAY_BUFFER, m.transforms, gl.STATIC_DRAW);
      const cbuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, cbuf);
      gl.bufferData(gl.ARRAY_BUFFER, m.colors, gl.STATIC_DRAW);
      const entry = { tbuf: tbuf, cbuf: cbuf, count: m.count };
      chunkRoadMarkings.set(k, entry);
      return entry;
    }
    function dropRoadMarkings(cx, cz) {
      const k = DA.chunks.chunkKey(cx, cz);
      const entry = chunkRoadMarkings.get(k);
      if (entry) { gl.deleteBuffer(entry.tbuf); gl.deleteBuffer(entry.cbuf); }
      chunkRoadMarkings.delete(k);
    }

    // Per-chunk roadside props cache (for collision + rendering).
    const chunkProps = new Map();
    function propsForChunk(ch) {
      const k = DA.chunks.chunkKey(ch.cx, ch.cz);
      if (chunkProps.has(k)) return chunkProps.get(k);
      const props = DA.props.generateProps(ch, { seed: seed, propSpacing: 40, roadClear: 12 });
      chunkProps.set(k, props);
      return props;
    }
    function dropChunkProps(cx, cz) {
      chunkProps.delete(DA.chunks.chunkKey(cx, cz));
    }
    function nearbyProps(x, z, radius) {
      const size = chunkManager.size;
      const fcx = Math.floor(x / size), fcz = Math.floor(z / size);
      const out = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const ch = chunkManager.get(fcx + dx, fcz + dz);
          for (const o of propsForChunk(ch)) {
            const d = Math.hypot(o.x - x, o.z - z);
            if (d < radius) out.push(o);
          }
        }
      }
      return out;
    }

    // Traffic vehicles near the player, shaped as collision objects.
    function nearbyTraffic(x, z, radius) {
      const out = [];
      const vs = traffic.vehicles;
      for (let i = 0; i < vs.length; i++) {
        const tv = vs[i];
        const dx = tv.position.x - x, dz = tv.position.z - z;
        if (dx * dx + dz * dz < radius * radius) {
          out.push({ x: tv.position.x, z: tv.position.z, radius: 1.8 });
        }
      }
      return out;
    }

    const cam = DA.camera.createChaseCamera();
    const sky = DA.sky.create(gl, DA.gl);
    const weather = DA.weather.createWeather(gl, DA.gl);
    weather.setWeather(config.weather);
    weather.setViewport(canvas.width, canvas.height);

    // Sun lighting: time-of-day drives the light direction, color, and sky tint.
    // timeOfDay cycles 0..1 over the day (noon = 0.5).
    let timeOfDay = 0.5;
    function lerp3(a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    // Sky gradient colors for a time of day, blended from night → day → sunset.
    function skyColors(t) {
      const dir = DA.sun.sunDirection(t);
      const elev = dir[1];
      const nightTop = [0.04, 0.06, 0.13], nightBot = [0.10, 0.13, 0.22];
      const dayTop = [0.30, 0.55, 0.85], dayBot = [0.78, 0.88, 0.96];
      const sunsetTop = [0.40, 0.48, 0.72], sunsetBot = [0.96, 0.62, 0.42];
      const dayMix = Math.max(0, Math.min(1, (elev + 0.12) / 0.5));
      let top = lerp3(nightTop, dayTop, dayMix);
      let bot = lerp3(nightBot, dayBot, dayMix);
      const sunsetMix = Math.max(0, 1 - Math.abs(elev) / 0.28);
      top = lerp3(top, sunsetTop, sunsetMix * 0.6);
      bot = lerp3(bot, sunsetBot, sunsetMix * 0.7);
      return { top: top, bot: bot };
    }
    function sunState() {
      const dir = DA.sun.sunDirection(timeOfDay);
      const col = DA.sun.sunColor(timeOfDay);
      const sky = skyColors(timeOfDay);
      return { dir: dir, color: col.color, intensity: col.intensity, sky: sky };
    }

    // --- Input + UI ---
    const input = DA.input.createInput(window, config.input);
    // On-screen touch controls (shown only on touch-capable devices).
    const isTouch = (typeof window !== 'undefined') &&
      ('ontouchstart' in window || (navigator && navigator.maxTouchPoints > 0));
    const touchControls = isTouch ? DA.input.createTouchControls(input, container) : null;
    const flow = DA.flow.createFlow(container);
    flow.build();
    const hud = DA.hud.createHUD(container);

    // garage list
    const vlist = flow.vehicleListEl();
    DA.specs.VEHICLES.forEach(function (v) {
      const b = document.createElement('button');
      b.className = 'btn vehicle-btn';
      b.textContent = v.name + (v.verified ? '' : ' (estimated)');
      b.addEventListener('click', function () { loadVehicle(v.id); flow.show('drive'); });
      vlist.appendChild(b);
    });
    // settings panel: live input calibration + traffic density controls
    (function buildSettings() {
      const el = flow.settingsListEl();
      const cfg = config;
      function persist() { DA.config.save(cfg, (typeof localStorage !== 'undefined' ? localStorage : null)); }

      function slider(label, section, key, min, max, step, fmt) {
        const row = document.createElement('div');
        row.className = 'setting-row';
        const lab = document.createElement('label');
        lab.textContent = label;
        const inp = document.createElement('input');
        inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = cfg[section][key];
        const val = document.createElement('span');
        val.className = 'setting-val';
        val.textContent = (fmt ? fmt(cfg[section][key]) : cfg[section][key]);
        inp.addEventListener('input', function () {
          cfg[section][key] = Number(inp.value);
          val.textContent = (fmt ? fmt(cfg[section][key]) : inp.value);
          applySetting(section, key);
          persist();
        });
        row.appendChild(lab); row.appendChild(inp); row.appendChild(val);
        el.appendChild(row);
      }
      function applySetting(section, key) {
        if (section === 'input') {
          input.setCalibration({ [key]: cfg.input[key] });
        } else if (section === 'traffic') {
          traffic.setConfig({ [key]: cfg.traffic[key] });
          // rebalance immediately: clear + respawn if the target dropped
          if (traffic.count > traffic.targetCount) { traffic.clear(); }
          traffic.spawn();
        } else if (section === 'weather') {
          weather.setWeather(cfg.weather);
        }
      }

      const h = document.createElement('h3'); h.textContent = 'Steering'; el.appendChild(h);
      slider('Sensitivity', 'input', 'steerSensitivity', 0.2, 2.0, 0.1, function (v) { return v.toFixed(1); });
      slider('Dead-zone', 'input', 'steerDeadzone', 0, 0.5, 0.05, function (v) { return v.toFixed(2); });
      const invRow = document.createElement('label');
      invRow.className = 'setting-row';
      invRow.innerHTML = '<span>Invert steering</span>';
      const inv = document.createElement('input');
      inv.type = 'checkbox'; inv.checked = cfg.input.invertSteer;
      inv.addEventListener('change', function () {
        cfg.input.invertSteer = inv.checked;
        input.setCalibration({ invertSteer: inv.checked });
        persist();
      });
      invRow.appendChild(inv);
      el.appendChild(invRow);

      const h2 = document.createElement('h3'); h2.textContent = 'Traffic'; el.appendChild(h2);
      slider('Density', 'traffic', 'density', 0, 1, 0.1, function (v) { return Math.round(v * 100) + '%'; });
      slider('Max vehicles', 'traffic', 'maxVehicles', 0, 200, 10, function (v) { return String(v | 0); });

      const h3 = document.createElement('h3'); h3.textContent = 'Weather'; el.appendChild(h3);
      const wRow = document.createElement('div');
      wRow.className = 'setting-row';
      const wLab = document.createElement('label'); wLab.textContent = 'Conditions';
      const wSel = document.createElement('select');
      ['clear', 'rain'].forEach(function (opt) {
        const o = document.createElement('option');
        o.value = opt; o.textContent = opt; o.selected = cfg.weather === opt;
        wSel.appendChild(o);
      });
      wSel.addEventListener('change', function () {
        cfg.weather = wSel.value;
        weather.setWeather(cfg.weather);
        persist();
      });
      wRow.appendChild(wLab); wRow.appendChild(wSel);
      el.appendChild(wRow);
    })();

    // --- Loop state ---
    const DT = DA.physics.DT;
    let acc = 0;
    let last = performance.now();
    let running = false;
    let paused = false;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(container.clientWidth * dpr);
      const h = Math.floor(container.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (weather) weather.setViewport(canvas.width, canvas.height);
    }

    function frame(now) {
      if (!running) return;
      const rdt = Math.min((now - last) / 1000, 0.1);
      last = now;

      if (flow.current() === 'drive' && !paused) {
        // fixed-step simulation
        acc += rdt;
        let steps = 0;
        let collRes = null;
        while (acc >= DT && steps < 8) {
          // stream chunks around the vehicle (update before sampling)
          chunkManager.update(vehicle.state.x, vehicle.state.z, vehicle.state.vx, vehicle.state.vz);
          // reconcile chunk buffers: ensure loaded chunks have buffers, drop unloaded
          const activeKeys = new Set(chunkManager.activeChunks().map(function (c) { return DA.chunks.chunkKey(c.cx, c.cz); }));
          for (const k of Array.from(chunkRoadBufs.keys())) {
            if (!activeKeys.has(k)) {
              const parts = k.split(',');
              dropChunkBuffer(Number(parts[0]), Number(parts[1]));
              dropTerrainBuffer(Number(parts[0]), Number(parts[1]));
              dropRoadInstances(Number(parts[0]), Number(parts[1]));
              dropPropInstances(Number(parts[0]), Number(parts[1]));
              dropRoadMarkings(Number(parts[0]), Number(parts[1]));
              dropChunkProps(Number(parts[0]), Number(parts[1]));
            }
          }
          for (const ch of chunkManager.activeChunks()) { ensureChunkBuffer(ch); ensureTerrainBuffer(ch); ensureRoadInstances(ch); ensurePropInstances(ch); ensureRoadMarkings(ch); }
          // sample surface under the vehicle
          const s = terrain.sampleSurface(vehicle.state.x, vehicle.state.z);
          vehicle.setSurface(s.onRoad, s.surfaceType, s.speedLimit);
          vehicle.state.y = s.height + vehicle.state.rideHeight;
          input.tick(DT);
          vehicle.step({ throttle: input.state.throttle, brake: input.state.brake, steer: input.state.steer, dt: DT });
          // resolve collisions with nearby roadside props and traffic vehicles
          const collObjs = nearbyProps(vehicle.state.x, vehicle.state.z, 25).concat(nearbyTraffic(vehicle.state.x, vehicle.state.z, 30));
          collRes = vehicle.resolveCollisions(collObjs);
          // telemetry: collect the step and validate physics sanity
          telemetry.sample(vehicle.state, DT, { damage: vehicle.damage || 0 });
          const violations = DA.telemetry.validateState(vehicle.state, lastValidState, { damage: vehicle.damage || 0 });
          if (violations.length) {
            // clamp the vehicle back into sane bounds on a physics blowup
            vehicle.state.vx = Math.max(-120, Math.min(120, vehicle.state.vx));
            vehicle.state.vz = Math.max(-120, Math.min(120, vehicle.state.vz));
          }
          lastValidState = { x: vehicle.state.x, z: vehicle.state.z, vx: vehicle.state.vx, vz: vehicle.state.vz, yaw: vehicle.state.yaw };
          // advance traffic at the same fixed step (other cars move with the world)
          traffic.update(DT);
          acc -= DT; steps++;
        }
        // advance the day cycle (a full day over ~2 minutes of driving)
        timeOfDay = (timeOfDay + rdt / 120) % 1;
        // advance weather (rain drop motion)
        weather.update(rdt);
        hud.update(vehicle);
        // audio: engine follows RPM/throttle, environment follows speed/surface
        const st = vehicle.state;
        engineSound.update(st.rpm || 0, input.state.throttle || 0);
        const impacts = (collRes && collRes.impact > 0) ? [{ speed: collRes.impact }] : [];
        envSound.update({ speed: st.speed, surface: st.surfaceType || 'arterial', weather: weather.getWeather(), impacts: impacts });
        // auto-save every ~10s of play time
        saveTimer += DT;
        if (saveTimer >= 10) {
          saveTimer = 0;
          DA.save.save(DA.save.capture(vehicle, { seed: seed }));
        }
      }

      resize();
      render();
      requestAnimationFrame(frame);
    }

    function render() {
      const st = vehicle.state;
      const camv = cam.update(vehicle);
      const proj = DA.camera.mat4Perspective(Math.PI / 3, canvas.width / canvas.height, 0.5, 6000);
      const view = DA.camera.lookAt(camv.eye, camv.target, [0, 1, 0]);

      gl.clearColor(0.5, 0.6, 0.75, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);

      const sun = sunState();
      sky.draw(canvas.width, canvas.height, sun.sky.top, sun.sky.bot);

      gl.useProgram(prog.program);
      gl.uniformMatrix4fv(prog.loc.uProj, false, proj);
      gl.uniformMatrix4fv(prog.loc.uView, false, view);
      gl.uniform3f(prog.loc.uLightDir, sun.dir[0], sun.dir[1], sun.dir[2]);
      gl.uniform1f(prog.loc.uAmbient, sun.intensity);
      gl.uniform3f(prog.loc.uCarPos, st.x, st.y, st.z);
      const tmMap = { none: 0, reinhard: 1, aces: 2 };
      gl.uniform1i(prog.loc.uTonemap, tmMap[config.render.tonemap] || 1);

      function drawMesh(buf, color, mode, yaw, scale) {
        gl.uniform3f(prog.loc.uColor, ((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255);
        gl.uniform1i(prog.loc.uMode, mode);
        gl.uniform1f(prog.loc.uCarScale, scale || 1);
        gl.uniform1f(prog.loc.uCarYaw, yaw || 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos);
        const lp = gl.getAttribLocation(prog.program, 'aPos');
        gl.enableVertexAttribArray(lp);
        gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf.nrm);
        const ln = gl.getAttribLocation(prog.program, 'aNormal');
        gl.enableVertexAttribArray(ln);
        gl.vertexAttribPointer(ln, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx);
        gl.drawElements(gl.TRIANGLES, buf.count, gl.UNSIGNED_SHORT, 0);
      }

      // Draw a chunk's road segments with a single instanced draw call.
      function drawRoadInstances(entry) {
        gl.uniform1i(prog.loc.uInstanced, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, roadSegmentBuf.pos);
        const lp = gl.getAttribLocation(prog.program, 'aPos');
        gl.enableVertexAttribArray(lp);
        gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, roadSegmentBuf.nrm);
        const ln = gl.getAttribLocation(prog.program, 'aNormal');
        gl.enableVertexAttribArray(ln);
        gl.vertexAttribPointer(ln, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.tbuf);
        const li = gl.getAttribLocation(prog.program, 'aInstance');
        gl.enableVertexAttribArray(li);
        gl.vertexAttribPointer(li, 4, gl.FLOAT, false, 64, 0);
        gl.vertexAttribDivisor(li, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.cbuf);
        const lc = gl.getAttribLocation(prog.program, 'aColor');
        gl.enableVertexAttribArray(lc);
        gl.vertexAttribPointer(lc, 4, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(lc, 1);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, roadSegmentBuf.idx);
        gl.drawElementsInstanced(gl.TRIANGLES, roadSegmentBuf.count, gl.UNSIGNED_SHORT, 0, entry.inst.count);
        gl.vertexAttribDivisor(li, 0);
        gl.vertexAttribDivisor(lc, 0);
        gl.uniform1i(prog.loc.uInstanced, 0);
      }

      // Draw a chunk's props with a single instanced draw (one instance per
      // prop: transform matrix + color). Uses the shared unit-box geometry.
      function drawPropInstances(entry) {
        gl.uniform1i(prog.loc.uInstanced, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, propBoxBuf.pos);
        const lp = gl.getAttribLocation(prog.program, 'aPos');
        gl.enableVertexAttribArray(lp);
        gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, propBoxBuf.nrm);
        const ln = gl.getAttribLocation(prog.program, 'aNormal');
        gl.enableVertexAttribArray(ln);
        gl.vertexAttribPointer(ln, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.tbuf);
        const li = gl.getAttribLocation(prog.program, 'aInstance');
        gl.enableVertexAttribArray(li);
        gl.vertexAttribPointer(li, 4, gl.FLOAT, false, 64, 0);
        gl.vertexAttribDivisor(li, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.cbuf);
        const lc = gl.getAttribLocation(prog.program, 'aColor');
        gl.enableVertexAttribArray(lc);
        gl.vertexAttribPointer(lc, 4, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(lc, 1);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, propBoxBuf.idx);
        gl.drawElementsInstanced(gl.TRIANGLES, propBoxBuf.count, gl.UNSIGNED_SHORT, 0, entry.count);
        gl.vertexAttribDivisor(li, 0);
        gl.vertexAttribDivisor(lc, 0);
        gl.uniform1i(prog.loc.uInstanced, 0);
      }

      // Draw a chunk's road markings (center/lane lines) with one instanced
      // draw. Reuses the unit road-segment quad geometry.
      function drawRoadMarkings(entry) {
        gl.uniform1i(prog.loc.uInstanced, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, roadSegmentBuf.pos);
        const lp = gl.getAttribLocation(prog.program, 'aPos');
        gl.enableVertexAttribArray(lp);
        gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, roadSegmentBuf.nrm);
        const ln = gl.getAttribLocation(prog.program, 'aNormal');
        gl.enableVertexAttribArray(ln);
        gl.vertexAttribPointer(ln, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.tbuf);
        const li = gl.getAttribLocation(prog.program, 'aInstance');
        gl.enableVertexAttribArray(li);
        gl.vertexAttribPointer(li, 4, gl.FLOAT, false, 64, 0);
        gl.vertexAttribDivisor(li, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.cbuf);
        const lc = gl.getAttribLocation(prog.program, 'aColor');
        gl.enableVertexAttribArray(lc);
        gl.vertexAttribPointer(lc, 4, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(lc, 1);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, roadSegmentBuf.idx);
        gl.drawElementsInstanced(gl.TRIANGLES, roadSegmentBuf.count, gl.UNSIGNED_SHORT, 0, entry.count);
        gl.vertexAttribDivisor(li, 0);
        gl.vertexAttribDivisor(lc, 0);
        gl.uniform1i(prog.loc.uInstanced, 0);
      }

      // world meshes (mode 0): terrain (elevated) then roads on top
      for (const entry of chunkTerrainBufs.values()) drawMesh(entry.buf, 0x3b6b3b, 0);
      drawMesh(groundBuf, 0x3b6b3b, 0);
      for (const entry of chunkRoadInstances.values()) drawRoadInstances(entry);
      // road markings (center/lane lines) drawn on top of the road surface
      for (const ch of chunkManager.activeChunks()) {
        const k = DA.chunks.chunkKey(ch.cx, ch.cz);
        const entry = chunkRoadMarkings.get(k);
        if (entry) drawRoadMarkings(entry);
      }
      // roadside props (trees, signs, buildings, ...): one instanced draw per
      // loaded chunk instead of one draw per prop.
      for (const ch of chunkManager.activeChunks()) {
        const k = DA.chunks.chunkKey(ch.cx, ch.cz);
        const entry = chunkPropInstances.get(k);
        if (entry) drawPropInstances(entry);
      }
      // reset uCarPos to the vehicle (props/traffic set it per-object above)
      gl.uniform3f(prog.loc.uCarPos, st.x, st.y, st.z);
      // vehicle (mode 1), scaled box — body tints toward dark/damaged as damage rises
      const carScale = spec.wheelbase * 1.4;
      const dmg = Math.max(0, Math.min(1, vehicle.damage || 0));
      const bodyColor = blendColor(0xcc3333, 0x2e0a0a, dmg * 0.75);
      const glassColor = blendColor(0x88aacc, 0x3a3a44, dmg * 0.5);
      drawMesh(carBodyBuf, bodyColor, 1, st.yaw, carScale);
      drawMesh(carGlassBuf, glassColor, 1, st.yaw, carScale);
      drawMesh(carWheelsBuf, 0x222222, 1, st.yaw, carScale);

      // traffic: simple oriented boxes on the road, culled to a ring around
      // the player so we never draw (or pay for) distant vehicles.
      const cullX = st.x, cullZ = st.z;
      for (let i = 0; i < traffic.vehicles.length; i++) {
        const tv = traffic.vehicles[i];
        const dx = tv.position.x - cullX, dz = tv.position.z - cullZ;
        if (dx * dx + dz * dz > 900 * 900) continue;
        const y = terrain.terrainHeight(tv.position.x, tv.position.z) + 0.4;
        // bump the traffic car's y up by the drawMesh origin offset: drawMesh
        // centers on the origin, so translate via a tiny position offset in yaw.
        gl.uniform3f(prog.loc.uCarPos, tv.position.x, y, tv.position.z);
        drawMesh(carBodyBuf, trafficColors[(tv.id | 0) % trafficColors.length], 1, tv.yaw || 0, TRAFFIC_SCALE);
      }
      gl.uniform3f(prog.loc.uCarPos, st.x, st.y, st.z);
      // weather overlay (rain) drawn on top of the world
      weather.draw();
    }

    // --- Flow wiring ---
    const origShow = flow.show.bind(flow);
    flow.show = function (name) {
      origShow(name);
      if (name === 'drive') { hud.show(); if (touchControls) touchControls.show(); running = true; paused = false; last = performance.now(); traffic.spawn(); startAudio(); }
      else { hud.hide(); if (touchControls) touchControls.hide(); stopAudio(); running = (name === 'pause'); }
    };

    // pause on Escape during drive
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Escape' && flow.current() === 'drive') flow.show('pause');
      if (e.code === 'Escape' && flow.current() === 'pause') flow.show('drive');
    });

    flow.show('boot');
    running = false;
    requestAnimationFrame(frame);
    return { flow: flow, get vehicle() { return vehicle; }, get spec() { return spec; }, terrain: terrain, network: network, traffic: traffic, loadVehicle: loadVehicle };
  }

  return { start: start };
});
