import { detectCapabilities } from './core/capability.js';
import { createFixedLoop } from './core/fixedLoop.js';
import { createStorage } from './core/storage.js';
import { createRoadGraph } from './world/roadGraph.js';
import { createTerrain } from './world/terrain.js';
import { createChunkManager } from './world/chunks.js';
import { VEHICLES, createVehicleState } from './vehicle/state.js';
import { stepVehicle } from './vehicle/physics.js';
import { createInputManager } from './input/manager.js';
import { createRenderer } from './render/renderer.js';
import { createWorldMaterials, buildChunkMesh, disposeChunkMesh } from './render/worldMesh.js';
import { createVehicleMesh } from './render/vehicleMesh.js';
import { createTrafficSystem } from './world/traffic.js';
import { createTrafficMeshes } from './render/trafficMesh.js';
import { createAudioEngine } from './audio/engine.js';
import { drawMinimap } from './ui/minimap.js';
import { createUI, HUD_PRESETS } from './ui/app.js';

const CAMERA_MODES = ['chase', 'hood', 'cockpit'];

const caps = detectCapabilities();
const storage = createStorage();
let save = storage.load();
const root = document.getElementById('app');

let menuOpen = true;
let roadGraph;
let terrain;
let chunkManager;
let vehicleState;
let vehicleMesh;
let traffic;
let trafficMeshes;
let rendererWrap;
let worldMaterials;
let input;
const audio = createAudioEngine();

const ui = createUI(root, save, caps, {
  onDrive(cfg) {
    save = { ...save, ...cfg };
    storage.save(save);
    audio.start();
    startWorld(save);
    menuOpen = false;
    ui.setMenuOpen(false);
  },
  onToggleMenu() {
    menuOpen = !menuOpen;
    ui.setMenuOpen(menuOpen);
  },
  onToggleAudio() {
    audio.start();
    audio.setMuted(!audio.isMuted());
    ui.setAudioLabel(audio.isMuted());
  },
  onCycleCamera() {
    const idx = (CAMERA_MODES.indexOf(save.cameraMode) + 1) % CAMERA_MODES.length;
    save.cameraMode = CAMERA_MODES[idx];
    storage.save(save);
  },
  onCycleHud() {
    const idx = (HUD_PRESETS.indexOf(save.hudPreset) + 1) % HUD_PRESETS.length;
    save.hudPreset = HUD_PRESETS[idx];
    storage.save(save);
  },
  onTouch(partial) {
    input?.setTouchState(partial);
  },
});

if (!caps.webgl2) {
  ui.showUnsupported();
} else {
  rendererWrap = createRenderer(ui.viewport, save.quality);
  worldMaterials = createWorldMaterials();
  input = createInputManager(save.input);

  input.onAction('Escape', () => {
    menuOpen = !menuOpen;
    ui.setMenuOpen(menuOpen);
  });
  input.onAction('KeyC', () => {
    const idx = (CAMERA_MODES.indexOf(save.cameraMode) + 1) % CAMERA_MODES.length;
    save.cameraMode = CAMERA_MODES[idx];
    storage.save(save);
  });
  input.onAction('KeyH', () => {
    const idx = (HUD_PRESETS.indexOf(save.hudPreset) + 1) % HUD_PRESETS.length;
    save.hudPreset = HUD_PRESETS[idx];
    storage.save(save);
  });
  input.onAction('KeyR', () => resetVehicleOnRoad());
  input.onAction('KeyM', () => {
    audio.start();
    audio.setMuted(!audio.isMuted());
    ui.setAudioLabel(audio.isMuted());
  });

  window.addEventListener('resize', () => rendererWrap.resize());

  startWorld(save);
  ui.setMenuOpen(true);

  const loop = createFixedLoop({
    hz: 120,
    step(dt) {
      if (!menuOpen && vehicleState && roadGraph) {
        stepVehicle(vehicleState, input.poll(), dt, roadGraph, save.assists);
        if (traffic) traffic.update(dt, vehicleState);
      }
    },
  });

  let lastTime = performance.now();
  let fpsFrames = 0;
  let fpsTimer = 0;
  let fps = 60;

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    fpsFrames++;
    fpsTimer += frameDt;
    if (fpsTimer >= 0.5) {
      fps = Math.round(fpsFrames / fpsTimer);
      fpsFrames = 0;
      fpsTimer = 0;
    }

    loop.advance(frameDt);

    if (vehicleState && chunkManager) {
      chunkManager.update(vehicleState.z, -1);
      vehicleMesh.sync(vehicleState);
      if (trafficMeshes) trafficMeshes.sync();
      rendererWrap.updateCamera(vehicleState, save.cameraMode, frameDt);
      audio.update(vehicleState, menuOpen);
      if (!menuOpen) {
        drawMinimap(ui.minimap, roadGraph, vehicleState, traffic ? traffic.cars : []);
        ui.updateHud(vehicleState, {
          units: save.units,
          hudPreset: save.hudPreset,
          fps,
          cameraMode: save.cameraMode,
          seed: save.seed,
        });
      }
    }

    rendererWrap.render();
  }

  requestAnimationFrame(frame);
}

function resetVehicleOnRoad() {
  if (!roadGraph || !vehicleState) return;
  const r = roadGraph.sample(vehicleState.z);
  vehicleState.x = r.x + 1.9;
  vehicleState.y = r.y;
  vehicleState.speed = 0;
  vehicleState.yaw = 0;
  vehicleState.gear = 1;
}

function startWorld(cfg) {
  if (chunkManager) chunkManager.clear();
  if (vehicleMesh) rendererWrap.scene.remove(vehicleMesh.root);
  if (trafficMeshes) trafficMeshes.dispose();

  rendererWrap.setQuality(cfg.quality);
  rendererWrap.setTimeOfDay(cfg.timeOfDay || 'day');
  roadGraph = createRoadGraph(cfg.seed);
  terrain = createTerrain(roadGraph);

  chunkManager = createChunkManager({
    ahead: 4,
    behind: 2,
    onLoad(idx, zStart, zEnd) {
      const grp = buildChunkMesh(idx, zStart, zEnd, roadGraph, terrain, worldMaterials);
      rendererWrap.scene.add(grp);
      return grp;
    },
    onUnload(_idx, grp) {
      rendererWrap.scene.remove(grp);
      disposeChunkMesh(grp);
    },
  });

  const spec = VEHICLES[cfg.vehicleId] || VEHICLES['sedan-gt'];
  const startRoad = roadGraph.sample(0);
  vehicleState = createVehicleState(spec, {
    x: startRoad.x + 1.9,
    y: startRoad.y,
    z: 0,
    yaw: 0,
  });

  vehicleMesh = createVehicleMesh(spec);
  vehicleMesh.sync(vehicleState);
  rendererWrap.scene.add(vehicleMesh.root);

  traffic = createTrafficSystem(roadGraph, 16);
  trafficMeshes = createTrafficMeshes(traffic.cars, rendererWrap.scene);
  trafficMeshes.sync();

  chunkManager.update(0, -1);
}
