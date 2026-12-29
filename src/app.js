// Drive America — Main Application Orchestrator.
// Game-first UX with 6 configurable HUD presets and 4 simulation depth profiles.

import { MPS_TO_MPH, MPS_TO_KPH } from './core/math.js';
import { createFixedLoop } from './core/loop.js';
import { loadSave, writeSave } from './core/storage.js';
import { VEHICLES_DB, getVehicleById } from './sim/vehicles-db.js';
import { SIM_PROFILES, createVehicleState, stepVehicle } from './sim/vehicle.js';
import { createTrafficSystem, stepTraffic, resolveTrafficCollisions } from './sim/traffic.js';
import { createChunkManager } from './world/chunk-manager.js';
import { WEATHER_MODES } from './world/weather.js';
import { detectCapabilities } from './render/capabilities.js';
import { QUALITY_TIERS, recommendTierFromFrameTimes } from './render/benchmark.js';
import { createRenderer } from './render/renderer.js';
import { createInputManager } from './input/input.js';
import { createAudioEngine } from './audio/audio.js';

const HUD_PRESETS = [
  { id: 'driving',     label: 'Driving' },
  { id: 'casual',      label: 'Casual' },
  { id: 'light_race',  label: 'Light Racing' },
  { id: 'comp_race',   label: 'Competitive Racing' },
  { id: 'perf',        label: 'Performance Monitoring' },
  { id: 'debug',       label: 'Debugging' },
];

export function bootstrapDriveAmerica() {
  const save = loadSave();
  const caps = detectCapabilities();
  const tierCfg = QUALITY_TIERS[save.qualityTier] || QUALITY_TIERS.medium;

  const canvas = document.getElementById('game-canvas');
  const renderer = createRenderer(canvas);
  const input = createInputManager(save.input);
  const audio = createAudioEngine();
  audio.setEnabled(save.audioEnabled);
  audio.setVolume(save.audioVolume);

  const chunksMgr = createChunkManager(save.worldSeed, tierCfg.chunkRadius);
  let vehicle = createVehicleState(save.selectedVehicleId, save.worldSeed);
  let traffic = createTrafficSystem(tierCfg.trafficCount);
  const loop = createFixedLoop(1 / 120, 8);

  let mode = 'menu'; // menu | garage | driving | paused | settings | benchmark
  let lastTs = performance.now();
  let fps = 60;
  let frameMs = 16.6;
  let benchSamples = [];
  let benchActive = false;

  const uiRoot = document.getElementById('ui-root');

  function persist() {
    writeSave(save);
  }

  function resize() {
    const t = QUALITY_TIERS[save.qualityTier] || QUALITY_TIERS.medium;
    renderer.resize(window.innerWidth, window.innerHeight, t.renderScale);
  }
  window.addEventListener('resize', resize);
  resize();

  function setMode(nextMode) {
    mode = nextMode;
    renderOverlay();
  }

  function selectVehicle(id) {
    save.selectedVehicleId = id;
    vehicle = createVehicleState(id, save.worldSeed);
    persist();
    renderOverlay();
  }

  function startBenchmark() {
    benchSamples = [];
    benchActive = true;
    setMode('benchmark');
  }

  function renderOverlay() {
    const spec = getVehicleById(save.selectedVehicleId);
    const presetButtons = HUD_PRESETS.map(
      (p) => `<button class="chip ${save.hudPreset === p.id ? 'active' : ''}" data-preset="${p.id}">${p.label}</button>`
    ).join('');
    const simButtons = Object.values(SIM_PROFILES).map(
      (p) => `<button class="chip ${save.simProfile === p.id ? 'active' : ''}" data-sim="${p.id}">${p.label}</button>`
    ).join('');

    if (mode === 'menu') {
      uiRoot.innerHTML = `
        <div class="overlay menu-bg">
          <div class="menu-card">
            <div class="eyebrow">OPEN-WORLD PROCEDURAL SIMULATOR</div>
            <h1>DRIVE AMERICA</h1>
            <p class="subtitle">Seeded American highways • Unified vehicle dynamics • Zero-WASM standalone build</p>
            <div class="menu-vehicle-pill">Active: <strong>${spec.name}</strong> (${spec.category}) • Profile: <strong>${SIM_PROFILES[save.simProfile].label}</strong></div>
            <div class="btn-row">
              <button id="btn-play" class="btn primary">ENTER WORLD</button>
              <button id="btn-garage" class="btn">GARAGE</button>
              <button id="btn-settings" class="btn">SETTINGS</button>
              <button id="btn-bench" class="btn">AUTO BENCHMARK</button>
            </div>
            <div class="caps-line">Renderer: ${renderer.mode.toUpperCase()} • Seed: ${save.worldSeed} • WASM: NONE</div>
          </div>
        </div>
      `;
      document.getElementById('btn-play').onclick = () => { audio.unlock(); setMode('driving'); };
      document.getElementById('btn-garage').onclick = () => setMode('garage');
      document.getElementById('btn-settings').onclick = () => setMode('settings');
      document.getElementById('btn-bench').onclick = startBenchmark;
      return;
    }

    if (mode === 'garage') {
      const cards = VEHICLES_DB.map((v) => `
        <div class="veh-card ${v.id === save.selectedVehicleId ? 'selected' : ''}" data-veh="${v.id}">
          <div class="swatch" style="background:rgb(${Math.round(v.color[0]*255)},${Math.round(v.color[1]*255)},${Math.round(v.color[2]*255)})"></div>
          <div class="veh-name">${v.name}</div>
          <div class="veh-cat">${v.category} • ${v.drivetrain} • ${v.massKg} kg</div>
          <div class="veh-stat">Peak Torque: ~${v.peakTorqueNm} Nm • Redline: ${v.redlineRpm} RPM</div>
        </div>
      `).join('');
      uiRoot.innerHTML = `
        <div class="overlay menu-bg">
          <div class="panel wide">
            <h2>GARAGE</h2>
            <p class="muted">All vehicle figures are estimated simulation specs.</p>
            <div class="veh-grid">${cards}</div>
            <div class="btn-row">
              <button id="btn-drive-now" class="btn primary">DRIVE SELECTED</button>
              <button id="btn-back" class="btn">BACK</button>
            </div>
          </div>
        </div>
      `;
      uiRoot.querySelectorAll('[data-veh]').forEach((el) => {
        el.onclick = () => selectVehicle(el.dataset.veh);
      });
      document.getElementById('btn-drive-now').onclick = () => { audio.unlock(); setMode('driving'); };
      document.getElementById('btn-back').onclick = () => setMode('menu');
      return;
    }

    if (mode === 'settings' || mode === 'paused') {
      const isPause = mode === 'paused';
      uiRoot.innerHTML = `
        <div class="overlay menu-bg">
          <div class="panel">
            <h2>${isPause ? 'PAUSED' : 'SETTINGS'}</h2>
            <div class="setting-group">
              <label>HUD Preset</label>
              <div class="chip-row">${presetButtons}</div>
            </div>
            <div class="setting-group">
              <label>Simulation Depth</label>
              <div class="chip-row">${simButtons}</div>
            </div>
            <div class="setting-group">
              <label>Quality Tier</label>
              <div class="chip-row">
                ${Object.values(QUALITY_TIERS).map((t) => `<button class="chip ${save.qualityTier === t.id ? 'active' : ''}" data-tier="${t.id}">${t.label}</button>`).join('')}
              </div>
            </div>
            <div class="setting-group">
              <label>Weather</label>
              <div class="chip-row">
                ${Object.values(WEATHER_MODES).map((w) => `<button class="chip ${save.weather === w.id ? 'active' : ''}" data-weather="${w.id}">${w.label}</button>`).join('')}
              </div>
            </div>
            <div class="setting-group">
              <label>Time of Day</label>
              <div class="chip-row">
                <button class="chip ${save.timeOfDay === 6.5 ? 'active' : ''}" data-tod="6.5">Dawn</button>
                <button class="chip ${save.timeOfDay === 14.5 ? 'active' : ''}" data-tod="14.5">Day</button>
                <button class="chip ${save.timeOfDay === 18.7 ? 'active' : ''}" data-tod="18.7">Dusk</button>
                <button class="chip ${save.timeOfDay === 22.5 ? 'active' : ''}" data-tod="22.5">Night</button>
              </div>
            </div>
            <div class="setting-group">
              <label>World Seed</label>
              <input id="seed-input" type="number" value="${save.worldSeed}" />
            </div>
            <div class="btn-row">
              ${isPause ? '<button id="btn-resume" class="btn primary">RESUME</button>' : ''}
              <button id="btn-reset-car" class="btn">RESET VEHICLE</button>
              <button id="btn-menu" class="btn">MAIN MENU</button>
            </div>
          </div>
        </div>
      `;
      uiRoot.querySelectorAll('[data-preset]').forEach((el) => {
        el.onclick = () => { save.hudPreset = el.dataset.preset; persist(); renderOverlay(); };
      });
      uiRoot.querySelectorAll('[data-sim]').forEach((el) => {
        el.onclick = () => { save.simProfile = el.dataset.sim; persist(); renderOverlay(); };
      });
      uiRoot.querySelectorAll('[data-tier]').forEach((el) => {
        el.onclick = () => {
          save.qualityTier = el.dataset.tier;
          const t = QUALITY_TIERS[save.qualityTier];
          chunksMgr.setRadius(t.chunkRadius);
          traffic = createTrafficSystem(t.trafficCount);
          resize();
          persist();
          renderOverlay();
        };
      });
      uiRoot.querySelectorAll('[data-weather]').forEach((el) => {
        el.onclick = () => { save.weather = el.dataset.weather; persist(); renderOverlay(); };
      });
      uiRoot.querySelectorAll('[data-tod]').forEach((el) => {
        el.onclick = () => { save.timeOfDay = parseFloat(el.dataset.tod); persist(); renderOverlay(); };
      });
      const seedInput = document.getElementById('seed-input');
      seedInput.onchange = () => {
        const s = parseInt(seedInput.value, 10) || 20261228;
        save.worldSeed = s;
        chunksMgr.setSeed(s);
        vehicle = createVehicleState(save.selectedVehicleId, s);
        persist();
      };
      if (isPause) document.getElementById('btn-resume').onclick = () => setMode('driving');
      document.getElementById('btn-reset-car').onclick = () => {
        vehicle = createVehicleState(save.selectedVehicleId, save.worldSeed);
        setMode('driving');
      };
      document.getElementById('btn-menu').onclick = () => setMode('menu');
      return;
    }

    if (mode === 'benchmark') {
      uiRoot.innerHTML = `
        <div class="overlay menu-bg">
          <div class="panel">
            <h2>AUTO PERFORMANCE BENCHMARK</h2>
            <p class="muted">Sampling real frame times across the live scene...</p>
            <div id="bench-progress" class="caps-line">Collecting frames: 0 / 90</div>
          </div>
        </div>
      `;
      return;
    }

    // Driving HUD overlay (updated dynamically each frame via IDs).
    uiRoot.innerHTML = `
      <div class="hud-layer">
        <div class="hud-top-left">
          <button id="hud-pause" class="hud-btn">ESC • MENU</button>
          <button id="hud-cam" class="hud-btn">C • CAM</button>
        </div>
        <div id="hud-extra" class="hud-top-right"></div>
        <div class="hud-bottom-right">
          <div class="speed-cluster">
            <div id="hud-speed" class="speed-val">0</div>
            <div class="speed-unit">${save.units === 'metric' ? 'KM/H' : 'MPH'}</div>
            <div class="gear-row">G<span id="hud-gear">1</span> • <span id="hud-rpm">800</span> RPM</div>
            <div id="hud-assists" class="assists-row"></div>
          </div>
        </div>
        <div class="hud-bottom-left controls-hint">WASD / Arrows • Space: Handbrake • Q/E: Shift • C: Camera • Esc: Pause</div>
        ${caps.touch ? `
          <div class="touch-pad">
            <button data-touch="left">◀</button>
            <button data-touch="right">▶</button>
            <button data-touch="brake">BRK</button>
            <button data-touch="gas">GAS</button>
          </div>
        ` : ''}
      </div>
    `;
    document.getElementById('hud-pause').onclick = () => setMode('paused');
    document.getElementById('hud-cam').onclick = () => {
      save.cameraMode = (save.cameraMode + 1) % 3;
      persist();
    };
    if (caps.touch) {
      uiRoot.querySelectorAll('[data-touch]').forEach((btn) => {
        const key = btn.dataset.touch;
        const setVal = (on) => {
          if (key === 'left') input.setTouch({ steer: on ? -1 : 0 });
          if (key === 'right') input.setTouch({ steer: on ? 1 : 0 });
          if (key === 'gas') input.setTouch({ throttle: on ? 1 : 0 });
          if (key === 'brake') input.setTouch({ brake: on ? 1 : 0 });
        };
        btn.onpointerdown = () => setVal(true);
        btn.onpointerup = () => setVal(false);
        btn.onpointercancel = () => setVal(false);
        btn.onpointerleave = () => setVal(false);
      });
    }
  }

  function updateHud() {
    if (mode !== 'driving') return;
    const speedEl = document.getElementById('hud-speed');
    if (!speedEl) return;
    const speed = save.units === 'metric' ? vehicle.speed * MPS_TO_KPH : vehicle.speed * MPS_TO_MPH;
    speedEl.textContent = Math.round(speed);
    document.getElementById('hud-gear').textContent = vehicle.gear;
    document.getElementById('hud-rpm').textContent = Math.round(vehicle.rpm);

    const flags = [];
    if (vehicle.absActive) flags.push('<span class="flag">ABS</span>');
    if (vehicle.tcActive) flags.push('<span class="flag">TC</span>');
    if (vehicle.escActive) flags.push('<span class="flag">ESC</span>');
    document.getElementById('hud-assists').innerHTML = flags.join(' ');

    const extra = document.getElementById('hud-extra');
    if (!extra) return;
    const preset = save.hudPreset;
    if (preset === 'driving') {
      extra.innerHTML = '';
    } else if (preset === 'casual') {
      extra.innerHTML = `<div class="hud-card">Surface: ${vehicle.surface}<br>Profile: ${SIM_PROFILES[save.simProfile].label}</div>`;
    } else if (preset === 'light_race') {
      extra.innerHTML = `<div class="hud-card">Distance: ${(vehicle.distanceM / 1000).toFixed(2)} km<br>Top: ${Math.round(vehicle.topSpeedMps * MPS_TO_MPH)} mph</div>`;
    } else if (preset === 'comp_race') {
      extra.innerHTML = `<div class="hud-card">Tire Temp: ${vehicle.tireTempC.toFixed(0)}°C • Wear: ${(vehicle.tireWear*100).toFixed(1)}%<br>Load F/R: ${Math.round(vehicle.frontLoadN)}/${Math.round(vehicle.rearLoadN)} N<br>G-Long/Lat: ${(vehicle.longAccel/9.81).toFixed(2)} / ${(vehicle.latAccel/9.81).toFixed(2)} g</div>`;
    } else if (preset === 'perf') {
      extra.innerHTML = `<div class="hud-card">FPS: ${Math.round(fps)} (${frameMs.toFixed(1)} ms)<br>Backend: ${renderer.mode} • Draw Calls: ${renderer.drawCalls}<br>Chunks: ${chunksMgr.getLoadedCount()} • Tier: ${save.qualityTier}</div>`;
    } else if (preset === 'debug') {
      extra.innerHTML = `<div class="hud-card mono">XYZ: ${vehicle.x.toFixed(1)}, ${vehicle.y.toFixed(1)}, ${vehicle.z.toFixed(1)}<br>Seed: ${save.worldSeed} • Chunks: ${chunksMgr.getLoadedCount()}<br>Surface: ${vehicle.surface} (μ=${vehicle.surfaceFriction})<br>Slip: ${vehicle.slipMagnitude.toFixed(2)} • Steer: ${(vehicle.steerAngle*57.3).toFixed(1)}°<br>FPS: ${Math.round(fps)} • DC: ${renderer.drawCalls}</div>`;
    }
  }

  function frame(ts) {
    const dt = Math.min((ts - lastTs) / 1000, 0.1);
    lastTs = ts;
    frameMs = dt * 1000;
    fps = fps * 0.9 + (dt > 0 ? 1 / dt : 60) * 0.1;

    const ctrl = input.poll();
    if (ctrl.cameraNext && mode === 'driving') {
      save.cameraMode = (save.cameraMode + 1) % 3;
      persist();
    }
    if (ctrl.pause && (mode === 'driving' || mode === 'paused')) {
      setMode(mode === 'driving' ? 'paused' : 'driving');
    }

    if (mode === 'driving' || mode === 'benchmark') {
      loop.advance(dt, (stepDt) => {
        const autoCtrl = mode === 'benchmark'
          ? { throttle: 0.7, brake: 0, steer: 0, handbrake: 0 }
          : ctrl;
        stepVehicle(vehicle, autoCtrl, stepDt, {
          seed: save.worldSeed,
          simProfile: save.simProfile,
          weather: save.weather,
        });
        stepTraffic(traffic, vehicle.x, vehicle.z, stepDt, save.worldSeed);
        resolveTrafficCollisions(vehicle, traffic);
      });
      if (mode === 'driving') audio.update(vehicle);
    }

    const activeChunks = chunksMgr.update(vehicle.x, vehicle.z);
    const tier = QUALITY_TIERS[save.qualityTier] || QUALITY_TIERS.medium;
    renderer.render(vehicle, activeChunks, traffic, {
      seed: save.worldSeed,
      timeOfDay: save.timeOfDay,
      weather: save.weather,
      drawDistance: tier.drawDistance,
      cameraMode: save.cameraMode,
    });

    if (benchActive && mode === 'benchmark') {
      benchSamples.push(frameMs);
      const pEl = document.getElementById('bench-progress');
      if (pEl) pEl.textContent = `Collecting frames: ${benchSamples.length} / 90`;
      if (benchSamples.length >= 90) {
        benchActive = false;
        const rec = recommendTierFromFrameTimes(benchSamples, 60);
        save.benchmark = rec;
        save.qualityTier = rec.tier;
        chunksMgr.setRadius(QUALITY_TIERS[rec.tier].chunkRadius);
        resize();
        persist();
        uiRoot.innerHTML = `
          <div class="overlay menu-bg">
            <div class="panel">
              <h2>BENCHMARK COMPLETE</h2>
              <p>Avg frame time: <strong>${rec.avgMs} ms</strong> • p95: <strong>${rec.p95Ms} ms</strong> • Est FPS: <strong>${rec.estimatedFps}</strong></p>
              <p>Recommended Tier: <strong>${QUALITY_TIERS[rec.tier].label}</strong> (applied)</p>
              <div class="btn-row">
                <button id="btn-bench-done" class="btn primary">ENTER WORLD</button>
                <button id="btn-bench-menu" class="btn">MAIN MENU</button>
              </div>
            </div>
          </div>
        `;
        document.getElementById('btn-bench-done').onclick = () => { audio.unlock(); setMode('driving'); };
        document.getElementById('btn-bench-menu').onclick = () => setMode('menu');
      }
    }

    updateHud();
    requestAnimationFrame(frame);
  }

  renderOverlay();
  requestAnimationFrame(frame);
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', bootstrapDriveAmerica);
}
