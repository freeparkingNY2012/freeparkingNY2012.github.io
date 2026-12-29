import * as THREE from 'three';
import { mulberry32, terrainHeight, districtAt, ROAD_SPACING, CHUNK_SIZE, chunkOrigin, hash2 } from './rng.js';
import { VEHICLES, getVehicle } from './vehicles.js';
import { createVehicleState, stepVehicle, SURFACES, speedKmh, speedMph, applyImpactDamage, conditionSummary } from './physics.js';
import { generateCloudPlacements, cloudCoverageForWeather, cloudWorldPosition, CLOUD_WIND } from './clouds.js';
import { loadSave, persistSave, migrateSave, profileAssists, DEFAULT_SETTINGS, bankProgress, SETTING_PRESETS, applyPreset, isVehicleUnlocked, unlockRequirementText } from './save.js';
import { InputState, bindTouchButtons, sanitizeCalibration, sanitizeKeyBindings, REMAPPABLE_KEY_CODES, KEY_BINDING_ACTIONS, DEFAULT_KEY_BINDINGS } from './input.js';
import { GameAudio } from './audio.js';
import { recordBenchmarkProfile, recommendQuality, formatBenchmarkProfiles } from './perf.js';
import { nodeAtWorld, nodeToWorld, planGridRoute, buildLaneRoute, chooseRouteGoal, headingBetween, districtTrafficWeightAt, advanceRouteFollower, signalHeadPlacements, signalLampPlacements, signalLampStates, signalStateAt, shouldChangeLane, LANE_CHANGE_GAP_M } from './traffic.js';
import { roadStripIndices } from './roadGeometry.js';
import { gridRoadField, gridRoadHalfWidth, isHighwayLine, clearOfRoad, isScatterPositionClear, ROAD_FIELD_DEFAULTS, ROADSIDE_CLEARANCE } from './roadField.js';
import { suspensionVisual } from './suspension.js';
import { buildCockpitMesh, syncCockpitMesh } from './cockpitMesh.js';

const BUILD = '0.1.25';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- settings ----------
let settings = loadSave();
const save = () => persistSave(settings);
const input = new InputState(); input.attach(window); input.setCalibration(settings.inputCalibration); input.setWheelProfile(settings.wheelProfile); input.setKeyBindings(settings.keyBindings); input.setDeviceProfiles(settings.deviceProfiles);
bindTouchButtons(document, input);
const audio = new GameAudio();

// ---------- renderer ----------
const container = $('game');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('nogl').style.display = 'grid'; throw e;
}
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5d9);
scene.fog = new THREE.Fog(0xa8c4dd, 120, 900);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 6000);
camera.position.set(30, 18, 40);

const hemi = new THREE.HemisphereLight(0xbdd7ee, 0x5a6b4a, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe3b3, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -160; sun.shadow.camera.right = 160;
sun.shadow.camera.top = 160; sun.shadow.camera.bottom = -160;
sun.shadow.camera.far = 900; sun.shadow.bias = -0.0004;
scene.add(sun); scene.add(sun.target);

// ---------- procedural textures (canvas, no assets) ----------
const textureRng = mulberry32((settings.seed ^ 0x7a11c0de) >>> 0);
function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(ctx, s, n, colors, aMax = 0.25) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[(textureRng() * colors.length) | 0];
    ctx.globalAlpha = textureRng() * aMax;
    ctx.fillRect(textureRng() * s, textureRng() * s, 1 + textureRng() * 3, 1 + textureRng() * 3);
  }
  ctx.globalAlpha = 1;
}
const roadTex = canvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#33373c'; ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 2600, ['#454b51', '#2b2f34', '#565d63'], 0.35);
  ctx.fillStyle = '#e8c832'; ctx.fillRect(4, 0, 5, s); ctx.fillRect(s - 9, 0, 5, s); // edge lines
  ctx.fillStyle = '#e9edf1';
  for (let y = 0; y < s; y += 64) ctx.fillRect(s / 2 - 3, y + 8, 6, 38); // centre dashes
}, 1, 1);
const groundTex = canvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#5d7a3c'; ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 3200, ['#6b8a45', '#4d6630', '#7d9a55', '#8a7a4a'], 0.4);
}, 24, 24);
const desertTex = canvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#c2a06b'; ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 2600, ['#d0af7a', '#ad8d58', '#bd9860'], 0.4);
}, 24, 24);
const buildingTex = canvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#8d9299'; ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 900, ['#7c828a', '#9aa0a6'], 0.3);
  for (let y = 10; y < s - 14; y += 26) for (let x = 8; x < s - 12; x += 24) {
    ctx.fillStyle = textureRng() < 0.22 ? '#bfe0f2' : '#39424d';
    ctx.fillRect(x, y, 14, 16);
  }
}, 1, 1);
const houseTex = canvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#b09a7e'; ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 700, ['#a28a6f', '#bfae94'], 0.25);
  ctx.fillStyle = '#3d4a58'; ctx.fillRect(28, 52, 44, 52); ctx.fillRect(150, 52, 44, 52);
  ctx.fillStyle = '#6b4a35'; ctx.fillRect(96, 84, 40, 76);
}, 1, 1);

const MAT = {
  road: new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94, metalness: 0.0 }),
  ground: new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }),
  desert: new THREE.MeshStandardMaterial({ map: desertTex, roughness: 1 }),
  building: new THREE.MeshStandardMaterial({ map: buildingTex, roughness: 0.85 }),
  house: new THREE.MeshStandardMaterial({ map: houseTex, roughness: 0.9 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x5a4a3f, roughness: 0.95 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x6b4e33, roughness: 1 }),
  foliage: new THREE.MeshStandardMaterial({ color: 0x3d6030, roughness: 1 }),
  pine: new THREE.MeshStandardMaterial({ color: 0x2e4d2a, roughness: 1 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x7a7d80, roughness: 1, flatShading: true }),
  pole: new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.7, metalness: 0.4 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0xffc46b, emissiveIntensity: 0.0 }),
  signalHead: new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.6, metalness: 0.35 }),
  signalLamp: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  barrier: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.6, metalness: 0.3 }),
  tyre: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.95 }),
  hub: new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.35, metalness: 0.8 }),
};
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  trunk: new THREE.CylinderGeometry(0.16, 0.24, 2.2, 5),
  foliage: new THREE.ConeGeometry(1.9, 4.6, 7),
  pole: new THREE.CylinderGeometry(0.09, 0.12, 6.5, 6),
  rock: new THREE.DodecahedronGeometry(1.2, 0),
};

// ---------- terrain / roads ----------
function groundHeight(x, z) {
  const base = terrainHeight(x, z, settings.seed);
  // Flatten toward nearest grid-road centreline height.
  const rx = Math.round(x / ROAD_SPACING) * ROAD_SPACING;
  const rz = Math.round(z / ROAD_SPACING) * ROAD_SPACING;
  const dx = Math.abs(x - rx), dz = Math.abs(z - rz);
  const dLine = Math.min(dx, dz);
  if (dLine < 16) {
    const onX = dz < dx; // closer to a horizontal road (varies with z)
    const rh = onX ? terrainHeight(x, rz, settings.seed) : terrainHeight(rx, z, settings.seed);
    const t = clamp(dLine / 16, 0, 1);
    return lerp(rh, base, t * t);
  }
  return base;
}
const ROAD_FIELD_OPTIONS = { ...ROAD_FIELD_DEFAULTS, spacing: ROAD_SPACING };
function roadFieldAt(x, z) { return gridRoadField(x, z, ROAD_FIELD_OPTIONS); }
function surfaceAt(x, z) {
  const wet = settings.weather === 'rain' || settings.weather === 'storm';
  const field = roadFieldAt(x, z);
  // The rendered strips use gridRoadHalfWidth: local roads are 11.2 m wide
  // and highways 21 m wide. Do not substitute the old 9 m centreline test;
  // it put the outer pavement on the wrong surface and missed highway edges.
  if (field.onRoad) return wet ? SURFACES.wet : SURFACES.asphalt;
  if (field.shoulder) return SURFACES.gravel;
  const d = districtAt(x, z, settings.seed);
  if (d === 'desert') return SURFACES.desert;
  return SURFACES.grass;
}
// Scatter placement historically used centreline distance. Keep that meaning
// here; roadside furniture uses edgeDistance/ clearOfRoad below instead.
function distToRoad(x, z) { return roadFieldAt(x, z).distance; }

// ---------- chunk streaming ----------
const chunks = new Map(); // key -> {group, colliders, disposables, signals?}
const SIGNAL_BRIGHT = { red: new THREE.Color(0xff2a18), amber: new THREE.Color(0xffb020), green: new THREE.Color(0x2fe35f) };
const SIGNAL_DIM = { red: new THREE.Color(0x2a0a08), amber: new THREE.Color(0x2a1c05), green: new THREE.Color(0x0a2412) };
const qualityFactor = { veg: 1, bld: 1 };

function makeInstanced(geo, mat, mats4, colors) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, mats4.length));
  mats4.forEach((mm, i) => m.setMatrixAt(i, mm));
  if (colors) colors.forEach((c, i) => m.setColorAt(i, c));
  m.count = mats4.length;
  m.castShadow = true; m.receiveShadow = true;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
function mat4(x, y, z, ry, sx, sy, sz, rx = 0, rz = 0) {
  E.set(rx, ry, rz); Q.setFromEuler(E); V.set(x, y, z); S.set(sx, sy, sz);
  return new THREE.Matrix4().compose(V.clone(), Q.clone(), S.clone());
}

function buildRoadStrip(group, vertical, line, from, to) {
  const step = 15, hw = gridRoadHalfWidth(line, ROAD_FIELD_OPTIONS);
  const verts = [], uvs = [];
  let vi = 0;
  for (let d = from; d <= to + step; d += step) {
    const c = Math.min(d, to);
    const cx = vertical ? line : c, cz = vertical ? c : line;
    const y = groundHeight(cx, cz) + 0.07;
    if (vertical) { verts.push(cx - hw, groundHeight(cx - hw, cz) + 0.07, cz, cx + hw, groundHeight(cx + hw, cz) + 0.07, cz); }
    else { verts.push(cx, groundHeight(cx, cz - hw) + 0.07, cz - hw, cx, groundHeight(cx, cz + hw) + 0.07, cz + hw); }
    uvs.push(0, c / 14, 1, c / 14);
    vi++;
    if (c >= to) break;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(roadStripIndices(vertical, vi)); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, MAT.road);
  mesh.receiveShadow = true;
  group.add(mesh);
  return g;
}

function buildChunk(cx, cz) {
  const { x: ox, z: oz } = chunkOrigin(cx, cz);
  const group = new THREE.Group();
  const disposables = [];
  const colliders = [];
  const centreX = ox + CHUNK_SIZE / 2, centreZ = oz + CHUNK_SIZE / 2;
  const district = districtAt(centreX, centreZ, settings.seed);
  const rng = mulberry32((settings.seed ^ (cx * 374761393) ^ (cz * 668265263)) >>> 0);

  // Ground
  const seg = 36;
  const gg = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, seg, seg);
  gg.rotateX(-Math.PI / 2);
  const pos = gg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const wx = ox + pos.getX(i) + CHUNK_SIZE / 2, wz = oz + pos.getZ(i) + CHUNK_SIZE / 2;
    pos.setY(i, groundHeight(wx, wz));
  }
  gg.computeVertexNormals();
  const groundMat = district === 'desert' ? MAT.desert : MAT.ground;
  const ground = new THREE.Mesh(gg, groundMat);
  ground.position.set(ox + CHUNK_SIZE / 2, 0, oz + CHUNK_SIZE / 2);
  ground.receiveShadow = true;
  group.add(ground); disposables.push(gg);

  // Roads on chunk grid lines. Only origin edges are built per chunk (the
  // +360 edge belongs to the neighbour) to avoid duplicated z-fighting strips.
  for (const lx of [ox, ox + ROAD_SPACING]) disposables.push(buildRoadStrip(group, true, lx, oz, oz + CHUNK_SIZE));
  for (const lz of [oz, oz + ROAD_SPACING]) disposables.push(buildRoadStrip(group, false, lz, ox, ox + CHUNK_SIZE));

  const buildings = [], houses = [], roofs = [], trees = [], pines = [], poles = [], lamps = [], rocks = [], barriers = [];
  const bColors = [];
  const pushBuilding = (x, z, w, h, d, matArr, colorArr, mat) => {
    const y = groundHeight(x, z);
    matArr.push(mat4(x, y + h / 2 - 0.3, z, (rng() - 0.5) * 0.03, w, h, d));
    if (colorArr) colorArr.push(new THREE.Color(colorArr.length && rng() < 0.3 ? 0x9aa3ad : 0xffffff).multiplyScalar(0.85 + rng() * 0.3));
    colliders.push({ x, z, r: Math.max(w, d) * 0.58 });
  };
  const scatterPos = (minRoadDist, footprintRadius = 0) => {
    const clear = (x, z) => isScatterPositionClear(x, z, minRoadDist, footprintRadius, ROAD_FIELD_OPTIONS);
    for (let t = 0; t < 24; t++) {
      const x = ox + rng() * CHUNK_SIZE, z = oz + rng() * CHUNK_SIZE;
      if (clear(x, z)) return [x, z];
    }
    // Deterministic cell centres are 90 m from both grid centrelines. Try all
    // four rather than returning the old fixed point, which could be on a road.
    for (const [fx, fz] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const x = ox + CHUNK_SIZE * fx, z = oz + CHUNK_SIZE * fz;
      if (clear(x, z)) return [x, z];
    }
    return null;
  };

  // Upper bounds from the procedural geometry, including roof overhangs and
  // scale. scatterPos adds SCATTER_FOOTPRINT_MARGIN to these radii.
  const scatterRadii = {
    cityBuilding: Math.hypot(24, 24) / 2,
    suburbanRoof: Math.hypot(10.2, 9.2) / 2,
    smalltownBuilding: Math.hypot(12, 9) / 2,
    ruralHouse: Math.hypot(11, 10) / 2,
    silo: Math.hypot(2.6, 2.6) / 2,
    desertHouse: Math.hypot(8, 5) / 2,
    tree: 1.9,
    forestTree: 1.9 * 1.6,
    desertRock: 1.2 * 1.8,
    mountainRock: 1.2 * 3.4,
  };

  if (district === 'city') {
    const n = Math.round(16 * qualityFactor.bld);
    for (let i = 0; i < n; i++) {
      const pos = scatterPos(13, scatterRadii.cityBuilding);
      if (!pos) continue;
      const [x, z] = pos;
      const h = 14 + rng() * 52 * (1 - Math.min(1, Math.hypot(x, z) / 2600));
      pushBuilding(x, z, 10 + rng() * 14, h, 10 + rng() * 14, buildings, bColors);
    }
  } else if (district === 'suburban' || district === 'smalltown') {
    const n = Math.round((district === 'suburban' ? 13 : 8) * qualityFactor.bld);
    for (let i = 0; i < n; i++) {
      const pos = scatterPos(10, scatterRadii.suburbanRoof);
      if (!pos) continue;
      const [x, z] = pos;
      const w = 6 + rng() * 3, d = 5 + rng() * 3, h = 3 + rng() * 1.6;
      pushBuilding(x, z, w, h, d, houses, null);
      roofs.push(mat4(x, groundHeight(x, z) + h + 0.9, z, rng() * Math.PI, w + 1.2, 1.5, d + 1.2, 0, 0.6));
      if (rng() < 0.6) {
        const treePos = scatterPos(8, scatterRadii.tree);
        if (treePos) { const [tx, tz] = treePos; trees.push(mat4(tx, groundHeight(tx, tz), tz, rng() * 6.3, 1, 0.8 + rng() * 0.6, 1)); colliders.push({ x: tx, z: tz, r: 0.7 }); }
      }
    }
    if (district === 'smalltown') {
      const pos = scatterPos(14, scatterRadii.smalltownBuilding);
      if (pos) { const [x, z] = pos; pushBuilding(x, z, 12, 7, 9, buildings, bColors); }
    }
  } else if (district === 'rural') {
    for (let i = 0; i < 3; i++) {
      const pos = scatterPos(14, scatterRadii.ruralHouse);
      if (!pos) continue;
      const [x, z] = pos;
      pushBuilding(x, z, 7 + rng() * 4, 4 + rng() * 2, 6 + rng() * 4, houses, null);
      if (rng() < 0.5) {
        const siloPos = scatterPos(15, scatterRadii.silo);
        if (siloPos) { const [sx, sz] = siloPos; pushesilo(sx, sz); }
      }
    }
    const n = Math.round(10 * qualityFactor.veg);
    for (let i = 0; i < n; i++) {
      const pos = scatterPos(7, scatterRadii.tree);
      if (pos) { const [x, z] = pos; trees.push(mat4(x, groundHeight(x, z), z, rng() * 6.3, 1, 0.9 + rng() * 0.7, 1)); colliders.push({ x, z, r: 0.7 }); }
    }
    function pushesilo(x, z) { houses.push(mat4(x, groundHeight(x, z) + 3.4, z, 0, 2.6, 7.5, 2.6)); colliders.push({ x, z, r: 1.8 }); }
  } else if (district === 'desert') {
    for (let i = 0; i < 2; i++) {
      const pos = scatterPos(14, scatterRadii.desertHouse);
      if (pos) { const [x, z] = pos; pushBuilding(x, z, 5 + rng() * 3, 3 + rng() * 2, 5, houses, null); }
    }
    for (let i = 0; i < Math.round(6 * qualityFactor.veg); i++) {
      const pos = scatterPos(8, scatterRadii.desertRock);
      if (pos) { const [x, z] = pos; rocks.push(mat4(x, groundHeight(x, z) + 0.3, z, rng() * 6.3, 0.8 + rng(), 0.7 + rng() * 0.8, 0.8 + rng())); colliders.push({ x, z, r: 1.2 }); }
    }
  } else if (district === 'forest') {
    const n = Math.round(46 * qualityFactor.veg);
    for (let i = 0; i < n; i++) {
      const pos = scatterPos(7, scatterRadii.forestTree);
      if (!pos) continue;
      const [x, z] = pos;
      (rng() < 0.55 ? pines : trees).push(mat4(x, groundHeight(x, z), z, rng() * 6.3, 0.9 + rng() * 0.7, 0.9 + rng() * 0.9, 0.9 + rng() * 0.7));
      colliders.push({ x, z, r: 0.8 });
    }
  } else { // mountain
    for (let i = 0; i < Math.round(16 * qualityFactor.veg); i++) {
      const pos = scatterPos(7, scatterRadii.mountainRock);
      if (pos) { const [x, z] = pos; rocks.push(mat4(x, groundHeight(x, z) + 0.4, z, rng() * 6.3, 1 + rng() * 2.4, 0.8 + rng() * 1.6, 1 + rng() * 2)); colliders.push({ x, z, r: 1.8 }); }
    }
    for (let i = 0; i < Math.round(12 * qualityFactor.veg); i++) {
      const pos = scatterPos(8, scatterRadii.tree);
      if (pos) { const [x, z] = pos; pines.push(mat4(x, groundHeight(x, z), z, rng() * 6.3, 1, 1 + rng() * 0.6, 1)); colliders.push({ x, z, r: 0.8 }); }
    }
  }

  // Roadside poles + lamps + highway barriers. A prop's own road segment is
  // not enough at a junction: clear against the union distance field instead.
  const roadside = [];
  const insideChunk = (p) => p.x >= ox && p.x <= ox + CHUNK_SIZE && p.z >= oz && p.z <= oz + CHUNK_SIZE;
  const clearRoadside = (x, z, kind) => {
    const p = clearOfRoad({ x, z }, ROADSIDE_CLEARANCE[kind], ROAD_FIELD_OPTIONS);
    return p && insideChunk(p) ? p : null;
  };
  const addLight = (x, z) => {
    const p = clearRoadside(x, z, 'light');
    if (!p) return;
    const gy = groundHeight(p.x, p.z);
    poles.push(mat4(p.x, gy + 3.2, p.z, 0, 1, 1, 1));
    lamps.push(mat4(p.x, gy + 6.2, p.z, 0, 0.55, 0.4, 0.9));
    roadside.push({ kind: 'light', x: p.x, z: p.z, clearance: ROADSIDE_CLEARANCE.light });
  };
  const lightOffset = (line) => gridRoadHalfWidth(line, ROAD_FIELD_OPTIONS) + ROAD_FIELD_OPTIONS.shoulderWidth + 6;
  for (let d = 30; d < CHUNK_SIZE; d += 45) {
    for (const lx of [ox, ox + ROAD_SPACING]) {
      const side = lx === ox || ((d - 30) / 45) % 2 === 0 ? 1 : -1;
      addLight(lx + side * lightOffset(lx), oz + d);
      if (isHighwayLine(lx)) {
        const hw = gridRoadHalfWidth(lx, ROAD_FIELD_OPTIONS) + ROADSIDE_CLEARANCE.barrier;
        for (const barrierSide of [-1, 1]) {
          const p = clearRoadside(lx + barrierSide * hw, oz + d, 'barrier');
          // Check the rail endpoints as well as its centre; a centre-only test
          // can still leave a six-metre barrier across a cross street.
          if (!p || ![p.z - 3, p.z, p.z + 3].every((z) => roadFieldAt(p.x, z).edgeDistance >= ROADSIDE_CLEARANCE.barrier)) continue;
          barriers.push(mat4(p.x, groundHeight(p.x, p.z) + 0.55, p.z, 0, 0.5, 1.0, 6));
          roadside.push({ kind: 'barrier', x: p.x, z: p.z, clearance: ROADSIDE_CLEARANCE.barrier, halfLength: 3 });
        }
      }
    }
    for (const lz of [oz, oz + ROAD_SPACING]) {
      const side = lz === oz || ((d - 30) / 45) % 2 === 0 ? 1 : -1;
      addLight(ox + d, lz + side * lightOffset(lz));
    }
  }

  // Traffic-signal heads in urban districts (task 6.1.2.2.3). Intersection
  // ownership: the 2x2 nodes with world coords in [ox,ox+CHUNK) x [oz,oz+CHUNK)
  // belong to this chunk, so seams never duplicate heads.
  const signalHeadMats = [];
  const signalLampMats = { red: [], amber: [], green: [] };
  const signalLampMeta = { red: [], amber: [], green: [] };
  if (district === 'city' || district === 'suburban' || district === 'smalltown') {
    const i0 = Math.round(ox / ROAD_SPACING), j0 = Math.round(oz / ROAD_SPACING);
    for (let ii = i0; ii < i0 + 2; ii++) for (let jj = j0; jj < j0 + 2; jj++) {
      const node = { i: ii, j: jj };
      for (const head of signalHeadPlacements(node)) {
        const gy = groundHeight(head.x, head.z);
        const yaw = Math.atan2(head.faceX, head.faceZ);
        poles.push(mat4(head.x, gy + 3.2, head.z, 0, 1, 1, 1));
        signalHeadMats.push(mat4(head.x, gy + 4.7, head.z, yaw, 0.55, 1.5, 0.3));
        roadside.push({ kind: 'signal', x: head.x, z: head.z, clearance: ROADSIDE_CLEARANCE.signal });
      }
      for (const lamp of signalLampPlacements(node)) {
        const gy = groundHeight(lamp.x, lamp.z);
        const yaw = Math.atan2(lamp.faceX, lamp.faceZ);
        signalLampMats[lamp.color].push(mat4(lamp.x, gy + lamp.height, lamp.z, yaw, 0.34, 0.34, 0.1));
        signalLampMeta[lamp.color].push({ axis: lamp.axis, node: lamp.node });
      }
    }
  }

  const addInst = (geo, mat, arr, colors) => { if (arr.length) { const m = makeInstanced(geo, mat, arr, colors); group.add(m); } };
  addInst(GEO.box, MAT.building, buildings, bColors.length ? bColors : null);
  addInst(GEO.box, MAT.house, houses);
  addInst(GEO.box, MAT.roof, roofs);
  addInst(GEO.trunk, MAT.trunk, trees); addInst(GEO.foliage, MAT.foliage, trees);
  addInst(GEO.trunk, MAT.trunk, pines); addInst(GEO.foliage, MAT.pine, pines);
  addInst(GEO.pole, MAT.pole, poles);
  addInst(GEO.box, MAT.lamp, lamps);
  addInst(GEO.rock, MAT.rock, rocks);
  addInst(GEO.box, MAT.barrier, barriers);
  let signals = null;
  if (signalHeadMats.length) {
    addInst(GEO.box, MAT.signalHead, signalHeadMats);
    signals = { byColor: {}, lamps: [] };
    for (const color of ['red', 'amber', 'green']) {
      const mats = signalLampMats[color];
      if (!mats.length) continue;
      const colors = signalLampMeta[color].map((m) => {
        const active = signalLampStates(signalStateAt(m.node, m.axis, simTimeSec, settings.seed))[color];
        return active ? SIGNAL_BRIGHT[color] : SIGNAL_DIM[color];
      });
      const mesh = makeInstanced(GEO.box, MAT.signalLamp, mats, colors);
      group.add(mesh);
      signals.byColor[color] = mesh;
      signalLampMeta[color].forEach((m, index) => signals.lamps.push({ color, axis: m.axis, node: m.node, index }));
    }
  }

  scene.add(group);
  return { group, colliders, disposables, signals, roadside };
}

function disposeChunk(key) {
  const c = chunks.get(key); if (!c) return;
  c.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  c.disposables.forEach(g => g.dispose && g.dispose());
  scene.remove(c.group);
  chunks.delete(key);
}
function ensureChunks(px, pz) {
  const pcx = Math.floor(px / CHUNK_SIZE), pcz = Math.floor(pz / CHUNK_SIZE);
  for (const [key] of [...chunks]) {
    const [cx, cz] = key.split(',').map(Number);
    if (Math.abs(cx - pcx) > 1 || Math.abs(cz - pcz) > 1) disposeChunk(key);
  }
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const key = `${pcx + dx},${pcz + dz}`;
    if (!chunks.has(key)) chunks.set(key, buildChunk(pcx + dx, pcz + dz));
  }
}
function nearbyColliders(px, pz) {
  const out = [];
  const pcx = Math.floor(px / CHUNK_SIZE), pcz = Math.floor(pz / CHUNK_SIZE);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const c = chunks.get(`${pcx + dx},${pcz + dz}`);
    if (c) out.push(...c.colliders);
  }
  return out;
}

const SIGNAL_TMP_COLOR = new THREE.Color();
function updateSignalHeads() {
  for (const c of chunks.values()) {
    if (!c.signals) continue;
    const dirty = new Set();
    for (const lamp of c.signals.lamps) {
      const mesh = c.signals.byColor[lamp.color];
      if (!mesh) continue;
      const active = signalLampStates(signalStateAt(lamp.node, lamp.axis, simTimeSec, settings.seed))[lamp.color];
      SIGNAL_TMP_COLOR.copy(active ? SIGNAL_BRIGHT[lamp.color] : SIGNAL_DIM[lamp.color]);
      mesh.setColorAt(lamp.index, SIGNAL_TMP_COLOR);
      dirty.add(mesh);
    }
    for (const mesh of dirty) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

// Distant ground disc following the player (hides chunk edge).
const farGround = new THREE.Mesh(new THREE.CircleGeometry(2600, 40), new THREE.MeshStandardMaterial({ color: 0x5d7a3c, roughness: 1 }));
farGround.rotation.x = -Math.PI / 2; farGround.position.y = -1.2;
scene.add(farGround);

// ---------- vehicle meshes ----------
function buildCarMesh(spec, opts = {}) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: opts.police ? 0xf4f4f4 : spec.color, roughness: 0.32, metalness: 0.55 });
  const accent = new THREE.MeshStandardMaterial({ color: opts.police ? 0x1b3a6b : spec.accent, roughness: 0.5, metalness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x141c24, roughness: 0.12, metalness: 0.7 });
  const L = spec.length, W = spec.width;
  const bodyH = spec.height * 0.52;
  const body = new THREE.Mesh(GEO.box, paint);
  body.scale.set(W, bodyH, L); body.position.y = 0.32 + bodyH / 2;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  const nose = new THREE.Mesh(GEO.box, paint);
  nose.scale.set(W * 0.92, bodyH * 0.62, L * 0.2); nose.position.set(0, 0.32 + bodyH * 0.55, L * 0.48);
  nose.castShadow = true; g.add(nose);
  const cab = new THREE.Mesh(GEO.box, glass);
  cab.scale.set(W * 0.86, spec.height * 0.42, L * (opts.police ? 0.44 : 0.4));
  cab.position.set(0, 0.32 + bodyH + spec.height * 0.2, -L * 0.03);
  cab.castShadow = true; g.add(cab);
  const roof = new THREE.Mesh(GEO.box, accent);
  roof.scale.set(W * 0.8, 0.07, L * 0.36); roof.position.set(0, cab.position.y + spec.height * 0.22, cab.position.z);
  g.add(roof);
  // Dirt/damage surface state (task 3.2.2.3): translucent grime band whose
  // opacity follows the physics dirtLevel; paint roughness/colour follow too.
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x6b5a43, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
  const dirtBand = new THREE.Mesh(GEO.box, dirtMat);
  dirtBand.scale.set(W + 0.03, bodyH * 0.55, L * 0.995);
  dirtBand.position.y = 0.32 + bodyH * 0.28;
  g.add(dirtBand);
  g.userData.paintMat = paint; g.userData.dirtMat = dirtMat;
  g.userData.paintBase = new THREE.Color(spec.color);
  g.userData.grimeColor = new THREE.Color(0x77664e);
  g.userData.bodyParts = { body, nose, noseBaseZ: nose.position.z, noseBaseScaleZ: nose.scale.z, bodyBaseScaleY: body.scale.y };
  if (opts.police) {
    const stripe = new THREE.Mesh(GEO.box, accent); stripe.scale.set(W + 0.02, 0.22, L * 0.96); stripe.position.y = 0.62; g.add(stripe);
    const bar = new THREE.Group();
    const red = new THREE.Mesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2222, emissiveIntensity: 2 }));
    red.scale.set(0.55, 0.18, 0.3); red.position.x = -0.32;
    const blue = new THREE.Mesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0x000033, emissive: 0x2266ff, emissiveIntensity: 2 }));
    blue.scale.set(0.55, 0.18, 0.3); blue.position.x = 0.32;
    bar.add(red, blue); bar.position.set(0, cab.position.y + spec.height * 0.34, cab.position.z);
    g.add(bar); g.userData.lightBar = { red, blue };
  }
  // Lights
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x444444, emissive: 0xffe9b0, emissiveIntensity: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2a2a, emissiveIntensity: 0.6 });
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(GEO.box, lampMat); hl.scale.set(W * 0.22, 0.14, 0.06); hl.position.set(sx * W * 0.32, 0.32 + bodyH * 0.7, L * 0.585); g.add(hl);
    const tl = new THREE.Mesh(GEO.box, tailMat); tl.scale.set(W * 0.22, 0.12, 0.06); tl.position.set(sx * W * 0.32, 0.32 + bodyH * 0.72, -L * 0.505); g.add(tl);
  }
  g.userData.lampMat = lampMat; g.userData.tailMat = tailMat;
  // Wheels
  const wheels = [];
  const wb = L * 0.58, track = W * 0.5;
  for (const [wz, front] of [[wb / 2, true], [-wb / 2, false]]) {
    for (const sx of [-1, 1]) {
      const steerG = new THREE.Group(); steerG.position.set(sx * track, spec.wheelRadius, wz);
      const spin = new THREE.Group();
      const defG = new THREE.Group(); // tyre deformation (task 3.2.2.2)
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.24, 18), MAT.tyre);
      tyre.rotation.z = Math.PI / 2; tyre.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(spec.wheelRadius * 0.55, spec.wheelRadius * 0.55, 0.26, 10), MAT.hub);
      hub.rotation.z = Math.PI / 2;
      // Brake disc: outboard of the hub, emissive glow driven by brakeTemp.
      const discMat = new THREE.MeshStandardMaterial({ color: 0x8a8f94, metalness: 0.85, roughness: 0.35, emissive: 0xff4400, emissiveIntensity: 0 });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(spec.wheelRadius * 0.68, spec.wheelRadius * 0.68, 0.035, 18), discMat);
      disc.rotation.z = Math.PI / 2; disc.position.x = sx * 0.135;
      defG.add(tyre, hub, disc); spin.add(defG); steerG.add(spin); g.add(steerG);
      wheels.push({ steerG, spin, defG, discMat, front, side: sx });
    }
  }
  g.userData.wheels = wheels;
  if (opts.player) {
    const head = new THREE.SpotLight(0xffe6b0, 0, 160, 0.42, 0.5, 1.2);
    head.position.set(0, 0.9, L * 0.5);
    const tgt = new THREE.Object3D(); tgt.position.set(0, 0.2, L * 0.5 + 34);
    g.add(tgt); head.target = tgt; g.add(head);
    g.userData.headlight = head;
    const tailGlow = new THREE.PointLight(0xff3030, 0, 12); tailGlow.position.set(0, 0.8, -L * 0.5); g.add(tailGlow);
    g.userData.tailGlow = tailGlow;
  }
  // Keep the shell separate from the wheel groups so suspension travel is
  // visible as body movement relative to the contact patches.
  const shellGroup = new THREE.Group();
  const wheelChildren = new Set(wheels.map((w) => w.steerG));
  for (const child of [...g.children]) if (!wheelChildren.has(child)) shellGroup.add(child);
  const bodyGroup = new THREE.Group();
  bodyGroup.add(shellGroup);
  g.add(bodyGroup);
  g.userData.bodyGroup = bodyGroup;
  g.userData.exteriorGroup = shellGroup;
  if (opts.player) {
    const cockpit = buildCockpitMesh(spec);
    bodyGroup.add(cockpit);
    g.userData.cockpit = cockpit;
  }
  return g;
}
function syncCarMesh(mesh, spec, state, steerVis) {
  mesh.position.set(state.x, groundHeight(state.x, state.z) + 0.02, state.z);
  mesh.rotation.set(0, state.heading, 0);
  // Four-corner suspension travel drives body height, pitch and roll.
  const suspension = suspensionVisual(state);
  mesh.rotation.x = suspension.pitch;
  mesh.rotation.z = suspension.roll;
  if (mesh.userData.bodyGroup) mesh.userData.bodyGroup.position.y = suspension.height;
  if (mesh.userData.cockpit) syncCockpitMesh(mesh.userData.cockpit, spec, state);
  // Dirt + damage visuals (tasks 3.2.2.2/3.2.2.3), driven by physics state.
  const dirt = clamp(state.dirtLevel || 0, 0, 1);
  const dmgBody = clamp(state.damageBody || 0, 0, 1);
  const dmgTyres = clamp(state.damageTyres || 0, 0, 1);
  if (mesh.userData.dirtMat) mesh.userData.dirtMat.opacity = dirt * 0.62;
  if (mesh.userData.paintMat) {
    const pm = mesh.userData.paintMat;
    pm.color.copy(mesh.userData.paintBase || pm.color).lerp(mesh.userData.grimeColor, clamp(dirt * 0.45 + dmgBody * 0.30, 0, 0.75));
    pm.roughness = 0.32 + dirt * 0.42 + dmgBody * 0.26;
  }
  if (mesh.userData.bodyParts) {
    const bp = mesh.userData.bodyParts;
    bp.nose.scale.z = bp.noseBaseScaleZ * (1 - dmgBody * 0.16);
    bp.nose.position.z = bp.noseBaseZ - dmgBody * 0.10;
    bp.body.scale.y = bp.bodyBaseScaleY * (1 - dmgBody * 0.07);
  }
  const brakeTempN = clamp(state.brakeTemp ?? 0.25, 0, 1);
  const dmgBrakes = clamp(state.damageBrakes || 0, 0, 1);
  for (const w of mesh.userData.wheels || []) {
    w.spin.rotation.x = state.wheelSpin || 0;
    if (w.front) w.steerG.rotation.y = (steerVis || 0) * 0.5;
    const cornerKey = `${w.front ? 'f' : 'r'}${w.side < 0 ? 'l' : 'r'}`;
    if (w.defG) w.defG.position.y = (suspension.corners[cornerKey] || 0) * 0.35;
    // Tyre deformation: squash under load/slip/damage, bulge fore-aft.
    if (w.defG) {
      const axleLoad = w.front ? (state.axleLoadF ?? 0.5) : (state.axleLoadR ?? 0.5);
      const squash = clamp(0.03 + (state.slip || 0) * 0.12 + dmgTyres * 0.14 + Math.max(0, axleLoad - 0.5) * 0.18, 0, 0.24);
      w.defG.scale.set(1 + squash * 0.35, 1 - squash, 1);
    }
    // Brake disc glow: fronts run hotter; damaged brakes glow less evenly.
    if (w.discMat) {
      const t = clamp(brakeTempN * (w.front ? 1.06 : 0.9) - dmgBrakes * 0.12, 0, 1);
      const glow = clamp((t - 0.55) / 0.4, 0, 1);
      w.discMat.emissiveIntensity = glow * 3.2;
    }
  }
}

// ---------- player ----------
let playerSpec = getVehicle(settings.vehicleId);
let player = createVehicleState(playerSpec);
let playerMesh = buildCarMesh(playerSpec, { player: true });
scene.add(playerMesh);
const SPAWN = { x: 3.1, z: 30 };
// Lifetime progress banking (task 8.2.2.1): fold session metres into the
// saved totals at safe points so reloads/swaps never lose or double-count.
let bankedDistanceM = 0;
let lastImpactAt = -10, lastImpactWarnAt = -10;
// Register a collision impact into the damage model (task 4.10.2.1).
// Cooldown prevents repeated damage while a collider overlap resolves.
function registerImpact(impactSpeedMps, frontFactor = 0.65) {
  if (simTimeSec - lastImpactAt < 0.6) return 0;
  lastImpactAt = simTimeSec;
  const added = applyImpactDamage(player, impactSpeedMps, { frontFactor });
  if (added > 0.04 && simTimeSec - lastImpactWarnAt > 6) {
    lastImpactWarnAt = simTimeSec;
    toast(`💥 Impact! Vehicle damage ${Math.round((player.damageOverall || 0) * 100)}% — handling affected. R at a stop resets the drive.`);
  }
  return added;
}
function bankProgressNow() {
  const segM = player.distance - bankedDistanceM;
  if (segM > 0 || player.topSpeedSeen > 0) {
    settings.progress = bankProgress(settings.progress, Math.max(0, segM) / 1609.344, speedMph(player.topSpeedSeen));
    bankedDistanceM = player.distance;
    save();
  }
}
addEventListener('beforeunload', bankProgressNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) bankProgressNow(); });
function resetPlayer() {
  bankProgressNow();
  player = createVehicleState(playerSpec);
  bankedDistanceM = 0;
  player.x = SPAWN.x; player.z = SPAWN.z; player.heading = 0;
  busted = false; speeding = 0; policeActive = false; bustTimer = 0;
  if (policeMesh) policeMesh.visible = false;
}
function setVehicle(id) {
  bankProgressNow(); // fold current session stats before the state resets
  settings.vehicleId = id; playerSpec = getVehicle(id);
  scene.remove(playerMesh);
  playerMesh.traverse(o => { if (o.geometry && !Object.values(GEO).includes(o.geometry)) o.geometry.dispose(); });
  playerMesh = buildCarMesh(playerSpec, { player: true });
  scene.add(playerMesh);
  const keep = { x: player.x, z: player.z, heading: player.heading, speed: 0 };
  player = createVehicleState(playerSpec);
  bankedDistanceM = 0;
  Object.assign(player, keep);
  save();
}

// ---------- traffic ----------
// Graph-routed traffic (task 6.1.2.1, issue #33): deterministic intersection
// routes over the infinite road grid, converted to right-hand lane waypoints
// in src/traffic.js. The follower steers toward waypoints and slows for bends
// and nearby player traffic. Signal/right-of-way behaviour is task 6.1.2.2.
const traffic = [];
function makeTrafficCar(i) {
  const spec = VEHICLES[i % VEHICLES.length];
  const mesh = buildCarMesh({ ...spec, color: [0x8f9aa5, 0x7a2e2e, 0x2e4a7a, 0xd8d8d8, 0x3f6b4f, 0x222222][i % 6] });
  mesh.visible = false; scene.add(mesh);
  const t = {
    id: i, spec, mesh, x: 0, z: 0, speed: 10, targetSpeed: 12,
    rng: mulberry32(999 + i * 77), spawnSerial: 0, cooldown: 0,
    route: [], routeNodes: [], waypointIndex: 0,
    active: false, heading: 0, wheelSpin: 0,
    lane: 0, laneTarget: 0, laneOffset: 0, laneChangeTimer: 0,
  };
  traffic.push(t); return t;
}
function seededTrafficRng(t) {
  t.spawnSerial++;
  const seed = (settings.seed ^ Math.imul(t.id + 1, 0x9e3779b9) ^ Math.imul(t.spawnSerial, 0x85ebca6b)) >>> 0;
  t.rng = mulberry32(seed);
  return t.rng;
}
function respawnTraffic(t, px, pz, initial) {
  t.lane = 0; t.laneTarget = 0; t.laneOffset = 0; t.laneChangeTimer = 0;
  const rng = seededTrafficRng(t);
  let startNode;
  if (initial) {
    startNode = {
      i: Math.round(px / ROAD_SPACING) + Math.round((rng() - 0.5) * 4),
      j: Math.round(pz / ROAD_SPACING) + Math.round((rng() - 0.5) * 4),
    };
  } else {
    const angle = rng() * Math.PI * 2;
    const radius = 280 + rng() * 160;
    startNode = nodeAtWorld(px + Math.cos(angle) * radius, pz + Math.sin(angle) * radius);
  }
  const startWorld = nodeToWorld(startNode);
  const district = districtAt(startWorld.x, startWorld.z, settings.seed);
  const densityWeight = districtTrafficWeightAt(startWorld.x, startWorld.z, settings.seed);
  const acceptP = clamp(densityWeight * (0.25 + settings.trafficDensity * 0.95), 0.02, 1);
  if (rng() > acceptP) {
    t.active = false; t.mesh.visible = false; t.route = []; t.routeNodes = []; t.waypointIndex = 0;
    t.cooldown = 1.5 + rng() * 3;
    return false;
  }
  const goal = chooseRouteGoal(startNode, rng);
  const nodes = planGridRoute(startNode, goal, rng);
  t.routeNodes = nodes;
  t.route = buildLaneRoute(nodes, rng() * 0.65);
  t.waypointIndex = 1;
  t.x = t.route[0].x; t.z = t.route[0].z;
  t.heading = headingBetween(t.route[0], t.route[1]);
  const districtSpeed = district === 'city' || district === 'suburban' ? 0.78 : district === 'desert' || district === 'rural' ? 1.18 : 1.0;
  t.speed = 9 + rng() * 6;
  t.targetSpeed = (10 + rng() * 8) * districtSpeed;
  t.active = true; t.mesh.visible = true;
  return true;
}
function stepTraffic(t, dt, px, pz) {
  if (!t.active) {
    if (t.mesh.visible) t.mesh.visible = false;
    t.cooldown = Math.max(0, (t.cooldown || 0) - dt);
    if (t.cooldown <= 0) respawnTraffic(t, px, pz, false);
    return;
  }
  if (!t.route?.length || t.waypointIndex >= t.route.length) { respawnTraffic(t, px, pz, false); return; }

  // Slow for a player vehicle immediately nearby; full collision response is
  // handled in the main loop. Route following itself lives in traffic.js.
  const obstacleSlow = Math.hypot(player.x - t.x, player.z - t.z) < 16;
  const signalDistrict = districtAt(t.x, t.z, settings.seed);
  const signalsEnabled = signalDistrict === 'city' || signalDistrict === 'suburban' || signalDistrict === 'smalltown';

  // Lane changes are restricted to wide highway lines. A nearby vehicle ahead
  // triggers an overtake only when the target lane has a conservative gap;
  // intersections always inhibit the manoeuvre.
  const routeTarget = t.route[t.waypointIndex];
  const nearIntersection = !!routeTarget && Math.hypot(routeTarget.x - t.x, routeTarget.z - t.z) < 24;
  const forwardX = Math.sin(t.heading), forwardZ = Math.cos(t.heading);
  const rightX = -Math.cos(t.heading), rightZ = Math.sin(t.heading);
  const blockedBy = (other) => {
    const dx = other.x - t.x, dz = other.z - t.z;
    const forward = dx * forwardX + dz * forwardZ;
    const side = Math.abs(dx * rightX + dz * rightZ);
    return forward > 2 && forward < 20 && side < 2.4;
  };
  const aheadBlocked = blockedBy(player) || traffic.some((other) => other !== t && other.active && blockedBy(other));
  const targetLaneClear = Math.hypot(player.x - t.x, player.z - t.z) >= LANE_CHANGE_GAP_M &&
    traffic.every((other) => other === t || !other.active || Math.hypot(other.x - t.x, other.z - t.z) >= LANE_CHANGE_GAP_M);
  const rx = Math.round(t.x / ROAD_SPACING) * ROAD_SPACING;
  const rz = Math.round(t.z / ROAD_SPACING) * ROAD_SPACING;
  const roadLine = Math.abs(t.x - rx) < Math.abs(t.z - rz) ? rx : rz;
  const laneChangesEnabled = isHighwayLine(roadLine);
  t.laneChangeTimer = Math.max(0, (t.laneChangeTimer || 0) - dt);
  if (!laneChangesEnabled && (t.lane || t.laneTarget)) { t.lane = 0; t.laneTarget = 0; }
  if (laneChangesEnabled && t.laneChangeTimer <= 0) {
    const nextLane = shouldChangeLane({ currentLane: t.lane || 0, speed: t.speed, aheadBlocked, targetLaneClear, nearIntersection });
    if (nextLane !== (t.lane || 0)) {
      t.lane = nextLane; t.laneTarget = nextLane; t.laneChangeTimer = 3;
    }
  }
  if (advanceRouteFollower(t, dt, { obstacleSlow, signalsEnabled, laneChanges: true, signalSeed: settings.seed, signalTimeSec: simTimeSec }) !== 'driving') { respawnTraffic(t, px, pz, false); return; }

  t.wheelSpin += (t.speed / t.spec.wheelRadius) * dt;
  const st = { x: t.x, z: t.z, heading: t.heading, wheelSpin: t.wheelSpin, speed: t.speed, throttle: 0.3, brake: 0, yawRate: 0 };
  syncCarMesh(t.mesh, t.spec, st, 0);
  if (Math.hypot(t.x - px, t.z - pz) > 620) respawnTraffic(t, px, pz, false);
}

// ---------- police ----------
let policeActive = false, speeding = 0, bustTimer = 0, busted = false;
const policeSpec = getVehicle('patrol-suv');
const policeState = createVehicleState(policeSpec);
let policeMesh = buildCarMesh(policeSpec, { police: true });
policeMesh.visible = false; scene.add(policeMesh);
function activatePolice() {
  policeActive = true;
  policeState.x = player.x - Math.sin(player.heading) * 55;
  policeState.z = player.z - Math.cos(player.heading) * 55;
  policeState.heading = player.heading; policeState.speed = Math.min(24, Math.abs(player.speed));
  policeMesh.visible = true;
  toast('🚨 Police pursuit — slow down and stop to pull over… or outrun them');
}
function stepPolice(dt, inputForPlayer) {
  if (!policeMesh.visible) return;
  const dx = player.x - policeState.x, dz = player.z - policeState.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 420 || (!policeActive && dist > 200)) { policeMesh.visible = false; policeActive = false; return; }
  const desired = Math.atan2(dx, dz);
  let diff = desired - policeState.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = clamp(diff * 1.4, -1, 1);
  const chaseSpeed = clamp(Math.abs(player.speed) + 3.5, 10, 38);
  const inp = { throttle: dist > 7 ? 1 : 0.25, brake: dist < 5 ? 0.7 : 0, steer, handbrake: false };
  const surf = surfaceAt(policeState.x, policeState.z);
  for (let i = 0; i < 4; i++) stepVehicle(policeState, policeSpec, inp, dt / 4, surf, { abs: true, tcs: true });
  syncCarMesh(policeMesh, policeSpec, policeState, steer);
  // Light bar flash ~4 Hz alternating
  const lb = policeMesh.userData.lightBar;
  if (lb) { const on = Math.floor(performance.now() / 130) % 2 === 0; lb.red.material.emissiveIntensity = on ? 3 : 0.15; lb.blue.material.emissiveIntensity = on ? 0.15 : 3; }
  // Bust condition: close + player slow
  if (dist < 8 && Math.abs(player.speed) < 2.2) {
    bustTimer += dt;
    if (bustTimer > 1.6 && !busted) { busted = true; $('hudBusted').style.display = ''; toast('Busted! Press R or resume → restart drive.'); audio.thud(0.6); }
  } else bustTimer = Math.max(0, bustTimer - dt * 0.5);
}

// ---------- weather / rain ----------
const RAIN_N = 1600;
const rainGeo = new THREE.BufferGeometry();
{
  const arr = new Float32Array(RAIN_N * 3);
  const rainRng = mulberry32((settings.seed ^ 0x1a1f2e3d) >>> 0);
  for (let i = 0; i < RAIN_N; i++) { arr[i * 3] = (rainRng() - 0.5) * 90; arr[i * 3 + 1] = rainRng() * 45; arr[i * 3 + 2] = (rainRng() - 0.5) * 90; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
}
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xaac4dd, size: 0.55, transparent: true, opacity: 0.55 }));
rain.visible = false; rain.frustumCulled = false;
scene.add(rain);

// ---------- deterministic cloud layer ----------
// Player-following sprite clouds: seeded placements (src/clouds.js), wind
// drift with wrap-around, coverage by weather, density by quality tier.
const cloudTex = canvasTex(256, (ctx, s) => {
  ctx.clearRect(0, 0, s, s / 2);
  const r = mulberry32(20240);
  for (let i = 0; i < 30; i++) {
    const cx = s * (0.18 + r() * 0.64), cy = s * 0.25 + r() * s * 0.22;
    const rad = 18 + r() * 46;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
  }
}, 1, 1);
cloudTex.wrapS = cloudTex.wrapT = THREE.ClampToEdgeWrapping;
const CLOUD_COUNT = 90;
const cloudMats = [0, 1, 2].map(() => new THREE.SpriteMaterial({
  map: cloudTex, transparent: true, depthWrite: false, opacity: 0.8, fog: false,
}));
const cloudSprites = [];
for (let i = 0; i < CLOUD_COUNT; i++) {
  const sp = new THREE.Sprite(cloudMats[i % 3]);
  sp.renderOrder = 5;
  scene.add(sp);
  cloudSprites.push(sp);
}
let cloudPlacements = null;
let cloudSeedUsed = null;
let cloudTimeSec = 0;
function updateClouds(dt) {
  cloudTimeSec += dt;
  if (cloudSeedUsed !== settings.seed) {
    cloudSeedUsed = settings.seed;
    cloudPlacements = generateCloudPlacements(settings.seed, CLOUD_COUNT);
    cloudSprites.forEach((sp, i) => {
      const pl = cloudPlacements[i];
      sp.scale.set(pl.scale, pl.scale * 0.42, 1);
      sp.userData.shadeIdx = Math.min(2, Math.floor(pl.shade * 3));
      sp.material = cloudMats[sp.userData.shadeIdx];
    });
  }
  const coverage = cloudCoverageForWeather(settings.weather);
  const qualityF = appliedQuality === 'low' ? 0.55 : appliedQuality === 'medium' ? 0.8 : 1;
  const visibleFrac = coverage * qualityF;
  const gy = groundHeight(player.x, player.z);
  cloudSprites.forEach((sp, i) => {
    sp.visible = (i / CLOUD_COUNT) < visibleFrac;
    if (!sp.visible) return;
    const pl = cloudPlacements[i];
    const pos = cloudWorldPosition(pl, player.x, player.z, cloudTimeSec, CLOUD_WIND);
    sp.position.set(pos.x, gy + pos.y, pos.z);
  });
  return coverage;
}

// ---------- game state / screens ----------
let mode = 'boot'; // boot menu garage settings how driving paused
let pausedFrom = 'driving';
function show(id) {
  for (const s of ['scr-boot', 'scr-main', 'scr-garage', 'scr-settings', 'scr-how', 'scr-pause']) $(s).classList.toggle('on', s === id);
  $('hud').classList.toggle('on', mode === 'driving');
  $('touch').classList.toggle('on', mode === 'driving' && ('ontouchstart' in window || navigator.maxTouchPoints > 0));
}
function toast(msg, ms = 4200) {
  const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast._h); toast._h = setTimeout(() => t.style.display = 'none', ms);
}
function setMode(m) { mode = m; show(m === 'driving' ? null : 'scr-' + m); }

// ---------- quality ----------
const QUALITY = {
  high: { pr: 2, shadow: 2048, far: 950, veg: 1, bld: 1 },
  medium: { pr: 1.5, shadow: 1024, far: 680, veg: 0.65, bld: 0.8 },
  low: { pr: 1, shadow: 0, far: 430, veg: 0.35, bld: 0.5 },
};
let appliedQuality = 'high';
function applyQuality(q) {
  appliedQuality = q;
  const c = QUALITY[q];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, c.pr));
  if (c.shadow === 0) { sun.castShadow = false; }
  else {
    sun.castShadow = true;
    if (sun.shadow.mapSize.x !== c.shadow) {
      sun.shadow.mapSize.set(c.shadow, c.shadow);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
  }
  scene.fog.far = c.far * (settings.weather === 'fog' ? 0.38 : settings.weather === 'storm' ? 0.6 : 1);
  qualityFactor.veg = c.veg; qualityFactor.bld = c.bld;
  // Rebuild chunks at new density
  for (const k of [...chunks.keys()]) disposeChunk(k);
  ensureChunks(player.x, player.z);
}

// ---------- UI wiring ----------
function fmtClock(h) { const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; }
for (const action of KEY_BINDING_ACTIONS) {
  const sel = $(`set-key-${action}`);
  if (sel) for (const code of REMAPPABLE_KEY_CODES) { const o = document.createElement('option'); o.value = code; o.textContent = code; sel.appendChild(o); }
}
function syncSettingsUI() {
  $('set-seed').value = settings.seed;
  $('set-profile').value = settings.simProfile;
  $('set-abs').checked = settings.assists.abs; $('set-tcs').checked = settings.assists.tcs;
  $('set-manual').checked = settings.manualShift;
  $('set-units').value = settings.units; $('set-camera').value = settings.camera;
  $('set-traffic').value = settings.trafficDensity; $('trafficVal').textContent = Math.round(settings.trafficDensity * 100) + '%';
  $('set-quality').value = settings.quality; $('set-targetfps').value = String(settings.targetFps);
  $('set-time').value = settings.timeOfDay; $('timeVal').textContent = fmtClock(settings.timeOfDay);
  $('set-weather').value = settings.weather; $('set-showperf').checked = settings.showPerf;
  $('set-mute').checked = settings.muted; $('set-volume').value = settings.volume;
  const cal = settings.inputCalibration || sanitizeCalibration(null);
  $('set-cal-steer-dz').value = cal.steerDeadzone; $('calSteerDzVal').textContent = cal.steerDeadzone.toFixed(2);
  $('set-cal-steer-expo').value = cal.steerExpo; $('calSteerExpoVal').textContent = cal.steerExpo.toFixed(2);
  $('set-cal-pedal-dz').value = cal.pedalDeadzone; $('calPedalDzVal').textContent = cal.pedalDeadzone.toFixed(2);
  $('set-cal-pedal-expo').value = cal.pedalExpo; $('calPedalExpoVal').textContent = cal.pedalExpo.toFixed(2);
  const kb = settings.keyBindings || DEFAULT_KEY_BINDINGS;
  for (const action of KEY_BINDING_ACTIONS) { const el = $(`set-key-${action}`); if (el) el.value = kb[action]; }
  $('mainMeta').textContent = `Vehicle: ${getVehicle(settings.vehicleId).name} · Seed ${settings.seed} · ${settings.simProfile} · ${settings.quality}`;
  $('mainMeta').textContent += ` · renderer: WebGL · dpr ${Math.min(devicePixelRatio || 1, 2)}`;
  if ((settings.progress?.drives || 0) > 0) $('mainMeta').textContent += ` · Lifetime: ${settings.progress.distanceMi.toFixed(1)} mi · top ${Math.round(settings.progress.topSpeedMph)} mph · ${settings.progress.drives} drives`;
}
function readSettingsUI() {
  settings.seed = parseInt($('set-seed').value, 10) || DEFAULT_SETTINGS.seed;
  settings.simProfile = $('set-profile').value;
  settings.assists.abs = $('set-abs').checked; settings.assists.tcs = $('set-tcs').checked;
  settings.manualShift = $('set-manual').checked;
  settings.units = $('set-units').value; settings.camera = $('set-camera').value;
  settings.trafficDensity = parseFloat($('set-traffic').value);
  settings.quality = $('set-quality').value; settings.targetFps = parseInt($('set-targetfps').value, 10) || 60;
  settings.timeOfDay = parseFloat($('set-time').value);
  settings.weather = $('set-weather').value; settings.showPerf = $('set-showperf').checked;
  settings.muted = $('set-mute').checked; settings.volume = parseFloat($('set-volume').value);
  settings.inputCalibration = sanitizeCalibration({
    steerDeadzone: parseFloat($('set-cal-steer-dz').value),
    steerExpo: parseFloat($('set-cal-steer-expo').value),
    pedalDeadzone: parseFloat($('set-cal-pedal-dz').value),
    pedalExpo: parseFloat($('set-cal-pedal-expo').value),
  });
  input.setCalibration(settings.inputCalibration);
  const activeProfiles = input.saveActiveDeviceProfile(settings.inputCalibration, input.activeWheelProfile);
  if (activeProfiles) settings.deviceProfiles = activeProfiles;
  settings.keyBindings = sanitizeKeyBindings({
    throttle: $('set-key-throttle')?.value, brake: $('set-key-brake')?.value,
    left: $('set-key-left')?.value, right: $('set-key-right')?.value,
    handbrake: $('set-key-handbrake')?.value, reverse: $('set-key-reverse')?.value,
  });
  input.setKeyBindings(settings.keyBindings);
  audio.setMuted(settings.muted); audio.setVolume(settings.volume);
  $('trafficVal').textContent = Math.round(settings.trafficDensity * 100) + '%';
  $('timeVal').textContent = fmtClock(settings.timeOfDay);
  save();
}
for (const id of ['set-seed','set-profile','set-abs','set-tcs','set-manual','set-units','set-camera','set-traffic','set-quality','set-targetfps','set-time','set-weather','set-showperf','set-mute','set-volume','set-cal-steer-dz','set-cal-steer-expo','set-cal-pedal-dz','set-cal-pedal-expo','set-key-throttle','set-key-brake','set-key-left','set-key-right','set-key-handbrake','set-key-reverse']) {
  $(id).addEventListener('input', () => {
    const seedBefore = settings.seed, qBefore = settings.quality, densBefore = traffic.length;
    readSettingsUI(); syncSettingsUI();
    if (parseInt($('set-seed').value, 10) !== seedBefore) {
      for (const k of [...chunks.keys()]) disposeChunk(k);
      traffic.forEach(t => { t.active = false; t.mesh.visible = false; });
      resetPlayer(); ensureChunks(player.x, player.z);
      toast(`World rebuilt with seed ${settings.seed}`);
    }
    if (settings.quality !== qBefore && settings.quality !== 'auto') applyQuality(settings.quality);
  });
}
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => {
  readSettingsUI(); syncSettingsUI();
  if (mode === 'settings-paused' || mode === 'garage-paused') { mode = 'paused'; show('scr-pause'); hudVisibleFix(); }
  else setMode('main');
}));
function hudVisibleFix() { $('hud').classList.toggle('on', mode === 'driving'); $('touch').classList.toggle('on', mode === 'driving' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)); }
function startDrive() {
  readSettingsUI();
  settings.progress = { ...settings.progress, drives: (settings.progress.drives || 0) + 1 };
  save();
  syncSettingsUI();
  audio.start(settings.volume, settings.muted);
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  if (settings.quality !== 'auto') applyQuality(settings.quality);
  else applyQuality(devicePixelRatio > 1.5 ? 'high' : 'medium');
  // Traffic pool sized by density
  const want = Math.round(4 + settings.trafficDensity * 16);
  while (traffic.length < want) makeTrafficCar(traffic.length);
  traffic.forEach((t, i) => { if (i < want && !t.active) respawnTraffic(t, player.x, player.z, true); if (i >= want) { t.active = false; t.mesh.visible = false; } });
  setMode('driving');
  toast('Free drive — follow the road, watch your speed in town 🚔');
}
$('btn-drive').addEventListener('click', startDrive);
$('btn-garage-drive').addEventListener('click', startDrive);
$('btn-settings-drive').addEventListener('click', startDrive);
$('btn-garage').addEventListener('click', () => { renderGarage(); setMode('garage'); });
$('btn-settings').addEventListener('click', () => { syncSettingsUI(); setMode('settings'); });
$('btn-how').addEventListener('click', () => setMode('how'));
$('btn-enter').addEventListener('click', () => { audio.start(settings.volume, settings.muted); setMode('main'); syncSettingsUI(); });
$('btn-reset-save').addEventListener('click', () => {
  try { localStorage.removeItem('drive-america-save'); } catch {}
  // Discard the outgoing session before setVehicle's normal progress banking;
  // otherwise its top-speed field would repopulate a just-reset save.
  bankedDistanceM = player.distance;
  player.topSpeedSeen = 0;
  settings = migrateSave(null);
  input.setCalibration(settings.inputCalibration); input.setWheelProfile(settings.wheelProfile); input.setKeyBindings(settings.keyBindings); input.setDeviceProfiles(settings.deviceProfiles);
  setVehicle(settings.vehicleId); syncSettingsUI(); toast('Save reset to defaults.');
});
document.querySelectorAll('[data-preset]').forEach(btn => btn.addEventListener('click', () => {
  const id = btn.getAttribute('data-preset');
  const preset = SETTING_PRESETS[id];
  if (!preset) return;
  settings = applyPreset(settings, id);
  if (settings.quality !== 'auto') applyQuality(settings.quality);
  syncSettingsUI(); save(); toast(`Preset applied: ${preset.label}.`);
}));
$('btn-resume').addEventListener('click', () => setMode('driving'));
$('btn-pause-settings').addEventListener('click', () => { pausedFrom = 'paused'; syncSettingsUI(); setMode('settings-paused'); show('scr-settings'); });
$('btn-pause-garage').addEventListener('click', () => { renderGarage(); show('scr-garage'); mode = 'garage-paused'; });
$('btn-quit-main').addEventListener('click', () => { setMode('main'); syncSettingsUI(); });
$('btn-bench').addEventListener('click', runBenchmark);

function runBenchmark() {
  // Real measurement: render the actual scene N times, time it. No fabricated numbers.
  const out = $('benchOut'); out.textContent = 'Benchmarking… rendering live scene 180×';
  const prev = appliedQuality;
  const measure = (q) => new Promise((res) => {
    applyQuality(q);
    ensureChunks(player.x, player.z);
    renderer.render(scene, camera);
    const t0 = performance.now();
    for (let i = 0; i < 180; i++) renderer.render(scene, camera);
    const ms = (performance.now() - t0) / 180;
    res({ q, ms, fps: 1000 / ms });
  });
  measure(prev).then(async (base) => {
    const entry = { q: base.q, ms: base.ms, fps: base.fps, calls: renderer.info.render.calls, targetFps: settings.targetFps, at: Date.now() };
    settings.benchmarkProfiles = recordBenchmarkProfile(settings.benchmarkProfiles, entry);
    save();
    const rec = recommendQuality(entry, settings.targetFps);
    const history = formatBenchmarkProfiles(settings.benchmarkProfiles);
    out.textContent = `Measured ${base.q}: ${base.ms.toFixed(2)} ms/frame (${base.fps.toFixed(1)} FPS render-only, ${entry.calls} calls last frame). Recommended: ${rec} for ${settings.targetFps} FPS target. ${settings.quality === 'auto' ? 'Auto mode is on — it applies this adaptively.' : 'Apply manually in Quality.'}${history ? ` Saved profiles: ${history}.` : ''}`;
    if (settings.quality === prev) applyQuality(rec === base.q ? base.q : rec);
  });
}

function renderGarage() {
  const list = $('vehicleList'); list.innerHTML = '';
  for (const v of VEHICLES) {
    const unlocked = isVehicleUnlocked(v.id, settings.progress);
    const div = document.createElement('div');
    div.className = 'vehicle' + (v.id === settings.vehicleId ? ' sel' : '') + (unlocked ? '' : ' locked');
    if (!unlocked) div.style.opacity = '0.58';
    const hex = '#' + v.color.toString(16).padStart(6, '0');
    const badge = unlocked ? 'Unlocked' : `Locked · ${unlockRequirementText(v.id)}`;
    div.innerHTML = `<h3><span class="swatch" style="background:${hex}"></span>${v.name}</h3>
      <p>${v.category} · ${v.drivetrain} · ${v.mass} kg · ~${v.powerKw} kW (gameplay) · ${v.gears.length}-speed auto${settings.manualShift ? '/manual' : ''}</p>
      <p>${v.note} Confidence ${v.confidence}. <strong>${badge}</strong></p>`;
    div.addEventListener('click', () => {
      if (!unlocked) { toast(`Locked: reach ${unlockRequirementText(v.id)}.`); return; }
      setVehicle(v.id); renderGarage(); syncSettingsUI();
    });
    list.appendChild(div);
  }
}

// Keyboard extras
let prevKeydown = {};
addEventListener('keydown', (e) => {
  const first = !e.repeat;
  if (mode === 'driving') {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (first) pauseGame(); }
    if (e.code === 'KeyC' && first) cycleCamera();
    if (e.code === 'KeyE' && first) input.markKeyShiftEdge(true);
    if (e.code === 'KeyQ' && first) input.markKeyShiftEdge(false);
    if (e.code === 'KeyR' && first) {
      if (busted || (Math.abs(player.speed) < 0.6 && (player.damageOverall || 0) > 0.02)) {
        const wasBusted = busted;
        resetPlayer();
        toast(wasBusted ? 'Restarted drive.' : 'Repaired & restarted drive.');
      }
      else { player.gear = -1; }
    }
    if (e.code === 'KeyM' && first) { settings.muted = !settings.muted; audio.setMuted(settings.muted); save(); toast(settings.muted ? 'Audio muted' : 'Audio on'); }
  } else if (mode === 'paused') {
    if (e.code === 'Escape' || e.code === 'KeyP') setMode('driving');
  } else if (e.code === 'Escape' && (mode === 'settings-paused' || mode === 'garage-paused')) {
    show('scr-pause'); mode = 'paused';
  }
});
function pauseGame() {
  bankProgressNow();
  mode = 'paused'; show('scr-pause');
  $('pauseStats').textContent = `${(player.distance * 0.000621371).toFixed(1)} mi this session · top ${settings.units === 'mph' ? speedMph(player.topSpeedSeen).toFixed(0) : speedKmh(player.topSpeedSeen).toFixed(0)} ${settings.units} · seed ${settings.seed} · Lifetime ${settings.progress.distanceMi.toFixed(1)} mi · all-time top ${Math.round(settings.progress.topSpeedMph)} mph · ${settings.progress.drives} drives`;
  if (audio.engineGain) audio.engineGain.gain.value = 0;
  audio.silenceExternalSources();
}
function cycleCamera() {
  const order = ['chase', 'hood', 'cockpit', 'cinematic'];
  settings.camera = order[(order.indexOf(settings.camera) + 1) % order.length];
  $('set-camera').value = settings.camera; save();
  toast('Camera: ' + settings.camera);
}

// ---------- environment ----------
const skyDay = new THREE.Color(0x87b5d9), skyNight = new THREE.Color(0x0a1220), skyDawn = new THREE.Color(0xf2b27a);
const fogDay = new THREE.Color(0xa8c4dd), fogNight = new THREE.Color(0x101824);
function updateEnvironment(dt) {
  settings.timeOfDay = (settings.timeOfDay + dt / 600) % 24; // 10 min real = 1 game hour... 600s per hour
  const h = settings.timeOfDay;
  const dayT = clamp(1 - Math.abs(h - 12.5) / 6.5, 0, 1); // 1 midday, 0 midnight
  const sunAngle = ((h - 6) / 12) * Math.PI; // sunrise 6, sunset 18
  const elev = Math.sin(sunAngle);
  const isDay = elev > -0.05;
  sun.position.set(player.x + Math.cos(sunAngle) * 400, Math.max(12, elev * 420), player.z + 180);
  sun.target.position.set(player.x, 0, player.z);
  const night = clamp(1 - dayT * 1.6, 0, 1);
  const storm = settings.weather === 'storm';
  sun.intensity = isDay ? (storm ? 0.5 : 2.2) * clamp(elev * 1.4 + 0.25, 0.12, 1) : 0.14;
  sun.color.setHSL(0.09, elev < 0.25 && isDay ? 0.55 : 0.25, 0.72);
  hemi.intensity = lerp(0.18, 0.9, dayT) * (storm ? 0.7 : 1);
  const sky = skyNight.clone().lerp(skyDay, clamp(dayT * 1.5, 0, 1));
  if (elev > -0.12 && elev < 0.28) sky.lerp(skyDawn, 0.45);
  if (storm) sky.lerp(new THREE.Color(0x3c4654), 0.65);
  if (settings.weather === 'fog') sky.lerp(new THREE.Color(0xb8c0c8), 0.5);
  scene.background.copy(sky);
  const fogC = fogNight.clone().lerp(fogDay, clamp(dayT * 1.5, 0, 1));
  if (settings.weather === 'fog') { fogC.lerp(new THREE.Color(0xb8c0c8), 0.7); scene.fog.near = 8; scene.fog.far = QUALITY[appliedQuality].far * 0.32; }
  else { scene.fog.near = 120; scene.fog.far = QUALITY[appliedQuality].far * (storm ? 0.55 : 1); }
  scene.fog.color.copy(fogC);
  MAT.lamp.emissiveIntensity = night * 2.2;
  const raining = settings.weather === 'rain' || settings.weather === 'storm';
  rain.visible = raining;
  if (raining) {
    rain.position.set(player.x, groundHeight(player.x, player.z) + 2, player.z);
    const arr = rainGeo.attributes.position;
    const fall = dt * (storm ? 55 : 34);
    for (let i = 0; i < RAIN_N; i++) {
      let y = arr.getY(i) - fall; if (y < 0) y = 45;
      arr.setY(i, y);
    }
    arr.needsUpdate = true;
  }
  const cloudCov = updateClouds(dt);
  {
    const nightDim = lerp(0.22, 1, 1 - night);
    const wetDim = settings.weather === 'rain' || settings.weather === 'storm' ? 0.72 : 1;
    for (const m of cloudMats) {
      m.opacity = 0.82 * (0.35 + 0.65 * cloudCov);
      const c = nightDim * wetDim;
      m.color.setRGB(c, c, c * (settings.weather === 'fog' ? 0.98 : 1));
    }
  }
  // far ground tint by district
  const d = districtAt(player.x, player.z, settings.seed);
  farGround.material.color.set(d === 'desert' ? 0xc2a06b : d === 'forest' ? 0x49663a : 0x5d7a3c);
  farGround.position.x = player.x; farGround.position.z = player.z;
  farGround.position.y = groundHeight(player.x, player.z) - 1.6;
  // headlights at night
  const hl = playerMesh.userData.headlight;
  if (hl) hl.intensity = night * 220;
  if (playerMesh.userData.lampMat) playerMesh.userData.lampMat.emissiveIntensity = 0.4 + night * 2.4;
  if (playerMesh.userData.tailGlow) playerMesh.userData.tailGlow.intensity = (night * 6 + (player.brake > 0.1 ? 14 : 0));
  $('hudClock').textContent = `${fmtClock(h)} · ${settings.weather}`;
  return night;
}

// ---------- HUD ----------
const mmCtx = $('minimap').getContext('2d');
function drawMinimap() {
  const c = mmCtx, S = 170, range = 650;
  c.clearRect(0, 0, S, S);
  c.fillStyle = 'rgba(18,28,20,.9)'; c.fillRect(0, 0, S, S);
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2;
  const toMap = (wx, wz) => [S / 2 + (wx - player.x) / range * S, S / 2 + (wz - player.z) / range * S];
  const x0 = Math.floor((player.x - range) / ROAD_SPACING) * ROAD_SPACING, x1 = player.x + range;
  const z0 = Math.floor((player.z - range) / ROAD_SPACING) * ROAD_SPACING, z1 = player.z + range;
  c.beginPath();
  for (let x = x0; x <= x1; x += ROAD_SPACING) { const [mx] = toMap(x, player.z); c.moveTo(mx, 0); c.lineTo(mx, S); }
  for (let z = z0; z <= z1; z += ROAD_SPACING) { const [, mz] = toMap(player.x, z); c.moveTo(0, mz); c.lineTo(S, mz); }
  c.stroke();
  for (const t of traffic) {
    if (!t.active) continue;
    const [mx, mz] = toMap(t.x, t.z);
    if (mx < 0 || mx > S || mz < 0 || mz > S) continue;
    c.fillStyle = '#ffd43b'; c.beginPath(); c.arc(mx, mz, 2.4, 0, 7); c.fill();
  }
  if (policeMesh.visible) {
    const [mx, mz] = toMap(policeState.x, policeState.z);
    c.fillStyle = (Math.floor(performance.now() / 250) % 2) ? '#ff4040' : '#4080ff';
    c.beginPath(); c.arc(mx, mz, 3.4, 0, 7); c.fill();
  }
  // player arrow (heading 0 = +z = down on map; rotate accordingly)
  c.save(); c.translate(S / 2, S / 2); c.rotate(Math.PI - player.heading);
  c.fillStyle = '#ffb020'; c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 6); c.lineTo(-5, 6); c.closePath(); c.fill(); c.restore();
}
let hudTimer = 0;
function updateHUD(dt) {
  hudTimer += dt; if (hudTimer < 0.08) return; hudTimer = 0;
  const sp = settings.units === 'mph' ? speedMph(Math.abs(player.speed)) : speedKmh(Math.abs(player.speed));
  $('speedNum').textContent = Math.round(sp);
  $('speedUnit').textContent = settings.units;
  const gearLabel = player.gear === -1 ? 'R' : player.gear === 0 ? 'N' : (settings.manualShift ? '' : 'D') + player.gear;
  $('gearBox').textContent = gearLabel;
  $('gearBox').style.color = player.rpm > playerSpec.redlineRpm * 0.9 ? '#ff6b6b' : '';
  $('rpmBar').style.width = clamp((player.rpm - playerSpec.idleRpm) / (playerSpec.redlineRpm - playerSpec.idleRpm) * 100, 0, 100) + '%';
  $('odo').textContent = (settings.progress.distanceMi + Math.max(0, player.distance - bankedDistanceM) / 1609.344).toFixed(1) + ' mi (lifetime)';
  const surf = surfaceAt(player.x, player.z);
  $('hudSurface').textContent = surf.label + (surf === SURFACES.wet ? ' (grip ↓)' : '');
  $('hudDistrict').textContent = districtAt(player.x, player.z, settings.seed);
  {
    const cond = conditionSummary(player);
    const el = $('hudCondition');
    if (el) {
      const tyreC = Math.round((cond.tyreTempF + cond.tyreTempR) / 2);
      el.textContent = `🌡 ${Math.round(cond.coolantTempC)}°C coolant · tyres ${tyreC}°C · wear ${Math.round(cond.tyreWear * 100)}% · damage ${Math.round(cond.damageOverall * 100)}%`;
      el.className = 'pill' + (cond.overheated || cond.damageOverall > 0.55 ? ' bad' : (cond.damageOverall > 0.18 || cond.tyreWear > 0.6 || cond.warnings.length ? ' warn' : ''));
    }
  }
  const parts = [];
  const prof = profileAssists(settings.simProfile);
  if (settings.assists.abs || prof.abs) parts.push('ABS');
  if (settings.assists.tcs || prof.tcs) parts.push('TCS');
  $('hudAssists').textContent = parts.join(' ') || 'no assists';
  $('hudCtrl').textContent = lastPad ? 'PAD' : ('ontouchstart' in window ? 'TOUCH' : 'KB');
  $('hudPolice').style.display = policeActive && policeMesh.visible ? '' : 'none';
  if (settings.showPerf) {
    const p = $('perf'); p.style.display = 'block';
    p.textContent = `${fps.toFixed(0)} FPS · ${frameMs.toFixed(1)} ms · ${renderer.info.render.calls} calls · ${renderer.info.render.triangles.toLocaleString()} tris · ${appliedQuality}${settings.quality === 'auto' ? ' (auto)' : ''}`;
  } else $('perf').style.display = 'none';
  if (settings.minimap !== false) drawMinimap();
}

// ---------- main loop ----------
let lastPad = null;
let fps = 60, frameMs = 16;
let autoTimer = 0, autoWindow = 0, autoFrames = 0, bankTimer = 0, simTimeSec = 0, signalTimer = 0;
const clock = new THREE.Clock();
let menuOrbit = 0;
const camPos = new THREE.Vector3(30, 16, 40);

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.1, clock.getDelta());
  simTimeSec += rawDt; // world clock for signal phases (also runs in menus)
  signalTimer += rawDt;
  if (signalTimer > 0.25) { signalTimer = 0; updateSignalHeads(); }
  const t0 = performance.now();
  const driving = mode === 'driving';
  lastPad = input.pollGamepad();

  if (driving) {
    const snap = input.snapshot();
    const prof = profileAssists(settings.simProfile);
    const assists = {
      abs: settings.assists.abs || prof.abs,
      tcs: settings.assists.tcs || prof.tcs,
      autoShift: !settings.manualShift,
    };
    const inp = {
      throttle: snap.throttle, brake: snap.brake,
      steer: snap.steer * (1 - (prof.steerAssist || 0) * 0.25),
      handbrake: snap.handbrake,
      manual: settings.manualShift,
      shiftUp: settings.manualShift && snap.shiftUp,
      shiftDown: settings.manualShift && snap.shiftDown,
      reverse: snap.reverse,
    };
    input.consumeShiftEdges();
    // Reverse logic: brake pedal at standstill in D engages reverse in auto mode
    if (!settings.manualShift) {
      if (player.speed < 0.3 && snap.brake > 0.5 && snap.throttle < 0.05) inp.reverse = true;
      if (snap.throttle > 0.3 && player.gear === -1) inp.reverse = false;
    }
    const surf = surfaceAt(player.x, player.z);
    // stability assist: damp yawRate influence by trimming steering at speed
    const sub = 4;
    for (let i = 0; i < sub; i++) {
      stepVehicle(player, playerSpec, inp, rawDt / sub, surf, assists);
      if (prof.stability && settings.assists) { /* modelled via steer smoothing in physics */ }
    }
    // Collisions (buildings/trees)
    const cols = nearbyColliders(player.x, player.z);
    for (const c of cols) {
      const dx = player.x - c.x, dz = player.z - c.z;
      const rr = c.r + 1.15, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const impactSpeed = Math.abs(player.speed);
        player.x = c.x + dx / d * rr; player.z = c.z + dz / d * rr;
        if (impactSpeed > 3) { audio.thud(clamp(impactSpeed / 40, 0.15, 0.7)); input.setRumble(lastPad, clamp(impactSpeed / 35, 0, 1)); }
        registerImpact(impactSpeed, 0.7);
        player.speed *= 0.35;
      }
    }
    // Traffic collision (gentle)
    for (const t of traffic) {
      if (!t.active) continue;
      const dx = player.x - t.x, dz = player.z - t.z, d2 = dx * dx + dz * dz;
      if (d2 < 20 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const impactSpeed = Math.abs(player.speed) * 0.75 + Math.abs(t.speed) * 0.35;
        player.x = t.x + dx / d * 4.6; player.z = t.z + dz / d * 4.6;
        player.speed *= 0.55; t.speed *= 0.4;
        registerImpact(impactSpeed, 0.5);
        if (impactSpeed > 4) audio.thud(0.4);
      }
    }
    syncCarMesh(playerMesh, playerSpec, player, inp.steer);
    // traffic + police
    for (const t of traffic) stepTraffic(t, rawDt, player.x, player.z);
    // speeding enforcement
    const district = districtAt(player.x, player.z, settings.seed);
    const limit = (district === 'city' || district === 'suburban' || district === 'smalltown') ? 13.5 : 29;
    const over = Math.abs(player.speed) > limit;
    if (over && district !== 'rural') {
      speeding += rawDt;
      if (speeding > 2.2 && !policeMesh.visible) activatePolice();
    } else speeding = Math.max(0, speeding - rawDt * 0.7);
    if (policeMesh.visible) {
      if (!over && Math.abs(player.speed) < limit * 0.6) { policeActive = false; }
      stepPolice(rawDt, inp);
      if (!policeActive && !over) { /* cooldown handled in stepPolice distance check */ }
    }
    // Spatial/interior audio (7.4.2.1): listener follows the active camera
    // (hood = at the nose facing forward; cinematic = orbiting viewpoint;
    // chase = smoothed chase position), and nearby traffic/patrol engine
    // voices are pooled by the pure spatial helpers in src/audio.js.
    const listener = { x: player.x, z: player.z, heading: player.heading };
    if (settings.camera === 'hood') {
      listener.x += Math.sin(player.heading) * playerSpec.length * 0.18;
      listener.z += Math.cos(player.heading) * playerSpec.length * 0.18;
    } else if (settings.camera === 'cockpit') {
      const offset = new THREE.Vector3(0.38, 0, -0.25).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.heading);
      listener.x += offset.x; listener.z += offset.z;
    } else if (settings.camera === 'cinematic') {
      listener.x = player.x + Math.sin(menuOrbit) * 14;
      listener.z = player.z + Math.cos(menuOrbit) * 14;
      listener.heading = Math.atan2(player.x - listener.x, player.z - listener.z);
    } else {
      listener.x = camPos.x; listener.z = camPos.z;
    }
    const externalSources = [];
    for (const t of traffic) {
      if (t.active) externalSources.push({ id: `traffic-${t.id}`, x: t.x, z: t.z, speed: t.speed, baseHz: t.spec.engineSoundBase || 55, level: 0.20 });
    }
    if (policeMesh.visible) {
      externalSources.push({ id: 'police', x: policeState.x, z: policeState.z, speed: policeState.speed, baseHz: policeSpec.engineSoundBase || 48, level: 0.26 });
    }
    const offroadLevel = (surf === SURFACES.grass || surf === SURFACES.desert) ? Math.min(1, Math.abs(player.speed) / 8) : 0;
    const skidSlip = clamp(Math.max(player.slip || 0, Math.abs(player.yawRate || 0) * Math.abs(player.speed) / 16, (inp.handbrake && Math.abs(player.speed) > 3) ? 0.55 : 0), 0, 1);
    audio.update({ rpm: player.rpm, load: inp.throttle, speed: player.speed, baseHz: playerSpec.engineSoundBase, offroad: offroadLevel, raining: settings.weather === 'rain' || settings.weather === 'storm', camera: settings.camera, slip: skidSlip, listener, externalSources });
    bankTimer += rawDt; if (bankTimer > 5) { bankTimer = 0; bankProgressNow(); }
    ensureChunks(player.x, player.z);
  } else {
    // idle world life for menu background
    for (const t of traffic) stepTraffic(t, rawDt, player.x, player.z);
    syncCarMesh(playerMesh, playerSpec, player, 0);
    audio.silenceExternalSources();
    if (audio.engineGain && mode !== 'driving') audio.engineGain.gain.value = mode === 'paused' ? 0 : (audio.engineGain.gain.value || 0);
  }

  updateEnvironment(driving ? rawDt : rawDt * 0.1);

  // Camera. The cockpit shell is visible only from the dedicated interior view.
  const cockpitView = settings.camera === 'cockpit' && (mode === 'driving' || mode === 'paused');
  if (playerMesh.userData.cockpit) playerMesh.userData.cockpit.visible = cockpitView;
  if (playerMesh.userData.exteriorGroup) playerMesh.userData.exteriorGroup.visible = !cockpitView;
  if (mode === 'driving' || mode === 'paused') {
    if (settings.camera === 'hood') {
      const fwd = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
      camera.position.copy(playerMesh.position).add(fwd.clone().multiplyScalar(playerSpec.length * 0.18)).add(new THREE.Vector3(0, 1.12, 0));
      camera.lookAt(camera.position.clone().add(fwd.multiplyScalar(10)));
      camera.fov = lerp(camera.fov, 66 + Math.abs(player.speed) * 0.12, 0.05); camera.updateProjectionMatrix();
    } else if (settings.camera === 'cockpit') {
      const fwd = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
      playerMesh.updateMatrixWorld(true);
      const driverLocal = new THREE.Vector3(0.38, 1.18, -0.25);
      camera.position.copy(playerMesh.userData.bodyGroup.localToWorld(driverLocal));
      camera.lookAt(camera.position.clone().add(fwd.multiplyScalar(10)).add(new THREE.Vector3(0, -0.12, 0)));
      camera.fov = lerp(camera.fov, 72 + Math.abs(player.speed) * 0.08, 0.05); camera.updateProjectionMatrix();
    } else if (settings.camera === 'cinematic') {
      menuOrbit += rawDt * 0.25;
      const t = menuOrbit;
      camera.position.set(player.x + Math.sin(t) * 14, groundHeight(player.x, player.z) + 4.5, player.z + Math.cos(t) * 14);
      camera.lookAt(player.x, groundHeight(player.x, player.z) + 1, player.z);
      camera.fov = lerp(camera.fov, 55, 0.05); camera.updateProjectionMatrix();
    } else {
      const back = 8.5 + Math.abs(player.speed) * 0.05;
      const desired = new THREE.Vector3(
        player.x - Math.sin(player.heading) * back,
        groundHeight(player.x, player.z) + 3.1 + Math.abs(player.speed) * 0.008,
        player.z - Math.cos(player.heading) * back);
      camPos.lerp(desired, clamp(rawDt * 5, 0, 1));
      camera.position.copy(camPos);
      camera.lookAt(player.x + Math.sin(player.heading) * 7, groundHeight(player.x, player.z) + 1.1, player.z + Math.cos(player.heading) * 7);
      camera.fov = lerp(camera.fov, 62 + Math.abs(player.speed) * 0.1, 0.05); camera.updateProjectionMatrix();
    }
  } else {
    menuOrbit += rawDt * 0.12;
    camera.position.set(player.x + Math.sin(menuOrbit) * 26, groundHeight(player.x, player.z) + 9, player.z + Math.cos(menuOrbit) * 26);
    camera.lookAt(player.x, groundHeight(player.x, player.z) + 1.5, player.z);
    camPos.copy(camera.position);
  }
  // sun shadow follows player
  sun.position.x = player.x + sun.position.x - player.x; // keep offset direction; target follows
  sun.target.position.set(player.x, 0, player.z);

  if (driving) updateHUD(rawDt);
  renderer.render(scene, camera);

  // measured fps + auto quality
  const ft = performance.now() - t0;
  frameMs = lerp(frameMs, Math.max(ft, rawDt * 1000 * 0.4), 0.05);
  fps = lerp(fps, 1000 / Math.max(1, rawDt * 1000), 0.05);
  if (settings.quality === 'auto' && mode === 'driving') {
    autoTimer += rawDt; autoWindow += rawDt * 1000; autoFrames++;
    if (autoTimer > 2.5) {
      const avg = autoWindow / Math.max(1, autoFrames);
      const targetMs = 1000 / settings.targetFps;
      if (avg > targetMs * 1.35 && appliedQuality !== 'low') applyQuality(appliedQuality === 'high' ? 'medium' : 'low');
      else if (avg < targetMs * 0.55 && appliedQuality === 'low') applyQuality('medium');
      else if (avg < targetMs * 0.5 && appliedQuality === 'medium') applyQuality('high');
      autoTimer = 0; autoWindow = 0; autoFrames = 0;
    }
  }
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- boot ----------
async function boot() {
  const log = (m) => { $('bootLog').textContent = m; };
  $('bootVer').textContent = BUILD;
  log('Checking WebGL renderer…');
  await new Promise(r => setTimeout(r, 30));
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const rendererName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'WebGL';
  $('bootMeta').textContent = `Renderer: ${rendererName} · ${innerWidth}×${innerHeight}`;
  log('Generating deterministic world (seed ' + settings.seed + ')…');
  await new Promise(r => setTimeout(r, 30));
  resetPlayer();
  applyQuality(settings.quality === 'auto' ? 'high' : settings.quality);
  ensureChunks(player.x, player.z);
  // Pre-spawn some ambient traffic for the menu backdrop
  const want = Math.round(4 + settings.trafficDensity * 16);
  while (traffic.length < want) makeTrafficCar(traffic.length);
  traffic.forEach(t => respawnTraffic(t, player.x, player.z, true));
  log('Ready. Procedural world live — highways, city, desert & forest streaming around you.');
  $('btn-enter').disabled = false;
  syncSettingsUI(); renderGarage();
  setMode('boot'); show('scr-boot');
  window.__driveAmerica = {
    version: BUILD, THREE, renderer, scene,
    get settings() { return settings; },
    surfaceAt: (x, z) => surfaceAt(x, z).label,
    get player() { return player; },
    get traffic() { return traffic; },
    get police() { return { active: policeActive, visible: policeMesh.visible, busted, state: policeState }; },
    get mode() { return mode; },
    get chunks() { return chunks; },
    getDiagnostics() {
      return {
        mode, version: BUILD,
        player: { x: player.x, z: player.z, speed: player.speed, heading: player.heading },
        chunks: [...chunks.keys()], trafficActive: traffic.filter((t) => t.active).length,
        policeActive, policeVisible: policeMesh.visible, busted,
      };
    },
  };
}
boot();
animate();
