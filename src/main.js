import { loadSettings, saveSettings, SIM_PROFILES, WEATHER_MODES } from './core/config.js';
import { FixedTimestepLoop } from './core/fixed-loop.js';
import { WorldGenerator } from './world/world-gen.js';
import { TrafficManager } from './world/traffic.js';
import { getVehicleById } from './physics/vehicles.js';
import { VehicleDynamics } from './physics/dynamics.js';
import { InputManager } from './input/input-manager.js';
import { EngineAudio } from './audio/engine-audio.js';
import { WebGLRenderer } from './render/webgl.js';
import { UIController } from './ui/hud.js';

const FIXED_DT = 1 / 120;
const CAMERA_MODES = ['chase', 'far', 'hood'];

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');
const settings = loadSettings();

let world = new WorldGenerator(settings.seed);
let player = new VehicleDynamics(getVehicleById(settings.vehicleId));
let traffic = new TrafficManager(world, settings.seed, 16);
const input = new InputManager();
const audio = new EngineAudio();
const renderer = new WebGLRenderer(canvas);

function resetPlayerOnRoad() {
  const z = 0;
  const x = world.getRoadCenterX(z) + 2.2;
  const y = world.getRoadElevation(z);
  const yaw = Math.atan2(world.getRoadTangentX(z), 1);
  player.reset(x, y, z, yaw);
}

resetPlayerOnRoad();

let screen = 'menu';
const fixedLoop = new FixedTimestepLoop(FIXED_DT, { maxFrameDt: 0.25, maxSteps: 32 });
let lastTime = performance.now();
let fpsSmooth = 60;
let frameMsSmooth = 16.6;
let hudTimer = 0;
let odometerMeters = 0;
let topSpeedMph = 0;

const state = {
  player,
  fps: 60,
  frameMs: 16.6,
  drawCalls: 0,
  triangles: 0,
  biome: world.getBiomeAt(player.z),
  webgpuDetected: renderer.webgpuDetected,
  inputDevice: 'Keyboard',
  odometerMiles: 0,
  topSpeedMph: 0,
  speedLimitMph: world.roadType.speedLimitMph,
  pursuitActive: false,
  nearestPoliceDist: Infinity,
};

const ui = new UIController(uiRoot, {
  onAction(action) {
    audio.unlock();
    if (action === 'play' || action === 'resume') {
      screen = 'playing';
      ui.renderScreen(screen, settings, state);
    } else if (action === 'garage') {
      screen = 'garage';
      ui.renderScreen(screen, settings, state);
    } else if (action === 'settings') {
      screen = 'settings';
      ui.renderScreen(screen, settings, state);
    } else if (action === 'pause') {
      screen = 'pause';
      ui.renderScreen(screen, settings, state);
    } else if (action === 'menu') {
      screen = 'menu';
      ui.renderScreen(screen, settings, state);
    } else if (action === 'camera') {
      const idx = (CAMERA_MODES.indexOf(settings.cameraMode) + 1) % CAMERA_MODES.length;
      settings.cameraMode = CAMERA_MODES[idx];
      saveSettings(settings);
    } else if (action === 'reset') {
      resetPlayerOnRoad();
    }
  },
  onSeedChange(newSeed) {
    settings.seed = newSeed;
    saveSettings(settings);
    world = new WorldGenerator(settings.seed);
    traffic = new TrafficManager(world, settings.seed, 16);
    resetPlayerOnRoad();
  },
  onSelectVehicle(id) {
    settings.vehicleId = id;
    saveSettings(settings);
    player.setSpec(getVehicleById(id));
    ui.renderScreen(screen, settings, state);
  },
  onSettingChange(key, value) {
    settings[key] = value;
    saveSettings(settings);
    if (screen === 'playing') ui.updateHUD(state, settings);
  },
  onSimProfile(profileKey) {
    const profile = SIM_PROFILES[profileKey];
    if (!profile) return;
    settings.simProfile = profileKey;
    settings.abs = profile.abs;
    settings.tc = profile.tc;
    settings.esc = profile.esc;
    settings.autoShift = profile.autoShift;
    saveSettings(settings);
    ui.renderScreen(screen, settings, state);
  },
  onTouch(key, active) {
    if (key === 'left') input.touch.steer = active ? -1 : (input.touch.steer < 0 ? 0 : input.touch.steer);
    if (key === 'right') input.touch.steer = active ? 1 : (input.touch.steer > 0 ? 0 : input.touch.steer);
    if (key === 'gas') input.touch.throttle = active ? 1 : 0;
    if (key === 'brake') input.touch.brake = active ? 1 : 0;
    if (key === 'hb') input.touch.handbrake = active;
  },
});

input.onShiftUp = () => { if (screen === 'playing') player.shiftUp(); };
input.onShiftDown = () => { if (screen === 'playing') player.shiftDown(); };
input.onCamera = () => {
  if (screen !== 'playing') return;
  const idx = (CAMERA_MODES.indexOf(settings.cameraMode) + 1) % CAMERA_MODES.length;
  settings.cameraMode = CAMERA_MODES[idx];
  saveSettings(settings);
};
input.onPause = () => {
  if (screen === 'playing') {
    screen = 'pause';
    ui.renderScreen(screen, settings, state);
  } else if (screen === 'pause' || screen === 'settings') {
    screen = 'playing';
    ui.renderScreen(screen, settings, state);
  }
};
input.onReset = () => { if (screen === 'playing') resetPlayerOnRoad(); };

if (!renderer.supported) {
  uiRoot.innerHTML = `<div class="overlay"><div class="menu-card"><div class="brand-title">WebGL2 Required</div><p class="brand-sub">Drive America requires WebGL2 for its zero-WASM 3D renderer.</p></div></div>`;
} else {
  ui.renderScreen(screen, settings, state);

  function frame(now) {
    const elapsedDt = Math.max(0.0001, (now - lastTime) / 1000);
    const rawDt = Math.min(0.25, elapsedDt);
    lastTime = now;

    const frameMs = elapsedDt * 1000;
    frameMsSmooth = frameMsSmooth * 0.9 + frameMs * 0.1;
    fpsSmooth = fpsSmooth * 0.9 + (1 / elapsedDt) * 0.1;

    const weatherCfg = WEATHER_MODES[settings.weather] || WEATHER_MODES.clear;
    const simProfile = SIM_PROFILES[settings.simProfile] || SIM_PROFILES.assisted;
    const controls = screen === 'playing' ? input.poll(settings.deadzone) : { throttle: 0, brake: 0, steer: 0, handbrake: false };

    if (screen === 'playing') {
      fixedLoop.advance(rawDt, (dt) => {
        const prevX = player.x;
        const prevZ = player.z;
        player.step(dt, controls, world, settings, weatherCfg.grip, simProfile.gripMult);
        odometerMeters += Math.hypot(player.x - prevX, player.z - prevZ);
        const speedMph = Math.abs(player.vz) * 2.23694;
        if (speedMph > topSpeedMph) topSpeedMph = speedMph;
        traffic.update(dt, player.z, speedMph, player.x);
        traffic.resolvePlayerCollisions(player);
      });
      audio.update(player.rpm, controls.throttle, settings.audioEnabled);
    } else {
      fixedLoop.reset();
      // Gentle idle traffic cruise on background menu canvas
      traffic.update(rawDt * 0.6, player.z, 0, player.x);
      audio.update(player.rpm, 0, false);
    }

    renderer.render(world, player, traffic, weatherCfg, settings.cameraMode, now * 0.001, settings.quality);

    state.fps = Math.round(fpsSmooth);
    state.frameMs = frameMsSmooth;
    state.drawCalls = renderer.lastDrawCalls;
    state.triangles = renderer.lastTriangles;
    state.biome = world.getBiomeAt(player.z);
    state.inputDevice = input.activeDevice;
    state.odometerMiles = odometerMeters / 1609.344;
    state.topSpeedMph = Math.round(topSpeedMph);
    state.speedLimitMph = world.roadType.speedLimitMph;
    state.pursuitActive = traffic.pursuitActive;
    state.nearestPoliceDist = traffic.nearestPoliceDist;

    hudTimer += rawDt;
    if (screen === 'playing' && hudTimer >= 0.06) {
      hudTimer = 0;
      ui.updateHUD(state, settings);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
