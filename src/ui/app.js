// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Game-first UI layer: Main Menu, Pause/Settings, 6 HUD Presets, Touch Controls.
 * Emits intents; never mutates physics directly.
 */

import { VEHICLES } from '../vehicle/state.js';

export const HUD_PRESETS = ['driving', 'casual', 'light-racing', 'competitive', 'performance', 'debugging'];

export function createUI(root, initialSave, caps, handlers) {
  root.innerHTML = `
    <div id="viewport"></div>

    <div id="hud" class="hidden">
      <div class="hud-top">
        <div class="hud-chip" id="hud-left"></div>
        <div style="display:flex;gap:6px;">
          <button class="btn-small" id="btn-audio">Audio (M)</button>
          <button class="btn-small" id="btn-cam">Camera (C)</button>
          <button class="btn-small" id="btn-hud">HUD (H)</button>
          <button class="btn-small" id="btn-pause">Pause (Esc)</button>
        </div>
      </div>
      <canvas id="minimap" width="150" height="150"></canvas>
      <div class="controls-hint" id="hud-hint">WASD / Arrows: Drive · Space: Handbrake · C: Camera · H: HUD · M: Audio · R: Reset · Esc: Menu</div>
      <div class="hud-bottom">
        <div class="speedo" id="hud-speedo">
          <div class="val" id="speed-val">0</div>
          <div class="unit" id="speed-unit">MPH</div>
          <div class="gear-badge">
            <span id="gear-val">G1</span>
            <span id="rpm-val">850 RPM</span>
          </div>
        </div>
      </div>
      <div class="touch-pad ${caps.touch ? 'active' : ''}" id="touch-pad">
        <div class="touch-group">
          <button class="touch-btn" id="t-left">◀</button>
          <button class="touch-btn" id="t-right">▶</button>
        </div>
        <div class="touch-group">
          <button class="touch-btn" id="t-brake">BRK</button>
          <button class="touch-btn" id="t-gas">GAS</button>
        </div>
      </div>
    </div>

    <div id="menu" class="overlay">
      <div class="panel">
        <h1>DRIVE AMERICA</h1>
        <p class="subtitle">Procedural Open-World Driving Simulator · WebGL2 (No WASM)</p>

        <div class="field">
          <label>Vehicle (procedural specs)</label>
          <select id="sel-vehicle">
            ${Object.values(VEHICLES).map((v) => `<option value="${v.id}">${v.name} — ${v.class} (${v.maxPowerKw} kW)</option>`).join('')}
          </select>
        </div>

        <div class="field">
          <label>World Seed</label>
          <input id="inp-seed" type="text" maxlength="40" value="${initialSave.seed}" />
        </div>

        <div class="row">
          <div class="field" style="flex:1;margin:0;">
            <label>Quality</label>
            <select id="sel-quality">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div class="field" style="flex:1;margin:0;">
            <label>Units</label>
            <select id="sel-units">
              <option value="mph">MPH</option>
              <option value="kmh">KM/H</option>
            </select>
          </div>
          <div class="field" style="flex:1;margin:0;">
            <label>Time / Weather</label>
            <select id="sel-time">
              <option value="day">Day</option>
              <option value="sunset">Sunset</option>
              <option value="night">Night</option>
              <option value="fog">Fog</option>
            </select>
          </div>
        </div>

        <div class="row" style="margin-top:16px;">
          <button class="btn-primary" id="btn-drive">Drive</button>
        </div>

        <div class="meta">
          WebGL2: ${caps.webgl2 ? 'Yes' : 'No'} · WebGPU: ${caps.webgpu ? 'Detected' : 'No'} ·
          Gamepad: ${caps.gamepad ? 'Supported' : 'No'} · Storage: ${caps.localStorage ? 'localStorage' : 'Memory'}
        </div>
      </div>
    </div>

    <div id="unsupported" class="overlay hidden">
      <div class="panel">
        <h1>WebGL2 Required</h1>
        <p class="subtitle">This browser does not expose WebGL2, which Drive America requires for 3D rendering.</p>
      </div>
    </div>
  `;

  const viewport = root.querySelector('#viewport');
  const menu = root.querySelector('#menu');
  const hud = root.querySelector('#hud');
  const hudLeft = root.querySelector('#hud-left');
  const speedVal = root.querySelector('#speed-val');
  const speedUnit = root.querySelector('#speed-unit');
  const gearVal = root.querySelector('#gear-val');
  const rpmVal = root.querySelector('#rpm-val');
  const selVehicle = root.querySelector('#sel-vehicle');
  const inpSeed = root.querySelector('#inp-seed');
  const selQuality = root.querySelector('#sel-quality');
  const selUnits = root.querySelector('#sel-units');
  const selTime = root.querySelector('#sel-time');
  const minimap = root.querySelector('#minimap');
  const btnAudio = root.querySelector('#btn-audio');

  selVehicle.value = initialSave.vehicleId;
  selQuality.value = initialSave.quality;
  selUnits.value = initialSave.units;
  selTime.value = initialSave.timeOfDay || 'day';

  root.querySelector('#btn-drive').addEventListener('click', () => {
    handlers.onDrive({
      vehicleId: selVehicle.value,
      seed: inpSeed.value.trim() || 'USA-INTERSTATE-95',
      quality: selQuality.value,
      units: selUnits.value,
      timeOfDay: selTime.value,
    });
  });

  root.querySelector('#btn-pause').addEventListener('click', () => handlers.onToggleMenu());
  root.querySelector('#btn-cam').addEventListener('click', () => handlers.onCycleCamera());
  root.querySelector('#btn-hud').addEventListener('click', () => handlers.onCycleHud());
  btnAudio.addEventListener('click', () => handlers.onToggleAudio());

  // Touch bindings
  const bindTouch = (id, key, val) => {
    const el = root.querySelector(id);
    const on = (e) => { e.preventDefault(); handlers.onTouch({ [key]: val }); };
    const off = (e) => { e.preventDefault(); handlers.onTouch({ [key]: 0 }); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  };
  bindTouch('#t-left', 'steer', 1);
  bindTouch('#t-right', 'steer', -1);
  bindTouch('#t-gas', 'throttle', 1);
  bindTouch('#t-brake', 'brake', 1);

  return {
    viewport,
    minimap,
    setAudioLabel(muted) {
      btnAudio.textContent = muted ? 'Muted (M)' : 'Audio (M)';
    },
    showUnsupported() {
      menu.classList.add('hidden');
      hud.classList.add('hidden');
      root.querySelector('#unsupported').classList.remove('hidden');
    },
    setMenuOpen(open) {
      menu.classList.toggle('hidden', !open);
      hud.classList.toggle('hidden', open);
    },
    updateHud(state, { units, hudPreset, fps, cameraMode, seed }) {
      const spd = Math.abs(state.speed);
      const disp = units === 'kmh' ? spd * 3.6 : spd * 2.23694;
      speedVal.textContent = Math.round(disp).toString();
      speedUnit.textContent = units.toUpperCase();
      gearVal.textContent = state.gear === -1 ? 'R' : `G${state.gear}`;
      rpmVal.textContent = `${Math.round(state.rpm)} RPM`;

      const miles = (state.distanceM / 1609.34).toFixed(2);
      if (hudPreset === 'debugging') {
        hudLeft.textContent = `FPS ${fps} · ${state.surface} · X:${state.x.toFixed(1)} Z:${state.z.toFixed(1)} · ${state.accelG.toFixed(2)}G / ${state.latG.toFixed(2)}G · Cam:${cameraMode}`;
      } else if (hudPreset === 'performance') {
        hudLeft.textContent = `FPS ${fps} · Surface: ${state.surface} · Preset: ${hudPreset}`;
      } else if (hudPreset === 'competitive' || hudPreset === 'light-racing') {
        hudLeft.textContent = `${miles} mi · ${state.surface.toUpperCase()} · ${state.latG.toFixed(2)}G`;
      } else {
        hudLeft.textContent = `Seed: ${seed} · ${miles} mi · ${state.surface}`;
      }
    },
  };
}
