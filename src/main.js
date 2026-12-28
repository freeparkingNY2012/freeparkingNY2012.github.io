/*
 * main.js — Drive America game controller.
 *
 * Owns: boot/menu flow, fixed-step game loop, traffic + police AI, HUD,
 * minimap, localStorage saves, settings application. Rendering/physics are
 * delegated to DA.view / DA.vehicle (DOM-free cores, Node-testable).
 */
(function (global) {
  'use strict';
  const DA = global.DA || (global.DA = {});
  const $ = (id) => document.getElementById(id);
  const clamp = DA.math.clamp;

  const SAVE_KEY = 'drive-america-save-v1';
  const CAR_COLORS = [
    [0.55, 0.08, 0.08], [0.08, 0.2, 0.55], [0.75, 0.75, 0.76], [0.06, 0.06, 0.07],
    [0.1, 0.35, 0.15], [0.85, 0.5, 0.08], [0.3, 0.15, 0.45], [0.65, 0.62, 0.55],
  ];
  const TRAFFIC_COLORS = [
    [0.6, 0.6, 0.62], [0.15, 0.3, 0.6], [0.6, 0.12, 0.12], [0.12, 0.12, 0.13],
    [0.55, 0.5, 0.45], [0.2, 0.4, 0.25], [0.7, 0.55, 0.15], [0.35, 0.35, 0.38],
  ];
  const WEATHER_GRIP = { clear: 1.0, overcast: 0.9, rain: 0.68, foggy: 0.95 };
  const TIME_PRESETS = [10.5, 17.4, 19.6, 23.2, 6.4];

  const G = {
    mode: 'menu', // menu | driving | paused
    renderer: null,
    world: null,
    spec: null, vehicleId: 'mustang_gt', colorIdx: 0,
    state: null, // vehicle physics state
    playerParts: null, policeOverlay: null,
    traffic: [], police: null,
    timeOfDay: 10.5, weather: 'clear', quality: 'medium',
    camMode: 'chase', lightsOverride: false,
    assists: { abs: true, traction: true, stability: true },
    odo: 0, driveTime: 0, saveTimer: 0,
    input: null, audio: null,
    hudEls: {},
    mmCtx: null,
    lastTs: 0, acc: 0,
    seed: 'ROUTE-66',
  };

  function toast(msg, ms) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), ms || 2600);
  }

  function fmtClock(h) {
    const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
    const ap = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    return h12 + ':' + String(mm).padStart(2, '0') + ' ' + ap;
  }

  function showFatal(msg) {
    const f = $('fatal');
    f.querySelector('.fatal-msg').textContent = msg;
    f.classList.add('show');
  }

  // ---------- world / vehicle setup ----------
  function buildWorld(seed) {
    G.world = DA.world.generateWorld(seed, { lanes: 1, length: 4200 });
    G.renderer.loadWorld(G.world);
    G.traffic = [];
    G.police = null;
  }

  function spawnPlayer(fromSave) {
    const spec = DA.vehicles.getVehicle(G.vehicleId);
    G.spec = spec;
    let st;
    if (fromSave) {
      st = DA.vehicle.createVehicleState(spec, G.world, {
        x: fromSave.x, y: fromSave.y, z: fromSave.z, heading: fromSave.heading,
      });
      st.u = fromSave.u || 0;
    } else {
      st = DA.vehicle.createVehicleState(spec, G.world, G.world.spawn);
    }
    G.state = st;
    if (G.playerParts) {
      // free old GPU meshes
      DA.gl.deleteMesh(G.renderer.gl, G.playerParts.body);
      DA.gl.deleteMesh(G.renderer.gl, G.playerParts.emissive);
      DA.gl.deleteMesh(G.renderer.gl, G.playerParts.wheel);
    }
    G.playerParts = G.renderer.buildCarMeshes(spec, CAR_COLORS[G.colorIdx]);
    G.policeOverlay = G.renderer.buildPoliceMeshes(spec);
    G.renderer.camSmooth = null;
    G.renderer.orbitYaw = Math.PI + (st.heading || 0);
    G.odo = fromSave && fromSave.odo ? fromSave.odo : 0;
  }

  function trafficPartsVariant(variant) {
    const spec = DA.vehicles.getVehicle(['civic_si', 'mustang_gt', 'f150'][variant % 3]);
    const color = TRAFFIC_COLORS[variant % TRAFFIC_COLORS.length];
    return G.renderer.buildCarMeshes(spec, color);
  }

  let trafficVariants = [];
  function initTraffic() {
    trafficVariants = [0, 1, 2].map(trafficPartsVariant);
    const rng = DA.rng.createRng('traffic-' + G.seed);
    const total = G.world.length;
    const playerS = playerArcS();
    for (let i = 0; i < 12; i++) {
      const dir = rng.chance(0.5) ? 1 : -1;
      let s = clamp(playerS + rng.range(-1300, 1300), 80, total - 80);
      G.traffic.push(makeTrafficCar(s, dir, rng.range(16, 27), i % 3));
    }
    // police cruiser (starts parked ahead, will pursue when close)
    G.police = makeTrafficCar(clamp(playerS + 300, 80, total - 80), 1, 0, 0);
    G.police.isPolice = true;
    G.police.tint = [0.92, 0.92, 0.94];
    G.police.stoppedTimer = 0;
    G.police.announced = false;
  }

  function makeTrafficCar(s, dir, speed, variant) {
    return {
      s, dir, speed: speed || 0, targetSpeed: speed || 0,
      parts: trafficVariants[variant], variant,
      laneOffset: dir > 0 ? G.world.halfWidth * 0.5 : -G.world.halfWidth * 0.5,
      wheelSpin: 0, x: 0, y: 0, z: 0, heading: 0,
      tint: [1, 1, 1],
    };
  }

  function pointAtS(world, s, laneOffset) {
    const pts = world.points;
    const f = clamp(s / world.ds, 0, pts.length - 1.001);
    const i = Math.floor(f), t = f - i;
    const p0 = pts[i], p1 = pts[Math.min(pts.length - 1, i + 1)];
    const x = DA.math.lerp(p0.x, p1.x, t), y = DA.math.lerp(p0.y, p1.y, t), z = DA.math.lerp(p0.z, p1.z, t);
    const nx = DA.math.lerp(p0.nx, p1.nx, t), nz = DA.math.lerp(p0.nz, p1.nz, t);
    const tx = DA.math.lerp(p0.tx, p1.tx, t), tz = DA.math.lerp(p0.tz, p1.tz, t);
    return {
      x: x + nx * laneOffset, y, z: z + nz * laneOffset,
      heading: Math.atan2(tz, tx),
    };
  }

  function playerArcS() {
    const st = G.state;
    if (!st || !G.world) return 0;
    const near = DA.world.nearestPoint(G.world, st.x, st.z);
    return near.index * G.world.ds;
  }

  function updateTraffic(dt, playerS) {
    const world = G.world;
    const rng = updateTraffic._rng || (updateTraffic._rng = DA.rng.createRng(987654));
    const cars = G.traffic;
    for (const c of cars) {
      // simple car-following within same direction
      let desired = c.targetSpeed;
      for (const o of cars) {
        if (o === c || o.dir !== c.dir) continue;
        const gap = (o.s - c.s) * c.dir;
        if (gap > 0 && gap < 34) desired = Math.min(desired, o.speed * clamp(gap / 30, 0.25, 1));
      }
      const lead = c.dir > 0 ? c.speed : -c.speed;
      c.speed += clamp(desired - c.speed, -9 * dt, 4.5 * dt);
      c.s += c.speed * c.dir * dt;
      if (c.s < 40 || c.s > world.length - 40 || Math.abs(c.s - playerS) > 1550) {
        const side = rng.chance(0.5) ? 1 : -1;
        c.s = clamp(playerS + side * rng.range(1000, 1450), 60, world.length - 60);
        c.dir = rng.chance(0.55) ? (side > 0 ? 1 : -1) : (rng.chance(0.5) ? 1 : -1);
        c.laneOffset = c.dir > 0 ? world.halfWidth * 0.5 : -world.halfWidth * 0.5;
        c.speed = c.targetSpeed;
      }
      const p = pointAtS(world, c.s, c.laneOffset);
      c.x = p.x; c.y = p.y; c.z = p.z;
      c.heading = p.heading + (c.dir > 0 ? 0 : Math.PI);
      c.wheelSpin += (c.speed * dt) / c.parts.spec.wheelRadius;
      c.steerAngle = 0;
    }
    // police pursuit
    const pol = G.police;
    if (pol) {
      const st = G.state;
      const distBehind = playerS - pol.s;
      let want = 0;
      if (distBehind > 25) want = Math.abs(st.u) + clamp(distBehind * 0.12, 0, 22);
      else if (distBehind < 6) want = Math.max(0, Math.abs(st.u) - 4);
      else want = Math.abs(st.u);
      pol.speed += clamp(want * (pol.dir > 0 ? 1 : 1) - pol.speed, -14 * dt, 10 * dt);
      if (pol.dir < 0) pol.dir = 1;
      pol.s += pol.speed * dt;
      pol.laneOffset = world.halfWidth * 0.5;
      pol.s = clamp(pol.s, 30, world.length - 30);
      const p = pointAtS(world, pol.s, pol.laneOffset);
      pol.x = p.x; pol.y = p.y; pol.z = p.z; pol.heading = p.heading;
      pol.wheelSpin += (pol.speed * dt) / pol.parts.spec.wheelRadius;
      const phase = (performance.now() / 180) % 2;
      pol.policeTint = phase < 1 ? [2.2, 0.15, 0.15] : [0.15, 0.3, 2.2];
      pol.policeBoost = 1.6;
      // pulled-over detection
      const gapM = Math.abs(playerS - pol.s);
      if (gapM < 45 && Math.abs(st.u) < 2.5) {
        pol.stoppedTimer += dt;
        if (pol.stoppedTimer > 2.2 && !pol.announced) {
          pol.announced = true;
          toast('🚔 Officer says: "License and registration, please." Press R to roll on.', 5000);
        }
      } else {
        pol.stoppedTimer = 0;
        if (Math.abs(st.u) > 4) pol.announced = false;
      }
    }
  }

  // ---------- HUD / minimap ----------
  function cacheHud() {
    G.hudEls = {
      speed: $('hudSpeed'), gear: $('hudGear'), rpmFill: $('hudRpmFill'),
      odo: $('hudOdo'), clock: $('hudClock'), weather: $('hudWeather'),
      offroad: $('offroad'), banner: $('banner'), mph: $('hudMph'),
      fps: $('fpsLine'), cam: $('hudCam'),
    };
    G.mmCtx = $('minimap').getContext('2d');
  }

  function gearLabel(st) {
    if (st.reversing || st.u < -0.3) return 'R';
    if (Math.abs(st.u) < 0.3 && st.throttle < 0.05) return 'N';
    return String(st.gear + 1);
  }

  function updateHud() {
    const st = G.state, el = G.hudEls;
    if (!st || !el.speed) return;
    el.speed.textContent = Math.round(Math.abs(st.speedMph));
    el.mph.textContent = 'mph';
    el.gear.textContent = gearLabel(st);
    const rpmPct = clamp((st.rpm - 800) / (G.spec.redlineRpm - 800), 0, 1) * 100;
    el.rpmFill.style.width = rpmPct.toFixed(1) + '%';
    el.rpmFill.style.background = rpmPct > 88 ? '#e33' : rpmPct > 70 ? '#e90' : '#3a6';
    el.odo.textContent = (G.odo / 1609.34).toFixed(1) + ' mi';
    el.clock.textContent = fmtClock(G.timeOfDay);
    el.weather.textContent = (G.weather || 'clear').replace(/^./, (c) => c.toUpperCase());
    el.cam.textContent = { chase: 'Chase cam', hood: 'Hood cam', orbit: 'Orbit cam', cinematic: 'Cinematic' }[G.camMode];
    el.offroad.style.opacity = st.onRoad ? '0' : '1';
    const pol = G.police;
    const playerS = playerArcS();
    const pursuing = pol && Math.abs(st.u) > 6 && Math.abs(playerS - pol.s) < 220 && pol.s < playerS + 30;
    el.banner.textContent = pursuing ? '🚔 POLICE PURSUIT — pull over or hit R to roll on' : '';
    el.banner.style.opacity = pursuing ? '1' : '0';
    if (G.renderer) {
      el.fps.textContent = (1000 / Math.max(1, lastFrameMs)).toFixed(0) + ' fps · ' +
        G.renderer.ctx.api + ' · ' + G.renderer.drawCalls + ' calls';
    }
  }

  let lastFrameMs = 16;
  function drawMinimap() {
    const ctx = G.mmCtx;
    if (!ctx || !G.world || !G.state) return;
    const W = 176, H = 176, cx = W / 2, cy = H / 2, scale = 0.32;
    const st = G.state;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(8,12,10,0.55)';
    ctx.beginPath(); ctx.arc(cx, cy, 86, 0, Math.PI * 2); ctx.fill();
    const h = st.heading;
    const fx = Math.cos(h), fz = Math.sin(h);
    const rx = fz, rz = -fx; // right vector (matches velocity v dir)
    function proj(x, z) {
      const dx = x - st.x, dz = z - st.z;
      const right = dx * rx + dz * rz;
      const fwd = dx * fx + dz * fz;
      return [cx + right * scale, cy - fwd * scale];
    }
    ctx.strokeStyle = 'rgba(90,200,140,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let pen = false;
    const pts = G.world.points;
    for (let i = 0; i < pts.length; i += 2) {
      const [sx, sy] = proj(pts[i].x, pts[i].z);
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) { pen = false; continue; }
      if (!pen) { ctx.moveTo(sx, sy); pen = true; } else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    // traffic dots
    ctx.fillStyle = '#ffd54d';
    for (const c of G.traffic) {
      const [sx, sy] = proj(c.x, c.z);
      if (sx > 4 && sx < W - 4 && sy > 4 && sy < H - 4) ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
    }
    if (G.police) {
      const [sx, sy] = proj(G.police.x, G.police.z);
      if (sx > 2 && sx < W - 2 && sy > 2 && sy < H - 2) {
        ctx.fillStyle = (Math.floor(performance.now() / 200) % 2) ? '#f33' : '#35f';
        ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // player triangle
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8); ctx.lineTo(cx - 6, cy + 6); ctx.lineTo(cx + 6, cy + 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, 86, 0, Math.PI * 2); ctx.stroke();
  }

  // ---------- save ----------
  function saveGame() {
    if (!G.state || G.mode !== 'driving') return;
    try {
      const st = G.state;
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        seed: G.seed, vehicleId: G.vehicleId, colorIdx: G.colorIdx,
        x: st.x, y: st.y, z: st.z, heading: st.heading, u: st.u,
        timeOfDay: G.timeOfDay, weather: G.weather, quality: G.quality, odo: G.odo,
      }));
    } catch (e) { /* storage unavailable */ }
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  // ---------- flow ----------
  function enterDriving(fromSaveData) {
    G.audio.start();
    $('menu').classList.remove('open');
    $('pauseMenu').classList.remove('open');
    $('hud').classList.add('open');
    G.mode = 'driving';
    G.camMode = 'chase';
    G.renderer.camSmooth = null;
    G.lastTs = performance.now();
    if (fromSaveData) {
      const seed = $('seedInput').value.trim() || G.seed;
      G.seed = seed;
      buildWorld(seed);
      spawnPlayer(fromSaveData);
      initTraffic();
      if (fromSaveData.timeOfDay !== undefined) G.timeOfDay = fromSaveData.timeOfDay;
      if (fromSaveData.weather) G.weather = fromSaveData.weather;
      toast('Welcome back, driver. W/↑ to roll.', 3000);
    } else {
      toast('Ignition on. W/↑ gas · S/↓ brake · A/D steer · C camera · Esc pause', 4200);
    }
  }

  function startFresh() {
    const seed = $('seedInput').value.trim() || 'ROUTE-66';
    G.seed = seed;
    G.quality = $('qualitySel').value || 'medium';
    G.weather = $('weatherSel').value || 'clear';
    G.renderer.setQuality(G.quality);
    buildWorld(seed);
    spawnPlayer(null);
    initTraffic();
    enterDriving(null);
  }

  function continueGame() {
    const sv = loadSave();
    if (!sv) return;
    G.seed = sv.seed || 'ROUTE-66';
    G.vehicleId = sv.vehicleId || 'mustang_gt';
    G.colorIdx = sv.colorIdx || 0;
    G.quality = sv.quality || 'medium';
    $('seedInput').value = G.seed;
    $('qualitySel').value = G.quality;
    G.renderer.setQuality(G.quality);
    enterDriving(sv);
  }

  function rebuildMenuWorld() {
    const seed = $('seedInput').value.trim() || 'ROUTE-66';
    G.seed = seed;
    buildWorld(seed);
    spawnPlayer(null);
    initTraffic();
  }

  function openPause() {
    if (G.mode !== 'driving') return;
    G.mode = 'paused';
    $('pauseMenu').classList.add('open');
    $('pauseQuality').value = G.quality;
    $('pauseWeather').value = G.weather;
    $('timeSlider').value = G.timeOfDay;
    $('timeLabel').textContent = fmtClock(G.timeOfDay);
    $('absChk').checked = G.assists.abs;
    $('tcsChk').checked = G.assists.traction;
    $('stabChk').checked = G.assists.stability;
    saveGame();
  }
  function closePause() {
    if (G.mode !== 'paused') return;
    G.mode = 'driving';
    $('pauseMenu').classList.remove('open');
    G.lastTs = performance.now();
    G.acc = 0;
  }

  function resetCarToRoad() {
    const st = G.state;
    const near = DA.world.nearestPoint(G.world, st.x, st.z);
    const p = near.point;
    st.x = p.x; st.z = p.z; st.y = p.y + 0.55;
    st.heading = p.theta; st.u = 0; st.v = 0; st.r = 0;
    st._suspV = 0;
    if (G.police) { G.police.s = clamp(playerArcS() - 160, 40, G.world.length - 40); G.police.announced = false; G.police.stoppedTimer = 0; }
    G.renderer.camSmooth = null;
    toast('Back on the road.', 1800);
  }

  // ---------- main loop ----------
  function frame(ts) {
    requestAnimationFrame(frame);
    const dtReal = clamp((ts - G.lastTs) / 1000, 0, 0.05);
    G.lastTs = ts;
    lastFrameMs = dtReal * 1000;
    if (!G.renderer || !G.state) return;

    const input = G.input;
    input.update(dtReal);

    // global keys
    if (G.mode === 'driving') {
      if (input.anyPressedEscapeOrP()) { openPause(); }
      if (input.consumePressed('KeyC') || input.consumePressed('KeyV')) {
        const modes = ['chase', 'hood', 'orbit', 'cinematic'];
        G.camMode = modes[(modes.indexOf(G.camMode) + 1) % modes.length];
        G.renderer.camSmooth = null;
        toast('Camera: ' + G.camMode, 1200);
      }
      if (input.consumePressed('KeyL')) {
        G.lightsOverride = !G.lightsOverride;
        toast('Headlights ' + (G.lightsOverride ? 'on' : 'auto'), 1200);
      }
      if (input.consumePressed('KeyR')) resetCarToRoad();
      if (input.consumePressed('KeyT')) {
        const presets = TIME_PRESETS;
        let nx = presets.find((p) => p > G.timeOfDay + 0.4);
        G.timeOfDay = nx === undefined ? presets[0] : nx;
        toast('Time: ' + fmtClock(G.timeOfDay), 1400);
      }
      if (input.consumePressed('KeyM')) {
        const m = $('muteChk').checked;
        $('muteChk').checked = !m;
        G.audio.setMuted(!m);
      }
      if (input.consumePressed('KeyF')) {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen().catch(() => {});
      }
    } else if (G.mode === 'paused') {
      if (input.anyPressedEscapeOrP()) closePause();
    }

    const st = G.state;
    const paused = G.mode === 'paused';

    if (!paused && G.mode === 'driving') {
      // fixed-step physics accumulator (120 Hz outer, 240 Hz inner in vehicle)
      G.acc += dtReal;
      const step = 1 / 120;
      const grip = WEATHER_GRIP[G.weather] || 1;
      let guard = 0;
      while (G.acc >= step && guard++ < 12) {
        DA.vehicle.stepVehicle(st, {
          throttle: input.throttle, brake: input.brake, steer: input.steer,
          handbrake: input.handbrake,
        }, step, G.world, { assists: G.assists, gripScale: grip });
        G.acc -= step;
      }
      G.odo += Math.abs(st.u) * dtReal;
      G.driveTime += dtReal;
      G.saveTimer += dtReal;
      if (G.saveTimer > 15) { G.saveTimer = 0; saveGame(); }
    } else if (G.mode === 'menu' && !paused) {
      // parked attract: keep engine idle visuals; traffic flows
      G.driveTime += dtReal;
    }

    const playerS = playerArcS();
    if (!paused) updateTraffic(dtReal, playerS);

    // audio
    if (G.audio && G.audio.started) {
      G.audio.update({
        rpm: st.rpm, u: st.u, v: st.v, throttle: input.throttle,
        horn: !!input.keys.KeyH || !!input.keys.KeyQ,
      });
    }

    // render
    const trafficView = G.traffic.map((c) => ({
      x: c.x, y: c.y, z: c.z, heading: c.heading, parts: c.parts,
      wheelSpin: c.wheelSpin, steerAngle: 0, tint: c.tint || [1, 1, 1],
    }));
    const polView = null;
    if (G.police) {
      const p = G.police;
      trafficView.push({
        x: p.x, y: p.y, z: p.z, heading: p.heading,
        parts: p.parts, wheelSpin: p.wheelSpin, steerAngle: 0,
        tint: p.tint || [1, 1, 1],
        policeMesh: G.policeOverlay, policeTint: p.policeTint || [2, 0.2, 0.2], policeBoost: 1.8,
      });
    }
    G.renderer.render({
      player: {
        x: st.x, y: st.y - 0.55, z: st.z, heading: st.heading,
        pitch: st.pitch, roll: st.roll, parts: G.playerParts,
        wheelSpin: st.wheelSpin, steerAngle: st.steer * 0.45,
      },
      traffic: trafficView,
      timeOfDay: G.timeOfDay,
      weather: G.weather,
      lightsOn: G.lightsOverride,
      camMode: G.mode === 'menu' ? 'cinematic' : G.camMode,
      dt: dtReal,
    });

    if (G.mode === 'driving' && !paused) {
      updateHud();
      drawMinimap();
    }
  }

  // ---------- UI wiring ----------
  function buildMenu() {
    const grid = $('vehicleGrid');
    grid.innerHTML = '';
    for (const v of DA.vehicles.CATALOG) {
      const card = document.createElement('div');
      card.className = 'vcard' + (v.id === G.vehicleId ? ' sel' : '');
      card.dataset.id = v.id;
      card.innerHTML =
        '<div class="vname">' + v.name + '</div>' +
        '<div class="vclass">' + v.cls + '</div>' +
        '<div class="vstats">' + Math.round(v.powerKw * 1.341) + ' hp · ' + v.mass + ' kg · ' +
        v.drive.toUpperCase() + '</div>' +
        '<div class="vest">' + (v.verified ? '✓ verified specs' : '∼ estimated specs') + '</div>';
      card.addEventListener('click', () => {
        G.vehicleId = v.id;
        grid.querySelectorAll('.vcard').forEach((c) => c.classList.remove('sel'));
        card.classList.add('sel');
        spawnPlayer(null);
      });
      grid.appendChild(card);
    }
    const crow = $('colorRow');
    crow.innerHTML = '';
    CAR_COLORS.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'swatch' + (i === G.colorIdx ? ' sel' : '');
      b.style.background = 'rgb(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ')';
      b.addEventListener('click', () => {
        G.colorIdx = i;
        crow.querySelectorAll('.swatch').forEach((s) => s.classList.remove('sel'));
        b.classList.add('sel');
        spawnPlayer(null);
      });
      crow.appendChild(b);
    });
  }

  function wireTouch() {
    const bind = (id, prop) => {
      const el = $(id);
      if (!el) return;
      const on = (e) => { e.preventDefault(); G.input.touch[prop] = true; el.classList.add('on'); };
      const off = (e) => { e.preventDefault(); G.input.touch[prop] = false; el.classList.remove('on'); };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('pointercancel', off);
    };
    bind('tLeft', 'left'); bind('tRight', 'right');
    bind('tGas', 'gas'); bind('tBrake', 'brake'); bind('tHand', 'handbrake');
  }

  function wireOrbitDrag(canvas) {
    let dragging = false, lx = 0, ly = 0;
    canvas.addEventListener('pointerdown', (e) => {
      if (G.camMode === 'orbit' || G.camMode === 'cinematic') {
        dragging = true; lx = e.clientX; ly = e.clientY;
        canvas.setPointerCapture(e.pointerId);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      G.renderer.orbitYaw -= dx * 0.006;
      G.renderer.orbitPitch = clamp(G.renderer.orbitPitch + dy * 0.005, 0.05, 1.35);
    });
    const end = () => { dragging = false; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => {
      if (G.camMode === 'orbit' || G.camMode === 'cinematic') {
        G.renderer.orbitDist = clamp(G.renderer.orbitDist + Math.sign(e.deltaY) * 1.2, 5, 40);
      }
    }, { passive: true });
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (G.renderer && G.renderer.resize) G.renderer.resize(w, h);
  }

  function boot() {
    const canvas = $('gl');
    G.input = DA.inputMod.createInput();
    G.audio = DA.audioMod.createAudio();
    cacheHud();

    const renderer = DA.view.createRenderer(canvas, { antialias: true });
    if (!renderer) {
      showFatal('WebGL is not available in this browser, so Drive America cannot render the 3D world. ' +
        'Try a recent Chrome, Edge, Firefox, or Safari with hardware acceleration enabled.');
      return;
    }
    G.renderer = renderer;
    const caps = renderer.capabilities();
    $('capsLine').textContent =
      (caps.isWebGL2 ? 'WebGL2' : 'WebGL1 (fallback)') + ' · ' + caps.renderer + ' · max tex ' + caps.maxTextureSize;

    // seed default from date for variety
    const saved = loadSave();
    if (!saved) {
      const d = new Date();
      $('seedInput').value = 'US-' + (d.getMonth() + 1) + '-' + d.getDate() + '-' + (d.getFullYear() % 100);
    } else {
      $('continueBtn').classList.add('show');
      $('seedInput').value = saved.seed || 'ROUTE-66';
      G.vehicleId = saved.vehicleId || 'mustang_gt';
      G.colorIdx = saved.colorIdx || 0;
    }

    buildMenu();
    rebuildMenuWorld();
    wireTouch();
    wireOrbitDrag(canvas);
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('beforeunload', saveGame);

    // menu buttons
    $('driveBtn').addEventListener('click', startFresh);
    $('continueBtn').addEventListener('click', continueGame);
    $('regenBtn').addEventListener('click', () => {
      const s = $('seedInput').value.trim();
      if (s) { rebuildMenuWorld(); toast('New world generated from seed “' + s + '”.', 2200); }
    });
    $('howBtn').addEventListener('click', () => $('helpModal').classList.add('open'));
    $('helpClose').addEventListener('click', () => $('helpModal').classList.remove('open'));
    $('seedInput').addEventListener('change', () => rebuildMenuWorld());

    // pause controls
    $('resumeBtn').addEventListener('click', closePause);
    $('restartBtn').addEventListener('click', () => {
      $('pauseMenu').classList.remove('open');
      G.mode = 'driving';
      spawnPlayer(null);
      initTraffic();
      G.renderer.camSmooth = null;
      toast('Restarted from spawn.', 1800);
    });
    $('quitBtn').addEventListener('click', () => {
      saveGame();
      G.mode = 'menu';
      $('pauseMenu').classList.remove('open');
      $('hud').classList.remove('open');
      $('menu').classList.add('open');
      G.renderer.camSmooth = null;
    });
    $('pauseQuality').addEventListener('change', (e) => {
      G.quality = e.target.value;
      G.renderer.setQuality(G.quality);
      resize();
    });
    $('pauseWeather').addEventListener('change', (e) => {
      G.weather = e.target.value;
      toast('Weather: ' + G.weather + ' (grip ' + Math.round((WEATHER_GRIP[G.weather] || 1) * 100) + '%)', 2000);
    });
    $('timeSlider').addEventListener('input', (e) => {
      G.timeOfDay = parseFloat(e.target.value);
      $('timeLabel').textContent = fmtClock(G.timeOfDay);
    });
    $('absChk').addEventListener('change', (e) => { G.assists.abs = e.target.checked; });
    $('tcsChk').addEventListener('change', (e) => { G.assists.traction = e.target.checked; });
    $('stabChk').addEventListener('change', (e) => { G.assists.stability = e.target.checked; });
    $('muteChk').addEventListener('change', (e) => G.audio.setMuted(e.target.checked));

    G.lastTs = performance.now();
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
