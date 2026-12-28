// Game screens + HUD (Phase 8). DOM only — no simulation logic here beyond formatting.
// Callbacks into main.js are wired through `cb`.

import { VEHICLES } from './vehicles.js';
import { PROFILES } from './physics.js';
import { ACTIONS, keyLabel } from './input.js';
import { clamp } from './rng.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['screen-boot', 'screen-menu', 'screen-garage', 'screen-world', 'screen-settings', 'screen-bench', 'screen-pause'];
export const PAINTS = ['#c22430', '#1d4ed8', '#e8b10e', '#e5e7eb', '#111827', '#065f46', '#dc2626', '#9333ea', '#f97316', '#0ea5e9'];
export const PROFILE_DESCS = {
  arcade: 'Arcade: all assists on, extra grip, no wear/fade. Forgiving.',
  assisted: 'Assisted: ABS/TC/ESC on, tire temperatures active. Balanced default.',
  simulation: 'Simulation: ABS on, TC/ESC/steering help off, brake fade + wear active.',
  hardcore: 'Hardcore: no assists, manual shifting (E/Q), full thermal/wear effects.',
};
const ROAD_MINIMAP_COLORS = { highway: '#f59e0b', arterial: '#7dd3fc', town: '#cbd5e1', rural: '#64748b' };

export class GameUI {
  constructor(cb) {
    this.cb = cb;
    this.input = null;
    this.selectedVehicleId = VEHICLES[0].id;
    this.paint = '#c22430';
    this._centerMsgTimer = 0;
    this._lastMinimap = 0;
    this._wire();
  }

  setInput(input) { this.input = input; }

  show(screenId) {
    for (const id of SCREENS) $(id).classList.toggle('hidden', id !== screenId);
    if (screenId) $(screenId).classList.remove('hidden');
  }
  showNone() { for (const id of SCREENS) $(id).classList.add('hidden'); }

  setBoot(pct, msg) {
    $('boot-bar-fill').style.width = `${clamp(pct, 0, 100)}%`;
    if (msg) $('boot-status').textContent = msg;
  }
  showUnsupported() {
    $('boot-unsupported').classList.remove('hidden');
    $('boot-status').textContent = 'Drive America could not start.';
  }

  _wire() {
    const click = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
    click('btn-menu-drive', () => this.cb.onAction('menuDrive'));
    click('btn-menu-settings', () => this.cb.onAction('openSettings', 'graphics'));
    click('btn-menu-controls', () => this.cb.onAction('openSettings', 'input'));
    click('btn-menu-bench', () => this.cb.onAction('openBench'));
    click('btn-garage-back', () => this.cb.onAction('garageBack'));
    click('btn-garage-continue', () => this.cb.onAction('garageContinue'));
    click('btn-world-back', () => this.cb.onAction('worldBack'));
    click('btn-world-back2', () => this.cb.onAction('worldBack'));
    click('btn-world-start', () => this.cb.onAction('worldStart'));
    click('btn-random-seed', () => {
      const s = 'seed-' + Math.floor(Math.random() * 1e9).toString(36);
      $('world-seed').value = s;
    });
    click('btn-settings-close', () => this.cb.onAction('settingsClose'));
    click('btn-open-bench', () => this.cb.onAction('openBench'));
    click('btn-bench-back', () => this.cb.onAction('benchBack'));
    click('btn-bench-run', () => this.cb.onAction('benchRun'));
    click('btn-bench-apply', () => this.cb.onAction('benchApply'));
    click('btn-resume', () => this.cb.onAction('resume'));
    click('btn-pause-settings', () => this.cb.onAction('openSettings', 'graphics'));
    click('btn-respawn', () => this.cb.onAction('respawn'));
    click('btn-pause-bench', () => this.cb.onAction('openBench'));
    click('btn-quit-menu', () => this.cb.onAction('quitMenu'));
    click('btn-reset-save', () => this.cb.onAction('resetSave'));
    document.querySelectorAll('#hud-presetbar button').forEach((b) => {
      b.addEventListener('click', () => this.cb.onAction('hudPreset', b.dataset.preset));
    });
    document.querySelectorAll('.tabs .tab').forEach((t) => {
      t.addEventListener('click', () => this.setTab(t.dataset.tab));
    });
    const settingsEl = $('screen-settings');
    settingsEl.addEventListener('input', () => this.cb.onSettings(this.readSettings()));
    settingsEl.addEventListener('change', () => this.cb.onSettings(this.readSettings()));
    $('world-tod').addEventListener('input', (e) => this._todLabel(parseFloat(e.target.value)));
    $('world-profile').addEventListener('change', (e) => {
      $('world-profile-desc').textContent = PROFILE_DESCS[e.target.value] || '';
    });
    $('set-profile').addEventListener('change', (e) => {
      // choosing a profile applies its assist defaults (simulation tab)
      const p = PROFILES[e.target.value];
      if (p) {
        $('as-abs').checked = p.abs; $('as-tc').checked = p.tc; $('as-esc').checked = p.esc;
        $('as-steer').checked = p.steeringAssist; $('as-auto').checked = p.autoTrans;
        $('set-profile-desc').textContent = PROFILE_DESCS[e.target.value] || '';
        this.cb.onSettings(this.readSettings());
      }
    });
    $('paint-custom').addEventListener('input', (e) => {
      this.paint = e.target.value;
      this._syncPaintRow();
      this.cb.onAction('paint', this.paint);
    });
  }

  _todLabel(hours) {
    const h = Math.floor(hours), m = Math.floor((hours - h) * 60);
    $('world-tod-label').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  setTab(name) {
    document.querySelectorAll('.tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    for (const t of ['graphics', 'audio', 'input', 'simulation']) {
      $('tab-' + t).classList.toggle('hidden', t !== name);
    }
  }

  // ---- garage ----
  buildGarage(selectedId, paint) {
    this.selectedVehicleId = selectedId || VEHICLES[0].id;
    this.paint = paint || VEHICLES[0].paint;
    const grid = $('garage-grid');
    grid.innerHTML = '';
    $('garage-count').textContent = `${VEHICLES.length} vehicles · specs estimated (see badge)`;
    for (const v of VEHICLES) {
      const card = document.createElement('button');
      card.className = 'car-card' + (v.id === this.selectedVehicleId ? ' selected' : '');
      card.innerHTML = `<div class="swatch" style="background:${this.paintFor(v.id)}"></div>
        <h3>${v.name}</h3><div class="meta">${v.classLabel} · ${v.year}</div>
        <div class="meta">${v.engine.peakPowerHp} hp · ${v.drivetrain} · ${v.massKg} kg</div>`;
      card.addEventListener('click', () => {
        this.selectedVehicleId = v.id;
        this._refreshGarageCards();
        this._refreshGarageDetail();
        this.cb.onAction('selectVehicle', v.id);
      });
      grid.appendChild(card);
    }
    this._syncPaintRow();
    this._refreshGarageDetail();
  }

  paintFor(id) {
    const v = VEHICLES.find((x) => x.id === id);
    return id === this.selectedVehicleId ? this.paint : (v ? v.paint : '#888');
  }

  _refreshGarageCards() {
    document.querySelectorAll('.car-card').forEach((c, i) => {
      c.classList.toggle('selected', VEHICLES[i].id === this.selectedVehicleId);
      const sw = c.querySelector('.swatch');
      if (sw) sw.style.background = this.paintFor(VEHICLES[i].id);
    });
  }

  _refreshGarageDetail() {
    const v = VEHICLES.find((x) => x.id === this.selectedVehicleId) || VEHICLES[0];
    $('g-name').textContent = v.name;
    $('g-class').textContent = `${v.classLabel} · ${v.year} · ${v.drivetrain}`;
    const rows = [
      ['Mass', `${v.massKg} kg`],
      ['Power (est.)', `${v.engine.peakPowerHp} hp`],
      ['Peak torque', `${v.engine.peakTorqueNm} Nm`],
      ['Engine', v.engine.type],
      ['Redline', `${v.engine.redlineRpm} rpm`],
      ['Front weight', `${Math.round(v.frontWeightShare * 100)}%`],
      ['Wheelbase', `${v.wheelbase} m`],
      ['Gears', v.gears.length === 1 ? 'Single-speed' : `${v.gears.length}-speed`],
    ];
    $('g-specs').innerHTML = rows.map(([k, val]) => `<dt>${k}</dt><dd>${val}</dd>`).join('');
    $('g-confidence').textContent = v.specSource;
    this._syncPaintRow();
  }

  _syncPaintRow() {
    const row = $('paint-row');
    row.innerHTML = '';
    for (const c of PAINTS) {
      const b = document.createElement('button');
      b.className = 'paint-dot' + (c.toLowerCase() === String(this.paint).toLowerCase() ? ' selected' : '');
      b.style.background = c;
      b.title = c;
      b.addEventListener('click', () => {
        this.paint = c;
        $('paint-custom').value = c;
        this._syncPaintRow();
        this._refreshGarageCards();
        this.cb.onAction('paint', c);
      });
      row.appendChild(b);
    }
  }

  setPaint(p) {
    this.paint = p;
    const pc = $('paint-custom');
    if (pc && /^#[0-9a-f]{6}$/i.test(p)) pc.value = p;
    this._syncPaintRow();
    this._refreshGarageCards();
  }

  // ---- world setup ----
  syncWorldSetup(cfg) {
    $('world-seed').value = cfg.seed ?? 'route66';
    $('world-tod').value = cfg.tod ?? 10.5;
    this._todLabel(parseFloat($('world-tod').value));
    $('world-weather').value = cfg.weather || 'clear';
    $('world-profile').value = cfg.profile || 'assisted';
    $('world-profile-desc').textContent = PROFILE_DESCS[cfg.profile || 'assisted'] || '';
  }
  readWorldSetup() {
    return {
      seed: $('world-seed').value.trim() || 'route66',
      tod: parseFloat($('world-tod').value),
      weather: $('world-weather').value,
      profile: $('world-profile').value,
    };
  }

  // ---- settings ----
  syncSettings(save) {
    const s = save.settings;
    $('set-quality').value = s.quality;
    $('set-renderScale').value = s.renderScale;
    $('set-renderScale-val').textContent = `${Math.round(s.renderScale * 100)}%`;
    $('set-adaptive').checked = !!s.adaptiveResolution;
    $('set-shadows').checked = !!s.shadows;
    $('set-shadowRes').value = String(s.shadowSize);
    $('set-vegetation').value = s.vegetation;
    $('set-vegetation-val').textContent = `${Math.round(s.vegetation * 100)}%`;
    $('set-traffic').value = s.traffic;
    $('set-traffic-val').textContent = `${Math.round(s.traffic * 100)}%`;
    $('set-rain').checked = !!s.rainParticles;
    $('set-volume').value = s.volume;
    $('set-volume-val').textContent = `${Math.round(s.volume * 100)}%`;
    $('set-mute').checked = !!s.muted;
    $('set-deadzone').value = save.input.gamepad.deadzone;
    $('set-deadzone-val').textContent = Number(save.input.gamepad.deadzone).toFixed(2);
    $('set-sensitivity').value = save.input.gamepad.sensitivity;
    $('set-sensitivity-val').textContent = Number(save.input.gamepad.sensitivity).toFixed(2);
    $('set-rumble').checked = !!save.input.gamepad.rumble;
    $('set-profile').value = s.simProfile;
    $('set-profile-desc').textContent = PROFILE_DESCS[s.simProfile] || '';
    $('as-abs').checked = !!s.assists.abs;
    $('as-tc').checked = !!s.assists.tc;
    $('as-esc').checked = !!s.assists.esc;
    $('as-steer').checked = !!s.assists.steeringAssist;
    $('as-auto').checked = !!s.assists.autoTrans;
    $('as-damage').checked = !!s.damage;
    $('set-hud').value = s.hudPreset;
    $('set-camera').value = s.camera;
    $('set-current-quality').textContent = `Preset: ${s.quality}`;
    this.buildBindings(save.input.bindings);
  }

  readSettings() {
    return {
      quality: $('set-quality').value,
      renderScale: parseFloat($('set-renderScale').value),
      adaptiveResolution: $('set-adaptive').checked,
      shadows: $('set-shadows').checked,
      shadowSize: parseInt($('set-shadowRes').value, 10),
      vegetation: parseFloat($('set-vegetation').value),
      traffic: parseFloat($('set-traffic').value),
      rainParticles: $('set-rain').checked,
      volume: parseFloat($('set-volume').value),
      muted: $('set-mute').checked,
      deadzone: parseFloat($('set-deadzone').value),
      sensitivity: parseFloat($('set-sensitivity').value),
      rumble: $('set-rumble').checked,
      simProfile: $('set-profile').value,
      assists: {
        abs: $('as-abs').checked, tc: $('as-tc').checked, esc: $('as-esc').checked,
        steeringAssist: $('as-steer').checked, autoTrans: $('as-auto').checked,
      },
      damage: $('as-damage').checked,
      hudPreset: $('set-hud').value,
      camera: $('set-camera').value,
    };
  }

  buildBindings(bindings) {
    const list = $('bindings-list');
    list.innerHTML = '';
    for (const [action, label] of ACTIONS) {
      const row = document.createElement('div');
      row.className = 'bind-row';
      row.innerHTML = `<span>${label}</span>`;
      const btn = document.createElement('button');
      btn.className = 'bind-btn';
      btn.textContent = keyLabel(bindings[action]);
      btn.addEventListener('click', () => {
        if (!this.input) return;
        btn.textContent = 'press a key…';
        btn.classList.add('capturing');
        this.input.startCapture((code) => {
          btn.classList.remove('capturing');
          if (code === 'Escape') { btn.textContent = keyLabel(bindings[action]); return; }
          bindings[action] = code;
          btn.textContent = keyLabel(code);
          this.cb.onAction('rebind', { action, code, bindings: { ...bindings } });
        });
      });
      row.appendChild(btn);
      list.appendChild(row);
    }
  }

  setGamepadStatus(text) {
    $('gp-status').textContent = text;
  }

  // ---- HUD ----
  showHUD(on) {
    $('hud').classList.toggle('hidden', !on);
  }
  setHudPreset(p) {
    $('hud').dataset.preset = p;
    document.querySelectorAll('#hud-presetbar button').forEach((b) => {
      b.classList.toggle('active', b.dataset.preset === p);
    });
    const sel = $('set-hud');
    if (sel) sel.value = p;
  }
  centerMessage(msg, seconds = 2.5) {
    const el = $('hud-center-msg');
    el.textContent = msg || '';
    this._centerMsgTimer = msg ? seconds : 0;
  }

  updateHUD(d) {
    $('hud-speed').textContent = String(Math.round(d.speedKph || 0));
    $('hud-gear').textContent = d.gearLabel || '—';
    $('hud-rps').textContent = `${Math.round(d.rpm || 0)} rpm`;
    $('rpm-fill').style.width = `${clamp(((d.rpm || 0) / (d.redline || 7000)) * 100, 0, 100)}%`;
    $('rpm-redline').style.left = `${clamp(100 - ((d.limiterFrac ?? 0.12) * 100), 4, 96)}%`;
    $('hud-vehicle').textContent = d.vehicleName || '';
    $('hud-profile').textContent = d.profileLabel || '';
    if (d.assists) {
      $('as-abs-ind').classList.toggle('on', !!d.assists.abs);
      $('as-tc-ind').classList.toggle('on', !!d.assists.tc);
      $('as-esc-ind').classList.toggle('on', !!d.assists.esc);
    }
    $('as-light-ind').classList.toggle('on', !!d.lightsOn);
    $('hud-police').classList.toggle('hidden', !d.policeActive);
    if (d.telemetry) {
      const t = d.telemetry;
      const mm = Math.floor(t.timeS / 60), ss = Math.floor(t.timeS % 60);
      $('t-time').textContent = `${mm}:${String(ss).padStart(2, '0')}`;
      $('t-dist').textContent = `${(t.distM / 1000).toFixed(1)} km`;
      $('t-top').textContent = `${Math.round(t.topKph)} km/h`;
    }
    if (d.race) {
      const r = d.race;
      $('c-tireFL').textContent = Math.round(r.tireTempC[0]);
      $('c-tireFR').textContent = Math.round(r.tireTempC[1]);
      $('c-tireRL').textContent = Math.round(r.tireTempC[2]);
      $('c-tireRR').textContent = Math.round(r.tireTempC[3]);
      $('c-wear').textContent = `${Math.round(Math.max(...r.tireWear) * 100)}%`;
      $('c-brake').textContent = `${Math.round(r.brakeTempC[0])}/${Math.round(r.brakeTempC[2])} °C`;
      $('c-loadFL').textContent = Math.round(r.loads.fl / 9.81);
      $('c-loadFR').textContent = Math.round(r.loads.fr / 9.81);
      $('c-loadRL').textContent = Math.round(r.loads.rl / 9.81);
      $('c-loadRR').textContent = Math.round(r.loads.rr / 9.81);
      $('c-glat').textContent = (r.gLat || 0).toFixed(2);
      $('c-glong').textContent = (r.gLong || 0).toFixed(2);
      $('c-slip').textContent = (r.slip || 0).toFixed(2);
      $('c-surface').textContent = r.surface || '—';
    }
    if (d.perf) {
      $('p-fps').textContent = d.perf.fps != null ? d.perf.fps.toFixed(0) : '–';
      $('p-ms').textContent = d.perf.ms != null ? d.perf.ms.toFixed(1) : '–';
      $('p-draws').textContent = d.perf.draws ?? '–';
      $('p-tris').textContent = d.perf.tris != null ? Math.round(d.perf.tris).toLocaleString() : '–';
      $('p-mem').textContent = d.perf.memoryText || 'Memory: n/a (not exposed)';
      $('p-quality').textContent = `Quality: ${d.perf.quality}`;
      $('p-scale').textContent = `Render scale: ${d.perf.scale}`;
    }
    if (d.debug) {
      $('d-coords').textContent = d.debug.coords;
      $('d-seed').textContent = d.debug.seed;
      $('d-phys').textContent = d.debug.phys;
      $('d-ai').textContent = d.debug.ai;
      $('d-render').textContent = d.debug.render;
      $('d-surface').textContent = d.debug.surface;
      if (d.debug.log) $('d-log').textContent = d.debug.log;
    }
    if (this._centerMsgTimer > 0) {
      this._centerMsgTimer -= 1 / 60;
      if (this._centerMsgTimer <= 0) $('hud-center-msg').textContent = '';
    }
  }

  drawMinimap(world, player, trafficAgents, police, nowMs) {
    if (nowMs - this._lastMinimap < 120) return;
    this._lastMinimap = nowMs;
    const canvas = $('minimap');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const X = (x) => ((x + 1300) / 2600) * W;
    const Z = (z) => ((z + 1300) / 2600) * H;
    ctx.lineWidth = 1.4;
    for (const road of world.roads) {
      ctx.strokeStyle = ROAD_MINIMAP_COLORS[road.type] || '#888';
      ctx.beginPath();
      const ss = road.samples;
      for (let i = 0; i < ss.length; i += 2) {
        const px = X(ss[i].x), pz = Z(ss[i].z);
        if (i === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz);
      }
      if (road.closed) ctx.closePath();
      ctx.stroke();
    }
    ctx.fillStyle = '#e2e8f0';
    for (const a of trafficAgents || []) {
      ctx.beginPath(); ctx.arc(X(a.x), Z(a.z), 1.8, 0, 7); ctx.fill();
    }
    if (police) {
      ctx.fillStyle = Math.floor(nowMs / 250) % 2 ? '#ef4444' : '#3b82f6';
      ctx.beginPath(); ctx.arc(X(police.x), Z(police.z), 3, 0, 7); ctx.fill();
    }
    // player arrow
    ctx.save();
    ctx.translate(X(player.x), Z(player.z));
    ctx.rotate(Math.atan2(Math.sin(player.heading || 0), -Math.cos(player.heading || 0)));
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(4.2, 5); ctx.lineTo(-4.2, 5); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  setBenchProgress(p) {
    $('bench-bar-fill').style.width = `${clamp(p * 100, 0, 100)}%`;
  }
  setBenchResults(text, showApply) {
    $('bench-results').textContent = text;
    $('btn-bench-apply').classList.toggle('hidden', !showApply);
  }
}
