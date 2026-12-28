// Drive America — main glue: boot, state machine, fixed-step loop, cameras, environment,
// benchmark, quality/adaptive resolution (Phases 2–11 v1). Browser-only entry point.

import { Renderer } from './renderer.js';
import { createWorld, pointAtLoop } from './world.js';
import { getVehicle, VEHICLES } from './vehicles.js';
import { createVehicleState, stepVehicle, PROFILES } from './physics.js';
import { TrafficSystem } from './traffic.js';
import { SaveStore, defaultSave } from './save.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { GameUI } from './ui.js';
import { clamp, lerp, smoothstep, wrapAngle } from './rng.js';

const FIXED_DT = 1 / 120;
const QUALITY_PRESETS = {
  low: { renderScale: 0.55, shadows: false, shadowSize: 1024, vegetation: 0.35, traffic: 0.4, rainParticles: false },
  medium: { renderScale: 0.8, shadows: true, shadowSize: 1024, vegetation: 0.65, traffic: 0.75, rainParticles: true },
  high: { renderScale: 1.0, shadows: true, shadowSize: 2048, vegetation: 1.0, traffic: 1.0, rainParticles: true },
  ultra: { renderScale: 1.25, shadows: true, shadowSize: 4096, vegetation: 1.0, traffic: 1.4, rainParticles: true },
};
const CAMERA_ORDER = ['chase', 'hood', 'cockpit', 'orbit', 'free'];
const tick = () => new Promise((r) => setTimeout(r, 10));

function angleLerp(a, b, t) {
  return a + wrapAngle(b - a) * t;
}

class Game {
  constructor() {
    this.canvas = document.getElementById('gl');
    this.mode = 'boot'; // boot|menu|garage|world|settings|bench|driving|paused
    this.settingsReturn = 'menu';
    this.benchReturn = 'menu';
    this.save = null;
    this.renderer = null;
    this.ui = null;
    this.input = null;
    this.audio = new AudioEngine();
    this.world = null;
    this.worldSeed = null;
    this.props = null;
    this.traffic = null;
    this.policeDef = getVehicle('challenger-hellcat');
    this.playerDef = getVehicle('mustang-gt');
    this.player = null;
    this.paints = {};
    this.lightsOn = false;
    this.tod = 10.5;
    this.weather = 'clear';
    this.wetness = 0;
    this.simTime = 0;
    this.driveTime = 0;
    this.topSpeedKph = 0;
    this.accumulator = 0;
    this.lastTs = 0;
    this.frameMsEma = 16;
    this.fpsEma = 60;
    this.adaptiveScale = 1.0;
    this._adaptiveTimer = 0;
    this._lastShadowSize = 0;
    this._lastCanvasW = 0;
    this._lastCanvasH = 0;
    this.camPos = [0, 60, 220];
    this.camYaw = 0;
    this.camTargetPos = null;
    this.freeCam = { pos: [0, 30, 120], yaw: 0, pitch: -0.2 };
    this.bench = null;
    this.debugLogLines = [];
    this.profile = { ...PROFILES.assisted };
    this.touchUi = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    this._rumbleTimer = 0;
    this._gpStatusTimer = 0;
  }

  log(line) {
    this.debugLogLines.push(line);
    if (this.debugLogLines.length > 4) this.debugLogLines.shift();
  }

  async boot() {
    const ui = this.ui = new GameUI({
      onAction: (a, payload) => this.onAction(a, payload),
      onSettings: (partial) => this.onSettings(partial),
    });
    ui.setBoot(4, 'Detecting renderer…');
    await tick();
    try {
      this.renderer = new Renderer(this.canvas);
    } catch (e) {
      console.error(e);
      ui.setBoot(100, 'WebGL2 unavailable.');
      ui.showUnsupported();
      return;
    }
    // save
    let storage = null;
    try { storage = window.localStorage; storage.setItem('__da_probe__', '1'); storage.removeItem('__da_probe__'); }
    catch (e) { storage = null; }
    this.save = new SaveStore(storage);
    this.save.load();
    const save = this.save.data;
    this.paints = save.paints || {};
    this.tod = (save.world && save.world.tod != null) ? save.world.tod : save.settings.timeOfDay;
    this.weather = save.settings.weather || 'clear';
    this.playerDef = getVehicle(save.vehicleId);

    this.input = new Input(save.input.bindings);
    ui.setInput(this.input);
    this.input.bindTouchButtons();

    ui.setBoot(18, 'Generating procedural world…');
    await tick();
    this.buildWorld(save.world.seed || 'route66');
    ui.setBoot(55, 'Placing roadside detail…');
    await tick();
    this.resetPlayer();

    ui.syncSettings(save);
    ui.syncWorldSetup({
      seed: save.world.seed || 'route66', tod: this.tod,
      weather: this.weather, profile: save.settings.simProfile,
    });
    ui.buildGarage(save.vehicleId, this.paintFor(this.playerDef.id));
    ui.setHudPreset(save.settings.hudPreset || 'casual');
    this.applyProfile();
    this.applyEffective(true);
    $('menu-save-state').textContent = storage ? 'Save loaded (this browser)' : 'Save in memory only (storage unavailable)';
    this.log('World ready · seed ' + this.worldSeed);

    window.addEventListener('resize', () => this.resizeCanvas());
    this.canvas.addEventListener('pointerdown', () => { this.audio.init(); this.audio.resume(); this._startFreeDrag(); });
    window.addEventListener('pointermove', (e) => this._moveFreeDrag(e));
    window.addEventListener('pointerup', () => { this._dragFree = null; });

    ui.setBoot(100, 'Ready.');
    await tick();
    this.mode = 'menu';
    ui.show('screen-menu');
    this.lastTs = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  paintFor(id) {
    const def = getVehicle(id);
    return this.paints[id] || def.paint || '#888888';
  }

  buildWorld(seed) {
    this.worldSeed = String(seed);
    this.world = createWorld(this.worldSeed);
    this.props = this.world.propPlacement();
    this.renderer.buildWorld(this.world, this.props);
    const trafficDefs = VEHICLES.filter((v) => ['mustang-gt', 'gr-supra', 'model3-performance', 'porsche-911'].includes(v.id));
    this.traffic = new TrafficSystem(this.world, trafficDefs, this.worldSeed, this.save ? this.save.data.settings.traffic : 1.0);
    this.traffic.spawnPolice(this.policeDef);
    this.traffic.onPlayerStopped = () => {
      this.ui.centerMessage('Police stopped you for speeding. Slow down and drive on.', 4);
      this.audioRumble(0.6, 300);
      this.log('Police stop completed');
    };
    this.wetness = this.weather === 'rain' ? 0.85 : 0;
  }

  resetPlayer() {
    const spawn = this.world.spawnPoint();
    this.player = createVehicleState(this.playerDef, spawn);
    this.driveTime = 0;
    this.topSpeedKph = 0;
    this.accumulator = 0;
    this.camYaw = spawn.heading;
    const f = { x: Math.sin(spawn.heading), z: Math.cos(spawn.heading) };
    this.camPos = [spawn.x - f.x * 9, spawn.y + 3.4, spawn.z - f.z * 9];
  }

  applyProfile() {
    const s = this.save.data.settings;
    const base = PROFILES[s.simProfile] || PROFILES.assisted;
    this.profile = { ...base, ...s.assists, gripScale: base.gripScale, tireThermal: s.damage ? base.tireThermal : false, brakeFade: s.damage ? base.brakeFade : false, label: base.label };
  }

  onSettings(partial) {
    if (!this.save) return;
    const s = this.save.data.settings;
    const prevQuality = s.quality;
    const gpFields = ['deadzone', 'sensitivity', 'rumble'];
    for (const [k, val] of Object.entries(partial)) {
      if (gpFields.includes(k)) this.save.data.input.gamepad[k] = val;
      else s[k] = val;
    }
    const scaleKeys = ['renderScale', 'shadows', 'shadowSize', 'vegetation', 'traffic', 'rainParticles'];
    if (partial.quality && partial.quality !== prevQuality && partial.quality !== 'custom') {
      Object.assign(s, QUALITY_PRESETS[partial.quality]);
      s.quality = partial.quality;
      this.ui.syncSettings(this.save.data);
    } else if (prevQuality !== 'custom' && scaleKeys.some((k) => k in partial)) {
      s.quality = 'custom';
      const q = document.getElementById('set-quality');
      if (q) q.value = 'custom';
    }
    // live labels next to sliders
    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setText('set-renderScale-val', `${Math.round((partial.renderScale ?? s.renderScale) * 100)}%`);
    setText('set-vegetation-val', `${Math.round((partial.vegetation ?? s.vegetation) * 100)}%`);
    setText('set-traffic-val', `${Math.round((partial.traffic ?? s.traffic) * 100)}%`);
    setText('set-volume-val', `${Math.round((partial.volume ?? s.volume) * 100)}%`);
    setText('set-deadzone-val', Number(partial.deadzone ?? this.save.data.input.gamepad.deadzone).toFixed(2));
    setText('set-sensitivity-val', Number(partial.sensitivity ?? this.save.data.input.gamepad.sensitivity).toFixed(2));
    setText('set-current-quality', `Preset: ${s.quality}`);
    this.applyProfile();
    this.applyEffective(false);
    this.save.save();
  }

  applyEffective(forceResize) {
    const s = this.save.data.settings;
    if (this.renderer) {
      if (s.shadowSize !== this._lastShadowSize) {
        this.renderer.setShadowSize(s.shadowSize);
        this._lastShadowSize = s.shadowSize;
      }
      this.resizeCanvas(forceResize);
    }
    if (this.traffic) {
      const trafficDefs = VEHICLES.filter((v) => ['mustang-gt', 'gr-supra', 'model3-performance', 'porsche-911'].includes(v.id));
      this.traffic.setDensity(s.traffic, trafficDefs);
    }
    this.audio.setVolume(s.volume, s.muted);
    this.ui.setHudPreset(s.hudPreset || 'casual');
  }

  resizeCanvas(force) {
    if (!this.renderer) return;
    const s = this.save.data.settings;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = (s.renderScale || 1) * (s.adaptiveResolution ? this.adaptiveScale : 1);
    const w = Math.max(2, Math.round(window.innerWidth * dpr * scale));
    const h = Math.max(2, Math.round(window.innerHeight * dpr * scale));
    if (force || w !== this._lastCanvasW || h !== this._lastCanvasH) {
      this.canvas.width = w; this.canvas.height = h;
      this._lastCanvasW = w; this._lastCanvasH = h;
      this.renderer.resize(w, h);
    }
  }

  onAction(a, payload) {
    const ui = this.ui;
    switch (a) {
      case 'menuDrive': this.mode = 'garage'; ui.show('screen-garage'); this.audio.init(); break;
      case 'garageBack': this.mode = 'menu'; ui.show('screen-menu'); break;
      case 'garageContinue': {
        const cfg = ui.readWorldSetup();
        ui.syncWorldSetup(cfg);
        this.mode = 'world'; ui.show('screen-world');
        break;
      }
      case 'worldBack': this.mode = 'garage'; ui.show('screen-garage'); break;
      case 'worldStart': this.startDrive(ui.readWorldSetup()); break;
      case 'openSettings': {
        this.settingsReturn = this.mode === 'paused' ? 'pause' : 'menu';
        if (this.mode !== 'paused') this.mode = 'settings';
        ui.setTab(payload || 'graphics');
        ui.show('screen-settings');
        break;
      }
      case 'settingsClose': {
        if (this.settingsReturn === 'pause') { this.mode = 'paused'; ui.show('screen-pause'); }
        else { this.mode = 'menu'; ui.show('screen-menu'); }
        break;
      }
      case 'openBench': {
        this.benchReturn = this.mode === 'paused' ? 'pause' : (this.mode === 'settings' ? this.settingsReturn : 'menu');
        this.mode = 'bench';
        ui.show('screen-bench');
        this.bench = null;
        break;
      }
      case 'benchBack': {
        this.bench = null;
        if (this.benchReturn === 'pause') { this.mode = 'paused'; ui.show('screen-pause'); }
        else { this.mode = 'menu'; ui.show('screen-menu'); }
        break;
      }
      case 'benchRun': this.startBenchmark(); break;
      case 'benchApply': this.applyBenchmark(); break;
      case 'resume': this.mode = 'driving'; ui.showNone(); ui.showHUD(true); this.setTouchVisible(this.touchUi); break;
      case 'pauseSettings': this.onAction('openSettings', 'graphics'); break;
      case 'respawn': this.resetPlayer(); this.mode = 'driving'; ui.showNone(); ui.showHUD(true); ui.centerMessage('Respawned on road', 1.8); break;
      case 'quitMenu': this.quitToMenu(); break;
      case 'resetSave': {
        this.save.reset();
        this.paints = {};
        const d = defaultSave();
        this.tod = d.settings.timeOfDay; this.weather = d.settings.weather;
        this.playerDef = getVehicle(d.vehicleId);
        ui.syncSettings(this.save.data);
        ui.buildGarage(d.vehicleId, this.playerDef.paint);
        ui.centerMessage('Save reset', 2);
        this.applyProfile(); this.applyEffective(true);
        this.log('Save reset to defaults');
        break;
      }
      case 'selectVehicle': {
        this.playerDef = getVehicle(payload);
        this.save.data.vehicleId = payload;
        this.save.save();
        if (this.player) this.resetPlayer();
        break;
      }
      case 'paint': {
        this.paints[this.playerDef.id] = payload;
        this.save.data.paints = this.paints;
        this.save.save();
        break;
      }
      case 'rebind': {
        this.save.data.input.bindings = payload.bindings;
        this.input.setBindings(payload.bindings);
        this.save.save();
        break;
      }
      case 'hudPreset': {
        this.save.data.settings.hudPreset = payload;
        this.ui.setHudPreset(payload);
        this.save.save();
        break;
      }
    }
  }

  startDrive(cfg) {
    const save = this.save.data;
    save.world.seed = cfg.seed;
    save.world.tod = cfg.tod;
    save.settings.weather = cfg.weather;
    save.settings.simProfile = cfg.profile;
    // world profile applies its assist defaults
    const p = PROFILES[cfg.profile];
    if (p) {
      save.settings.assists = { abs: p.abs, tc: p.tc, esc: p.esc, steeringAssist: p.steeringAssist, autoTrans: p.autoTrans };
    }
    this.tod = cfg.tod;
    this.weather = cfg.weather;
    this.applyProfile();
    if (cfg.seed !== this.worldSeed) {
      this.buildWorld(cfg.seed);
      this.log('World rebuilt · seed ' + cfg.seed);
    }
    this.resetPlayer();
    if (this.traffic && this.traffic.police) this.traffic.resetPolice();
    save.progress.drives = (save.progress.drives || 0) + 1;
    this.save.save();
    this.audio.init();
    this.audio.resume();
    this.mode = 'driving';
    this.ui.showNone();
    this.ui.showHUD(true);
    this.ui.setHudPreset(save.settings.hudPreset);
    this.setTouchVisible(this.touchUi);
    this.ui.centerMessage('Drive · Esc pauses · C camera · L lights', 3.5);
  }

  quitToMenu() {
    if (this.player && this.save) {
      this.save.data.progress.topSpeedKph = Math.max(this.save.data.progress.topSpeedKph || 0, this.topSpeedKph);
      this.save.save();
    }
    this.audio.silence();
    this.mode = 'menu';
    this.ui.showHUD(false);
    this.setTouchVisible(false);
    this.ui.show('screen-menu');
  }

  setTouchVisible(on) {
    const el = document.getElementById('touch-controls');
    if (el) el.classList.toggle('hidden', !on);
  }

  // ---- benchmark ----
  startBenchmark() {
    this.bench = {
      phase: 'warmup', t: 0, samples: [], lastTs: performance.now(),
      targetFps: parseInt(document.getElementById('bench-target').value, 10),
      pref: document.getElementById('bench-pref').value,
      s: 0,
    };
    this.ui.setBenchResults('Running warmup…', false);
    this.log('Benchmark started');
  }
  updateBenchmark(dt) {
    const b = this.bench;
    if (!b) return;
    b.t += dt;
    b.s += dt * 27;
    if (b.phase === 'warmup') {
      this.ui.setBenchProgress(0.12 * (b.t / 0.8));
      if (b.t >= 0.8) { b.phase = 'measure'; b.t = 0; b.samples = []; this.ui.setBenchResults('Measuring frame times…', false); }
    } else {
      this.ui.setBenchProgress(0.08 + 0.92 * clamp(b.t / 6, 0, 1));
      if (b.samples) b.samples.push(dt * 1000);
      if (b.t >= 6) this.finishBenchmark();
    }
  }
  finishBenchmark() {
    const b = this.bench;
    const arr = [...b.samples].sort((x, y) => x - y);
    const pick = (q) => arr.length ? arr[Math.min(arr.length - 1, Math.floor(q * arr.length))] : 0;
    const median = pick(0.5), p95 = pick(0.95);
    const mean = arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0;
    const avgFps = mean > 0 ? 1000 / mean : 0;
    const rec = this.recommendQuality(median, b.targetFps, b.pref);
    b.result = { medianMs: median, p95Ms: p95, avgFps, recommended: rec.preset, note: rec.note };
    const cores = navigator.hardwareConcurrency || '?';
    const mem = (navigator).deviceMemory ? `${navigator.deviceMemory} GB (reported)` : 'not reported by this browser';
    this.ui.setBenchProgress(1);
    this.ui.setBenchResults(
      `Measured on a scripted highway run (${arr.length} frames, live render scale ${this.save.data.settings.renderScale}):\n` +
      `Median frame time: ${median.toFixed(1)} ms (${(1000 / Math.max(median, 0.01)).toFixed(1)} FPS median)\n` +
      `p95 frame time: ${p95.toFixed(1)} ms · Average FPS: ${avgFps.toFixed(1)}\n` +
      `Recommendation: ${rec.preset.toUpperCase()} — ${rec.note}\n` +
      `Device hints: ${cores} hardware threads · device memory ${mem} · DPR ${window.devicePixelRatio || 1}\n` +
      `GPU time is not exposed by WebGL2 in this browser, so it is not reported (never fabricated).`, true);
    this.log(`Benchmark median ${median.toFixed(1)}ms → ${rec.preset}`);
    this.bench = null;
    this._benchResult = b.result;
  }
  recommendQuality(medianMs, targetFps, pref) {
    const order = ['low', 'medium', 'high', 'ultra'];
    const current = QUALITY_PRESETS[this.save.data.settings.quality] ? this.save.data.settings.quality : 'high';
    let idx = Math.max(0, order.indexOf(current));
    const targetMs = 1000 / Math.max(10, targetFps);
    if (pref === 'quality') {
      if (medianMs > targetMs * 1.35) idx = Math.max(0, idx - 1);
    } else if (pref === 'fps') {
      if (medianMs > targetMs * 0.95) idx = Math.max(0, idx - 1);
      if (medianMs > targetMs * 1.5) idx = Math.max(0, idx - 1);
    } else {
      if (medianMs > targetMs * 1.15) idx = Math.max(0, idx - 1);
      else if (medianMs < targetMs * 0.55 && idx < 3) idx++;
    }
    const preset = order[idx];
    const note = preset === current
      ? 'your current preset already fits the target on measured frame times.'
      : medianMs > targetMs ? 'stepped down one tier so measured frame time meets the target.'
        : 'headroom measured — stepped up one tier; re-run to confirm.';
    return { preset, note };
  }
  applyBenchmark() {
    const r = this._benchResult;
    if (!r) return;
    const s = this.save.data.settings;
    s.quality = r.recommended;
    Object.assign(s, QUALITY_PRESETS[r.recommended]);
    s.quality = r.recommended;
    this.ui.syncSettings(this.save.data);
    this.applyEffective(true);
    this.save.save();
    this.ui.setBenchResults(
      document.getElementById('bench-results').textContent + `\nApplied: ${r.recommended.toUpperCase()} preset (saved).`, false);
  }

  // ---- environment from time of day ----
  environment() {
    const theta = ((this.tod - 6) / 12) * Math.PI;
    const sinT = Math.sin(theta);
    const dayFactor = smoothstep(-0.06, 0.28, sinT);
    const night = 1 - dayFactor;
    const sunDirRaw = [Math.cos(theta) * 0.92, Math.max(sinT, -0.38), -0.48];
    const dl = Math.hypot(...sunDirRaw) || 1;
    const sunDir = sunDirRaw.map((x) => x / dl);
    const sunsetFac = clamp(1 - Math.abs(sinT), 0, 1) * (this.tod > 4 && this.tod < 20 ? 1 : 0.25);
    const rainF = this.weather === 'rain' ? 1 : 0;
    const sunI = dayFactor * (0.55 + 0.85 * Math.max(sinT, 0)) * (rainF ? 0.38 : 1);
    const sunColor = [
      (1.0 * sunI) * lerp(1, 0.85, rainF),
      (0.92 * sunI) * lerp(1, 0.8, rainF) - sunsetFac * sunI * 0.22,
      (0.78 * sunI) * lerp(1, 0.75, rainF) - sunsetFac * sunI * 0.45,
    ].map((x) => Math.max(0, x));
    // sunset warmth add
    sunColor[0] += sunsetFac * dayFactor * 0.35 * (1 - rainF);
    sunColor[1] += sunsetFac * dayFactor * 0.10 * (1 - rainF);
    const zenith = [
      lerp(0.012, rainF ? 0.20 : 0.16, dayFactor),
      lerp(0.02, rainF ? 0.22 : 0.36, dayFactor),
      lerp(0.05, rainF ? 0.26 : 0.72, dayFactor),
    ];
    const horizon = [
      lerp(0.03, rainF ? 0.30 : 0.52, dayFactor) + sunsetFac * dayFactor * 0.30 * (1 - rainF),
      lerp(0.045, rainF ? 0.32 : 0.64, dayFactor) + sunsetFac * dayFactor * 0.08 * (1 - rainF),
      lerp(0.08, rainF ? 0.34 : 0.78, dayFactor) - sunsetFac * dayFactor * 0.18 * (1 - rainF),
    ];
    const fogColor = horizon.map((x) => x * 0.92);
    const fogDensity = rainF ? 0.0015 : lerp(0.0011, 0.0005, dayFactor);
    const skyAmb = zenith.map((x) => x * 1.15 + 0.015);
    const gndAmb = [0.05, 0.045, 0.035].map((x, i) => x * (0.4 + 0.6 * dayFactor) * (rainF ? 0.8 : 1) + horizon[i] * 0.03);
    return {
      sunDir, sunColor, zenith, horizon, fogColor, fogDensity, skyAmb, gndAmb,
      night, dayFactor, cloudCover: rainF ? 0.95 : 0.3, raining: rainF === 1,
    };
  }

  // ---- cameras ----
  _startFreeDrag() {
    if (this.mode !== 'driving' || this.save.data.settings.camera !== 'free') return;
    this._dragFree = { x: 0, y: 0 };
  }
  _moveFreeDrag(e) {
    if (!this._dragFree) return;
    const dx = e.movementX || 0, dy = e.movementY || 0;
    this.freeCam.yaw += dx * 0.004;
    this.freeCam.pitch = clamp(this.freeCam.pitch - dy * 0.003, -1.2, 1.2);
  }

  updateCamera(dt, env) {
    const s = this.save.data.settings;
    const p = this.player;
    if (!p) return null;
    const camMode = s.camera;
    const fwd = { x: Math.sin(p.heading), z: Math.cos(p.heading) };
    const speed = Math.abs(p.u);
    if (camMode === 'chase') {
      this.camYaw = angleLerp(this.camYaw, p.heading, Math.min(1, dt * (speed > 2 ? 3.2 : 5)));
      const dist = clamp(8.2 + speed * 0.05, 8.2, 11.5);
      const back = { x: Math.sin(this.camYaw), z: Math.cos(this.camYaw) };
      const desired = [p.x - back.x * dist, p.y + 3.1, p.z - back.z * dist];
      // keep camera above ground
      const gy = this.world.surfaceAt(desired[0], desired[2]).y + 1.1;
      desired[1] = Math.max(desired[1], gy);
      const k = 1 - Math.exp(-dt * 5.5);
      this.camPos = this.camPos.map((v, i) => lerp(v, desired[i], k));
      const target = [p.x + fwd.x * 5, p.y + 1.35, p.z + fwd.z * 5];
      return { eye: [...this.camPos], target, fov: (62 + clamp(speed * 0.12, 0, 9)) * Math.PI / 180 };
    }
    if (camMode === 'hood' || camMode === 'cockpit') {
      const upOff = camMode === 'hood' ? 1.02 : 1.22;
      const fwdOff = camMode === 'hood' ? 1.9 : 0.15;
      const eye = [p.x + fwd.x * fwdOff, p.y + upOff, p.z + fwd.z * fwdOff];
      const target = [p.x + fwd.x * 40, p.y + upOff - 0.4, p.z + fwd.z * 40];
      this.camPos = [...eye];
      return { eye, target, fov: 68 * Math.PI / 180 };
    }
    if (camMode === 'orbit') {
      const a = this.simTime * 0.3;
      const eye = [p.x + Math.sin(a) * 13, p.y + 4.5, p.z + Math.cos(a) * 13];
      return { eye, target: [p.x, p.y + 1, p.z], fov: 58 * Math.PI / 180 };
    }
    // free debug camera (drag to look; WASD fly via bindings, Space/Ctrl ascend/descend)
    const fc = this.freeCam;
    const sy = Math.sin(fc.yaw), cy = Math.cos(fc.yaw);
    const move = (this.input.actionDown('throttle') ? 1 : 0) - (this.input.actionDown('brake') ? 1 : 0.35);
    const strafe = (this.input.actionDown('steerRight') ? 1 : 0) - (this.input.actionDown('steerLeft') ? 1 : 0);
    const spd = 26 * dt;
    fc.pos[0] += (sy * Math.cos(fc.pitch) * move + cy * strafe) * spd * (move ? 1 : 0) ;
    fc.pos[2] += (cy * Math.cos(fc.pitch) * move - sy * strafe) * spd * (move ? 1 : 0);
    if (this.input.actionDown('handbrake')) fc.pos[1] -= 14 * dt;
    if (this.input.down.has('ShiftLeft') || this.input.down.has('ShiftRight')) fc.pos[1] += 14 * dt;
    const gy = this.world.surfaceAt(fc.pos[0], fc.pos[2]).y + 0.8;
    fc.pos[1] = Math.max(fc.pos[1], gy);
    const target = [fc.pos[0] + sy * Math.cos(fc.pitch) * 20, fc.pos[1] + Math.sin(fc.pitch) * 20, fc.pos[2] + cy * Math.cos(fc.pitch) * 20];
    return { eye: [...fc.pos], target, fov: 65 * Math.PI / 180 };
  }

  menuCamera() {
    const t = this.simTime * 0.05;
    const eye = [Math.sin(t) * 260, 85, Math.cos(t) * 260];
    return { eye, target: [0, 8, 0], fov: 55 * Math.PI / 180 };
  }

  benchCamera() {
    const b = this.bench;
    const s = b ? b.s : 0;
    const p = pointAtLoop(this.world.loops.highway, s + 300);
    const eye = [p.x - Math.sin(p.heading) * 16, this.world.surfaceAt(p.x, p.z).y + 6, p.z - Math.cos(p.heading) * 16];
    const ahead = pointAtLoop(this.world.loops.highway, s + 340);
    return { eye, target: [ahead.x, ahead.y, ahead.z], fov: 62 * Math.PI / 180 };
  }

  slopePitch(x, z, heading) {
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const yF = this.world.surfaceAt(x + fx * 3, z + fz * 3).y;
    const yB = this.world.surfaceAt(x - fx * 3, z - fz * 3).y;
    return Math.atan2(yF - yB, 6);
  }

  loop(ts) {
    requestAnimationFrame((t) => this.loop(t));
    if (!this.renderer || !this.world) return;
    const rawDt = clamp((ts - this.lastTs) / 1000, 0, 0.05);
    this.lastTs = ts;
    const frameMs = rawDt * 1000;
    this.frameMsEma = lerp(this.frameMsEma, frameMs, 0.06);
    this.fpsEma = lerp(this.fpsEma, frameMs > 0 ? 1000 / frameMs : 60, 0.06);

    // benchmark sample (real frame deltas while running)
    if (this.bench && this.mode === 'bench') this.updateBenchmark(rawDt);

    const driving = this.mode === 'driving';
    const paused = this.mode === 'paused';
    let frameInput = null;

    if (driving && this.player) {
      this.simTime += rawDt; // (also advances in menus for backdrop)
      frameInput = this.input.poll(this.save.data.input.gamepad);
      // toggles
      if (this.input.actionPressed('pause') || this.input._gpEdgePause) {
        this.mode = 'paused';
        this.ui.show('screen-pause');
        this.setTouchVisible(false);
        this.audio.silence();
        this.input.endFrame();
        this.renderFrame(null);
        return;
      }
      if (this.input.actionPressed('camera') || this.input._gpEdgeCamera) {
        const s = this.save.data.settings;
        const idx = CAMERA_ORDER.indexOf(s.camera);
        s.camera = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
        if (s.camera === 'free') this.freeCam = { pos: [...this.camPos], yaw: this.player.heading, pitch: -0.15 };
        this.ui.syncSettings(this.save.data);
        this.save.save();
        this.ui.centerMessage(`Camera: ${s.camera}`, 1.4);
      }
      if (this.input.actionPressed('headlights')) {
        this.lightsOn = !this.lightsOn;
        this.ui.centerMessage(this.lightsOn ? 'Lights on' : 'Lights off', 1.2);
      }
      for (let d = 1; d <= 6; d++) {
        if (this.input.down.has('Digit' + d) && this.input.pressedEdges.has('Digit' + d)) {
          const presets = ['driving', 'casual', 'racing', 'competitive', 'performance', 'debugging'];
          this.onAction('hudPreset', presets[d - 1]);
        }
      }
      // weather wetness dynamics
      const wetTarget = this.weather === 'rain' ? 1 : 0;
      const rate = wetTarget > this.wetness ? 0.06 : 0.012;
      this.wetness += clamp(wetTarget - this.wetness, -rate * rawDt, rate * rawDt);
      this.world.__wetness = this.wetness;
      this.world.__windX = this.weather === 'rain' ? 0.6 : 0.15;

      if (this.save.data.settings.autoTime) {
        this.tod = (this.tod + rawDt / 120) % 24; // 1 game-hour per 2 real-minutes when enabled
      }
      // fixed-step physics
      this.accumulator += rawDt;
      const maxSteps = 12;
      let steps = 0;
      const profile = this.profile;
      while (this.accumulator >= FIXED_DT && steps < maxSteps) {
        stepVehicle(this.player, frameInput, this.world, profile, FIXED_DT);
        frameInput.shiftUp = false; frameInput.shiftDown = false;
        this.accumulator -= FIXED_DT;
        steps++;
      }
      if (steps >= maxSteps) this.accumulator = 0;
      this.driveTime += steps * FIXED_DT;
      this.topSpeedKph = Math.max(this.topSpeedKph, this.player.speedKph);
      this.traffic.update(rawDt * (steps > 0 ? 1 : 1), this.player);
      if (this.traffic.police && this.traffic.police.mode === 'pursue' && !this._policeWarned) {
        this._policeWarned = true;
        this.ui.centerMessage('Police pursuit — pull over and stop', 3.5);
        this.log('Police pursuit started');
      }
      if (!this.traffic.police || this.traffic.police.mode !== 'pursue') this._policeWarned = false;

      // rumble: off-road vibration + hard cornering (rumble only, never claimed as FFB)
      this._rumbleTimer -= rawDt;
      const surfC = this.world.surfaceAt(this.player.x, this.player.z);
      if (this._rumbleTimer <= 0) {
        if (!surfC.onRoad && Math.abs(this.player.u) > 6) { this.input.rumble(0.35, 140); this._rumbleTimer = 0.22; }
        else if (Math.abs(this.player.gLat) > 0.95) { this.input.rumble(0.45, 120); this._rumbleTimer = 0.3; }
      }
      // audio
      this.audio.update({
        rpm: this.player.rpm, throttle: this.player.throttleApplied,
        speedKph: this.player.speedKph, slip: Math.max(0, this.player.slipRatio - 0.35),
      }, {
        sirenLevel: this.traffic.police && this.traffic.police.siren
          ? clamp(1 - Math.hypot(this.player.x - this.traffic.police.x, this.player.z - this.traffic.police.z) / 420, 0, 1) : 0,
        interior: this.save.data.settings.camera === 'cockpit' || this.save.data.settings.camera === 'hood',
      });
      // HUD preset + camera + progress
      if (frameInput.gamepadName) this.ui.setGamepadStatus(`Gamepad: ${frameInput.gamepadName.slice(0, 60)}`);
      this._gpStatusTimer -= rawDt;
      if (this._gpStatusTimer <= 0) {
        this._gpStatusTimer = 1.5;
        this.ui.setGamepadStatus(frameInput.gamepadName ? `Gamepad: ${frameInput.gamepadName.slice(0, 60)}` : 'Gamepad: none detected — keyboard/touch active');
      }
      this.updateHUD(surfC);
      this.input.endFrame();
    } else {
      this.simTime += rawDt;
      if (this.input) this.input.endFrame();
    }

    // adaptive resolution (bounded, from measured frame time)
    const s = this.save.data.settings;
    if (s.adaptiveResolution && driving) {
      this._adaptiveTimer += rawDt;
      if (this._adaptiveTimer > 0.75) {
        this._adaptiveTimer = 0;
        if (this.frameMsEma > 19 && this.adaptiveScale > 0.5) { this.adaptiveScale = Math.max(0.5, this.adaptiveScale - 0.08); this.resizeCanvas(true); }
        else if (this.frameMsEma < 13.5 && this.adaptiveScale < 1.1) { this.adaptiveScale = Math.min(1.1, this.adaptiveScale + 0.05); this.resizeCanvas(true); }
      }
    }

    this.renderFrame(driving || paused ? this.updateCamera(rawDt, null) : null);
  }

  updateHUD(surfC) {
    const p = this.player;
    const s = this.save.data.settings;
    let gearLabel;
    if (p.def.electric) gearLabel = p.reversing ? 'R' : 'D';
    else gearLabel = p.reversing ? 'R' : String(p.gearIdx + 1);
    const memText = (performance && performance.memory)
      ? `JS heap ${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB (Chromium only)`
      : 'Memory: n/a (not exposed by this browser)';
    const debugLog = this.debugLogLines.join('\n');
    this.ui.updateHUD({
      speedKph: p.speedKph, gearLabel, rpm: p.rpm, redline: p.def.engine.redlineRpm, limiterFrac: 0.10,
      vehicleName: p.def.name, profileLabel: `${this.profile.label} · ${p.def.drivetrain}`,
      assists: s.assists, lightsOn: this.lightsOn,
      policeActive: !!(this.traffic.police && (this.traffic.police.mode === 'pursue' || this.traffic.police.mode === 'stopped')),
      telemetry: { timeS: this.driveTime, distM: p.distanceM, topKph: this.topSpeedKph },
      race: {
        tireTempC: p.tireTempC, tireWear: p.tireWear, brakeTempC: p.brakeTempC, loads: p.loads,
        gLat: p.gLat, gLong: p.gLong, slip: p.slipRatio, surface: surfC.type,
      },
      perf: {
        fps: this.fpsEma, ms: this.frameMsEma, draws: this.renderer.stats.drawCalls, tris: this.renderer.stats.triangles,
        memoryText: memText, quality: s.quality, scale: `${Math.round((s.renderScale * (s.adaptiveResolution ? this.adaptiveScale : 1)) * 100)}%`,
      },
      debug: {
        coords: `x ${p.x.toFixed(0)} · y ${p.y.toFixed(1)} · z ${p.z.toFixed(0)} · hdg ${(p.heading * 57.3).toFixed(0)}°`,
        seed: `seed "${this.worldSeed}" · cell ${Math.floor(p.x / 120)},${Math.floor(p.z / 120)} · tod ${this.tod.toFixed(2)}h`,
        phys: `u ${p.u.toFixed(1)} v ${p.v.toFixed(1)} r ${p.yawRate.toFixed(2)} rpm ${Math.round(p.rpm)} gear ${gearLabel}`,
        ai: `traffic ${this.traffic.agents.length} · police ${this.traffic.police ? this.traffic.police.mode : 'none'}`,
        render: `draws ${this.renderer.stats.drawCalls} · tris ${Math.round(this.renderer.stats.triangles).toLocaleString()} · scale ${s.renderScale}`,
        surface: `${surfC.type} mu ${surfC.mu.toFixed(2)} wet ${(this.wetness * 100).toFixed(0)}% ${surfC.onRoad ? 'on-road' : 'off-road'}`,
        log: debugLog,
      },
    });
    this.ui.drawMinimap(this.world, p, this.traffic.agents, this.traffic.police, performance.now());
  }

  renderFrame(cameraOverride) {
    const s = this.save.data.settings;
    const env = this.environment();
    let camera = cameraOverride;
    if (!camera) {
      if (this.mode === 'bench' && this.bench) camera = this.benchCamera();
      else if (this.mode === 'driving' || this.mode === 'paused') camera = this.updateCamera(0.016, env);
      else camera = this.menuCamera();
    }
    const focusP = this.player || { x: 0, y: 0, z: 0 };
    const cars = [];
    if (this.player) {
      cars.push({
        x: this.player.x, y: this.player.y, z: this.player.z,
        heading: this.player.heading, pitch: this.player.pitch, roll: this.player.roll,
        def: this.playerDef, paint: this.paintFor(this.playerDef.id),
        brakeLight: this.player.brakeApplied > 0.08, headlight: this.lightsOn,
        wheelAngle: this.player.wheelAngle, steerAngle: this.player.steerAngle,
      });
    }
    const trafficAgents = this.traffic ? this.traffic.agents : [];
    for (const a of trafficAgents) {
      cars.push({
        x: a.x, y: a.y, z: a.z, heading: a.heading,
        pitch: this.slopePitch(a.x, a.z, a.heading), roll: 0,
        def: a.def || this.playerDef, paint: a.paint, brakeLight: a.brakeLight > 0,
        headlight: env.night > 0.4, wheelAngle: a.wheelAngle, steerAngle: 0,
      });
    }
    const pol = this.traffic ? this.traffic.police : null;
    if (pol) {
      cars.push({
        x: pol.x, y: pol.y, z: pol.z, heading: pol.heading,
        pitch: this.slopePitch(pol.x, pol.z, pol.heading), roll: 0,
        def: pol.def, paint: '#e5e7eb', brakeLight: pol.brakeLight > 0,
        headlight: true, police: true, siren: pol.siren,
        wheelAngle: pol.wheelAngle, steerAngle: 0,
      });
    }
    let spotlight = null;
    if (this.lightsOn && this.player && (this.mode === 'driving' || this.mode === 'paused')) {
      const fwd = { x: Math.sin(this.player.heading), z: Math.cos(this.player.heading) };
      spotlight = {
        on: true,
        pos: [this.player.x + fwd.x * 1.6, this.player.y + 0.95, this.player.z + fwd.z * 1.6],
        dir: [fwd.x, -0.06, fwd.z],
      };
    }
    // automatic lights at night (visual only turns lamps on; player toggle overrides with L)
    const headlightVisual = this.lightsOn || env.night > 0.55;
    if (headlightVisual && !spotlight && this.player) {
      const fwd = { x: Math.sin(this.player.heading), z: Math.cos(this.player.heading) };
      spotlight = {
        on: true,
        pos: [this.player.x + fwd.x * 1.6, this.player.y + 0.95, this.player.z + fwd.z * 1.6],
        dir: [fwd.x, -0.06, fwd.z],
      };
    }
    this.renderer.render({
      camera,
      focus: [focusP.x, focusP.y, focusP.z],
      sunDir: env.sunDir, sunColor: env.sunColor, zenith: env.zenith, horizon: env.horizon,
      fogColor: env.fogColor, fogDensity: env.fogDensity, skyAmb: env.skyAmb, gndAmb: env.gndAmb,
      night: env.night, wet: this.wetness,
      raining: env.raining && s.rainParticles && (this.mode === 'driving' || this.mode === 'paused' || this.mode === 'bench'),
      time: this.simTime, cloudCover: env.cloudCover,
      shadow: { on: !!s.shadows, size: s.shadowSize },
      vegetationScale: s.vegetation,
      cars, spotlight,
    });
  }
}

// DOM helpers used before Game exists
function $(id) { return document.getElementById(id); }

window.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  game.boot().catch((e) => {
    console.error(e);
    const st = document.getElementById('boot-status');
    if (st) st.textContent = 'Failed to start: ' + (e && e.message ? e.message : e);
  });
});
