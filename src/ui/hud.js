import { UI_PRESETS, SIM_PROFILES, WEATHER_MODES } from '../core/config.js';
import { VEHICLES } from '../physics/vehicles.js';

export class UIController {
  constructor(root, callbacks) {
    this.root = root;
    this.cb = callbacks;
    this.hudEl = null;
  }

  renderScreen(screen, settings, state) {
    if (screen === 'menu') {
      this.hudEl = null;
      this.root.innerHTML = `
        <div class="overlay">
          <div class="menu-card">
            <div class="brand-eyebrow">Procedural American Open-World Simulator</div>
            <div class="brand-title">Drive America</div>
            <div class="brand-sub">
              Standalone zero-WASM WebGL2 vertical slice with deterministic procedural highways,
              fixed-timestep vehicle dynamics, traffic, and configurable simulation depth.
            </div>
            <div class="field">
              <label for="seed-input">World Seed (Deterministic)</label>
              <input id="seed-input" type="number" value="${settings.seed}" />
            </div>
            <div class="btn-row">
              <button class="btn btn-primary" data-action="play">Drive Now</button>
              <button class="btn" data-action="garage">Garage (${VEHICLES.length} Vehicles)</button>
              <button class="btn" data-action="settings">Settings</button>
            </div>
          </div>
        </div>
      `;
      this._bindCommon();
      const seedEl = this.root.querySelector('#seed-input');
      if (seedEl) {
        seedEl.addEventListener('change', () => {
          const v = parseInt(seedEl.value, 10);
          if (!Number.isNaN(v)) this.cb.onSeedChange(v);
        });
      }
      return;
    }

    if (screen === 'garage') {
      this.hudEl = null;
      const cards = VEHICLES.map((v) => `
        <div class="vehicle-card ${v.id === settings.vehicleId ? 'selected' : ''}" data-vehicle="${v.id}">
          <div class="vehicle-name">${v.name} <span style="color:#f59e0b;font-size:12px;">(${v.category})</span></div>
          <div class="vehicle-meta">${v.drivetrain} · ${v.massKg} kg · ${v.peakTorqueNm} Nm · Redline ${v.redlineRpm} RPM</div>
          <div class="vehicle-meta" style="font-size:11px;opacity:0.75;">Provenance: ${v.provenance}</div>
        </div>
      `).join('');
      this.root.innerHTML = `
        <div class="overlay">
          <div class="menu-card">
            <div class="brand-eyebrow">Vehicle Selection</div>
            <div class="brand-title" style="font-size:28px;">Garage</div>
            ${cards}
            <div class="btn-row">
              <button class="btn btn-primary" data-action="play">Drive Selected</button>
              <button class="btn" data-action="menu">Back</button>
            </div>
          </div>
        </div>
      `;
      this._bindCommon();
      this.root.querySelectorAll('[data-vehicle]').forEach((el) => {
        el.addEventListener('click', () => {
          this.cb.onSelectVehicle(el.getAttribute('data-vehicle'));
        });
      });
      return;
    }

    if (screen === 'pause' || screen === 'settings') {
      this.hudEl = null;
      const presetOpts = UI_PRESETS.map((p) => `<option value="${p.id}" ${p.id === settings.uiPreset ? 'selected' : ''}>${p.label}</option>`).join('');
      const simOpts = Object.entries(SIM_PROFILES).map(([k, v]) => `<option value="${k}" ${k === settings.simProfile ? 'selected' : ''}>${v.label}</option>`).join('');
      const weatherOpts = Object.entries(WEATHER_MODES).map(([k, v]) => `<option value="${k}" ${k === settings.weather ? 'selected' : ''}>${v.label}</option>`).join('');
      this.root.innerHTML = `
        <div class="overlay">
          <div class="menu-card">
            <div class="brand-eyebrow">${screen === 'pause' ? 'Paused' : 'Configuration'}</div>
            <div class="brand-title" style="font-size:28px;">${screen === 'pause' ? 'Drive America' : 'Settings'}</div>
            <div class="grid-2">
              <div class="field">
                <label>HUD Preset</label>
                <select id="opt-preset">${presetOpts}</select>
              </div>
              <div class="field">
                <label>Simulation Profile</label>
                <select id="opt-sim">${simOpts}</select>
              </div>
              <div class="field">
                <label>Weather / Time</label>
                <select id="opt-weather">${weatherOpts}</select>
              </div>
              <div class="field">
                <label>Graphics Quality</label>
                <select id="opt-quality">
                  <option value="low" ${settings.quality === 'low' ? 'selected' : ''}>Low</option>
                  <option value="medium" ${settings.quality === 'medium' ? 'selected' : ''}>Medium</option>
                  <option value="high" ${settings.quality === 'high' ? 'selected' : ''}>High</option>
                </select>
              </div>
            </div>
            <div class="btn-row" style="font-size:13px;align-items:center;">
              <label><input type="checkbox" id="opt-abs" ${settings.abs ? 'checked' : ''} /> ABS</label>
              <label><input type="checkbox" id="opt-tc" ${settings.tc ? 'checked' : ''} /> TC</label>
              <label><input type="checkbox" id="opt-esc" ${settings.esc ? 'checked' : ''} /> ESC</label>
              <label><input type="checkbox" id="opt-auto" ${settings.autoShift ? 'checked' : ''} /> Auto Shift</label>
              <label><input type="checkbox" id="opt-audio" ${settings.audioEnabled ? 'checked' : ''} /> Audio</label>
            </div>
            <div class="btn-row">
              <button class="btn btn-primary" data-action="${screen === 'pause' ? 'resume' : 'play'}">${screen === 'pause' ? 'Resume' : 'Drive'}</button>
              <button class="btn" data-action="garage">Garage</button>
              <button class="btn" data-action="menu">Main Menu</button>
            </div>
          </div>
        </div>
      `;
      this._bindCommon();
      const bind = (id, fn) => {
        const el = this.root.querySelector(id);
        if (el) el.addEventListener('change', () => fn(el));
      };
      bind('#opt-preset', (el) => this.cb.onSettingChange('uiPreset', el.value));
      bind('#opt-sim', (el) => this.cb.onSimProfile(el.value));
      bind('#opt-weather', (el) => this.cb.onSettingChange('weather', el.value));
      bind('#opt-quality', (el) => this.cb.onSettingChange('quality', el.value));
      bind('#opt-abs', (el) => this.cb.onSettingChange('abs', el.checked));
      bind('#opt-tc', (el) => this.cb.onSettingChange('tc', el.checked));
      bind('#opt-esc', (el) => this.cb.onSettingChange('esc', el.checked));
      bind('#opt-auto', (el) => this.cb.onSettingChange('autoShift', el.checked));
      bind('#opt-audio', (el) => this.cb.onSettingChange('audioEnabled', el.checked));
      return;
    }

    // Driving HUD shell
    this.root.innerHTML = `
      <div class="rain-overlay" id="rain-overlay"></div>
      <div class="hud-corner-tl" id="hud-tl"></div>
      <div class="hud-corner-tr panel-interactive">
        <div class="btn-row" style="margin-top:0;gap:6px;">
          <button class="btn" style="padding:5px 10px;font-size:12px;" data-action="camera">Cam (C)</button>
          <button class="btn" style="padding:5px 10px;font-size:12px;" data-action="reset">Reset (R)</button>
          <button class="btn" style="padding:5px 10px;font-size:12px;" data-action="pause">Menu (Esc)</button>
        </div>
        <div id="hud-tr"></div>
      </div>
      <div class="hud-corner-bl" id="hud-bl"></div>
      <div class="hud-corner-br" id="hud-br"></div>
      <div class="touch-controls">
        <div class="touch-group">
          <button class="touch-btn" data-touch="left" aria-label="Steer Left">◀</button>
          <button class="touch-btn" data-touch="right" aria-label="Steer Right">▶</button>
        </div>
        <div class="touch-group">
          <button class="touch-btn" data-touch="brake" aria-label="Brake">BRK</button>
          <button class="touch-btn" data-touch="hb" aria-label="Handbrake">HB</button>
          <button class="touch-btn" data-touch="gas" aria-label="Accelerate">GAS</button>
        </div>
      </div>
    `;
    this._bindCommon();
    this._bindTouch();
    this.hudEl = {
      tl: this.root.querySelector('#hud-tl'),
      tr: this.root.querySelector('#hud-tr'),
      bl: this.root.querySelector('#hud-bl'),
      br: this.root.querySelector('#hud-br'),
      rain: this.root.querySelector('#rain-overlay'),
    };
    this.updateHUD(state, settings);
  }

  _bindTouch() {
    if (!this.cb.onTouch) return;
    this.root.querySelectorAll('[data-touch]').forEach((el) => {
      const key = el.getAttribute('data-touch');
      const start = (e) => { e.preventDefault(); this.cb.onTouch(key, true); };
      const end = (e) => { e.preventDefault(); this.cb.onTouch(key, false); };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('pointerleave', end);
    });
  }

  _bindCommon() {
    this.root.querySelectorAll('[data-action]').forEach((el) => {
      el.addEventListener('click', () => {
        this.cb.onAction(el.getAttribute('data-action'));
      });
    });
  }

  updateHUD(state, settings) {
    if (!this.hudEl) return;
    const p = state.player;
    const speedMph = Math.round(Math.abs(p.vz) * 2.23694);
    const gearText = p.gear === -1 ? 'R' : p.gear === 0 ? 'N' : String(p.gear);
    const rpmPct = Math.min(100, Math.max(0, (p.rpm / p.spec.redlineRpm) * 100));
    const preset = settings.uiPreset;

    if (this.hudEl.rain) {
      this.hudEl.rain.classList.toggle('active', settings.weather === 'rain');
    }

    // Speedometer (shown in all presets)
    this.hudEl.br.innerHTML = `
      <div class="speed-box">
        <div class="speed-val">${speedMph}</div>
        <div class="speed-unit">MPH · ${p.spec.category}</div>
        <div class="gear-badge">${gearText}</div>
        <div class="rpm-bar"><div class="rpm-fill" style="width:${rpmPct.toFixed(1)}%"></div></div>
        ${preset !== 'driving' ? `
          <div class="assist-tags">
            <span class="tag ${p.absActive ? 'active' : ''}">ABS</span>
            <span class="tag ${p.tcActive ? 'active' : ''}">TC</span>
            <span class="tag ${p.escActive ? 'active' : ''}">ESC</span>
          </div>
        ` : ''}
      </div>
    `;

    // Left bottom hints / telemetry
    if (preset === 'driving') {
      this.hudEl.bl.innerHTML = '';
    } else if (preset === 'casual') {
      this.hudEl.bl.innerHTML = `
        <div class="hud-pill controls-hint">
          <b>WASD / Arrows</b> Drive · <b>Space</b> Handbrake · <b>Q/E</b> Shift · <b>C</b> Camera · <b>R</b> Reset
        </div>
      `;
    } else if (preset === 'light-racing' || preset === 'competitive') {
      this.hudEl.bl.innerHTML = `
        <div class="hud-pill mono">
          RPM: ${Math.round(p.rpm)} | G-Lat: ${(p.latAccel / 9.81).toFixed(2)}g | G-Long: ${(p.longAccel / 9.81).toFixed(2)}g<br/>
          Front Load: ${Math.round(p.frontLoadN)} N | Rear Load: ${Math.round(p.rearLoadN)} N<br/>
          Surface: ${p.surface} | Slip: ${(p.slipRatio * 100).toFixed(0)}%
        </div>
      `;
    } else if (preset === 'performance') {
      this.hudEl.bl.innerHTML = `
        <div class="hud-pill mono">
          FPS: ${state.fps} | Frame: ${state.frameMs.toFixed(1)} ms<br/>
          Draws: ${state.drawCalls} | Tris: ${state.triangles}<br/>
          WebGPU: ${state.webgpuDetected ? 'Detected' : 'No'} | Input: ${state.inputDevice}
        </div>
      `;
    } else {
      // debug
      this.hudEl.bl.innerHTML = `
        <div class="hud-pill mono">
          Seed: ${settings.seed} | Biome: ${state.biome}<br/>
          Pos: (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})<br/>
          Yaw: ${((p.yaw * 180) / Math.PI).toFixed(1)}° | Steer: ${((p.steerAngle * 180) / Math.PI).toFixed(1)}°<br/>
          FPS: ${state.fps} | Tris: ${state.triangles} | Surface: ${p.surface}
        </div>
      `;
    }

    // Top-left status badge + speed limit + pursuit alert
    if (preset === 'driving') {
      this.hudEl.tl.innerHTML = state.pursuitActive
        ? `<div class="hud-pill" style="background:rgba(185,28,28,0.88);border-color:#fca5a5;font-weight:800;">🚨 POLICE PURSUIT</div>`
        : '';
    } else {
      const headingDeg = (((p.yaw * 180) / Math.PI) % 360 + 360) % 360;
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      const compass = dirs[Math.round(headingDeg / 45) % 8];
      this.hudEl.tl.innerHTML = `
        <div class="hud-pill"><b>${state.biome.toUpperCase()}</b> · ${WEATHER_MODES[settings.weather].label} · ${compass} · ${preset}</div>
        <div class="hud-pill mono">LIMIT <b>${state.speedLimitMph}</b> MPH · ODO ${state.odometerMiles.toFixed(2)} mi · TOP ${state.topSpeedMph} MPH</div>
        ${state.pursuitActive ? `<div class="hud-pill" style="background:rgba(185,28,28,0.88);border-color:#fca5a5;font-weight:800;">🚨 POLICE PURSUIT — ${Math.round(state.nearestPoliceDist)}m</div>` : ''}
      `;
    }
  }
}
