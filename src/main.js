import * as THREE from 'three';
import { mulberry32, terrainHeight, districtAt, ROAD_SPACING, CHUNK_SIZE, chunkOrigin, hash2 } from './rng.js';
import { VEHICLES, getVehicle } from './vehicles.js';
import { createVehicleState, stepVehicle, SURFACES, speedKmh, speedMph } from './physics.js';
import { loadSave, persistSave, profileAssists, DEFAULT_SETTINGS, bankProgress } from './save.js';
import { InputState, bindTouchButtons, sanitizeCalibration, KEYMAP_ACTIONS, sanitizeKeymap, rebindPrimary, keyLabel } from './input.js';
import { GameAudio, interiorForCamera } from './audio.js';
import { mapCockpitInstruments } from './cockpit.js';
import { nodeAtWorld, nodeToWorld, planGridRoute, buildLaneRoute, chooseRouteGoal, headingBetween, districtTrafficWeightAt, advanceRouteFollower, signalHeadPlacements, signalLampPlacements, signalLampStates, signalStateAt } from './traffic.js';
import { lodPlan, tierBudget } from './traffic/lod.js';
import { createPatrolCar, stepPatrol, patrolSpawnOk } from './traffic/police.js';
import { createPursuitState, stepPursuit } from './traffic/pursuit.js';
import { resolveHudWidgets, hudWithPreset, hudWithWidgetToggle, HUD_PRESET_ORDER, HUD_PRESETS } from './hudPresets.js';
import { distToRamps, rampArcs, RAMP_HALF_WIDTH, HIGHWAY_SPACING, RAMP_RADIUS } from './interchanges.js';
import { bridgePlan, bridgeDeckHeight } from './bridges.js';
import { postfxPlan, createPostFX } from './postfx.js';
import { thermalVisualState } from './thermalVisuals.js';
import { dirtStep, dirtTint, dirtRoughness, surfaceKeyOf } from './dirtVisuals.js';
import { makeBenchmarkProfile, addBenchmarkProfile, removeBenchmarkProfile, applyProfileTier, formatProfileLine } from './benchmarkProfiles.js';
import { impactDamageStep, damageTint } from './damage.js';

const BUILD = '0.2.11-rc.1';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- settings ----------
let settings = loadSave();
const save = () => persistSave(settings);
const input = new InputState(); input.attach(window); input.setCalibration(settings.inputCalibration); input.setKeymap(settings.keymap);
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
    ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
    ctx.globalAlpha = Math.random() * aMax;
    ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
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
    ctx.fillStyle = Math.random() < 0.22 ? '#bfe0f2' : '#39424d';
    ctx.fillRect(x, y, 14, 16);
  }
}, 1, 1);
const buildingGlowTex = canvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, s, s);
  for (let y = 10; y < s - 14; y += 26) for (let x = 8; x < s - 12; x += 24) {
    if (Math.random() < 0.3) { ctx.fillStyle = Math.random() < 0.7 ? '#ffb45e' : '#bfe0ff'; ctx.fillRect(x, y, 14, 16); }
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
  building: new THREE.MeshStandardMaterial({ map: buildingTex, emissiveMap: buildingGlowTex, emissive: 0xffc98a, emissiveIntensity: 0, roughness: 0.85 }),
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
// Tree parts are instanced with their origin at ground level: shift trunk to
// stand on y=0 and lift the canopy so it sits above the trunk (previously
// both were centred on y=0 and half-buried).
GEO.trunk.translate(0, 1.1, 0);
GEO.foliage.translate(0, 4.0, 0);

// ---------- terrain / roads ----------
// Elevation regimes per road class (task 3.2.3.2, #69): interstates follow a
// long-wavelength, gentler profile (scale 0.0045, amplitude x0.75); ordinary
// grid roads follow the rolling base terrain (scale 0.012). Pure function of
// (line, coordinate, seed) so renderer and physics agree.
function roadCenterElevation(a, line, seed) {
  if (isHighwayLine(line)) return terrainHeight(a, line, seed, 0.0045) * 0.75;
  return terrainHeight(a, line, seed, 0.012);
}
// Bridge deck height at a point on a road corridor, or null (task 2.2.2.2).
// Only the road line itself is lifted onto the deck; terrain beside and
// under the bridge stays natural.
function bridgeDeckAt(x, z) {
  const rx = Math.round(x / ROAD_SPACING) * ROAD_SPACING;
  const rz = Math.round(z / ROAD_SPACING) * ROAD_SPACING;
  const hw = x - rx, hz = z - rz;
  const onV = Math.abs(hw) < 9 && Math.abs(hw) <= Math.abs(hz);
  const onH = Math.abs(hz) < 9 && Math.abs(hz) < Math.abs(hw);
  if (!onV && !onH) return null;
  return onV
    ? bridgeDeckHeight('z', rx, z, settings.seed)
    : bridgeDeckHeight('x', rz, x, settings.seed);
}
function groundHeight(x, z) {
  const base = terrainHeight(x, z, settings.seed);
  // Bridge decks (task 2.2.2.2): physics and ground mesh follow the
  // elevated deck surface where a bridge carries the road.
  const deck = bridgeDeckAt(x, z);
  if (deck !== null) return deck;
  // Flatten toward nearest grid-road centreline height.
  const rx = Math.round(x / ROAD_SPACING) * ROAD_SPACING;
  const rz = Math.round(z / ROAD_SPACING) * ROAD_SPACING;
  const dx = Math.abs(x - rx), dz = Math.abs(z - rz);
  const dLine = Math.min(dx, dz);
  if (dLine < 16) {
    const onX = dz < dx; // closer to a horizontal road (varies with z)
    const rh = onX ? roadCenterElevation(x, rz, settings.seed) : roadCenterElevation(z, rx, settings.seed);
    const t = clamp(dLine / 16, 0, 1);
    return lerp(rh, base, t * t);
  }
  return base;
}
function isHighwayLine(v) { return Math.abs(((v % 720) + 720) % 720) < 1; }
function roadHalfWidthAt(x, z) {
  const rx = Math.round(x / ROAD_SPACING) * ROAD_SPACING;
  const rz = Math.round(z / ROAD_SPACING) * ROAD_SPACING;
  const hw = x - rx, hz = z - rz;
  const onV = Math.abs(hw) < 9 && Math.abs(hw) <= Math.abs(hz);
  const onH = Math.abs(hz) < 9 && Math.abs(hz) < Math.abs(hw);
  if (!onV && !onH) return 0;
  const line = onV ? rx : rz;
  return isHighwayLine(line) ? 10.5 : 5.6;
}
function surfaceAt(x, z) {
  const wet = settings.weather === 'rain' || settings.weather === 'storm';
  const hw = roadHalfWidthAt(x, z);
  if (hw > 0) return wet ? SURFACES.wet : SURFACES.asphalt;
  // Interchange ramps (task 2.2.3.1): curved connectors are drivable asphalt.
  if (distToRamps(x, z) <= RAMP_HALF_WIDTH) return wet ? SURFACES.wet : SURFACES.asphalt;
  const rx = Math.round(x / ROAD_SPACING) * ROAD_SPACING;
  const rz = Math.round(z / ROAD_SPACING) * ROAD_SPACING;
  if (Math.min(Math.abs(x - rx), Math.abs(z - rz)) < hw + 3) return SURFACES.gravel;
  const d = districtAt(x, z, settings.seed);
  if (d === 'desert') return SURFACES.desert;
  return SURFACES.grass;
}
function distToRoad(x, z) {
  const rx = Math.round(x / ROAD_SPACING) * ROAD_SPACING;
  const rz = Math.round(z / ROAD_SPACING) * ROAD_SPACING;
  // Include interchange ramps so prop scatter keeps clear of them too.
  return Math.min(Math.abs(x - rx), Math.abs(z - rz), distToRamps(x, z));
}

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
  const step = 15, hw = isHighwayLine(line) ? 10.5 : 5.6;
  const verts = [], uvs = [], idx = [];
  let vi = 0;
  for (let d = from; d <= to + step; d += step) {
    const c = Math.min(d, to);
    const cx = vertical ? line : c, cz = vertical ? c : line;
    const y = groundHeight(cx, cz) + 0.07;
    if (vertical) { verts.push(cx - hw, groundHeight(cx - hw, cz) + 0.07, cz, cx + hw, groundHeight(cx + hw, cz) + 0.07, cz); }
    else { verts.push(cx, groundHeight(cx, cz - hw) + 0.07, cz - hw, cx, groundHeight(cx, cz + hw) + 0.07, cz + hw); }
    uvs.push(0, c / 14, 1, c / 14);
    if (vi > 0) { const a = vi * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    vi++;
    if (c >= to) break;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, MAT.road);
  mesh.receiveShadow = true;
  group.add(mesh);
  return g;
}

// Curved interchange ramp ribbon (task 2.2.3.1): terrain-conforming strip
// along a ramp arc, same material/UV scheme as straight road strips.
function buildRampStrip(group, arc) {
  const pts = arc.points;
  const verts = [], uvs = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)];
    const [px, pz] = pts[Math.max(i - 1, 0)];
    let dx = nx - px, dz = nz - pz;
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const ox2 = -dz * RAMP_HALF_WIDTH, oz2 = dx * RAMP_HALF_WIDTH;
    verts.push(x - ox2, groundHeight(x - ox2, z - oz2) + 0.07, z - oz2,
               x + ox2, groundHeight(x + ox2, z + oz2) + 0.07, z + oz2);
    uvs.push(0, i * 0.5, 1, i * 0.5);
    if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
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

  // Interchange ramps (task 2.2.3.1): at highway x highway crossings
  // (720 m lattice). Each ramp is owned by the chunk containing its
  // centroid, so arcs never duplicate across chunk borders.
  {
    const iMin = Math.floor((ox - RAMP_RADIUS) / HIGHWAY_SPACING) - 1, iMax = Math.ceil((ox + CHUNK_SIZE + RAMP_RADIUS) / HIGHWAY_SPACING) + 1;
    const jMin = Math.floor((oz - RAMP_RADIUS) / HIGHWAY_SPACING) - 1, jMax = Math.ceil((oz + CHUNK_SIZE + RAMP_RADIUS) / HIGHWAY_SPACING) + 1;
    for (let ii = iMin; ii <= iMax; ii++) for (let jj = jMin; jj <= jMax; jj++) {
      const ccx = ii * HIGHWAY_SPACING, ccz = jj * HIGHWAY_SPACING;
      for (const arc of rampArcs(ccx, ccz)) {
        const [mx, mz] = arc.centroid;
        if (mx >= ox && mx < ox + CHUNK_SIZE && mz >= oz && mz < oz + CHUNK_SIZE) {
          disposables.push(buildRampStrip(group, arc));
        }
      }
    }
  }

  // Bridges and tunnels (task 2.2.2.2): piers under bridge decks and
  // portal slabs at tunnel entrances. A structure segment is owned by the
  // chunk containing its midpoint so nothing duplicates across chunk seams.
  const piers = [], portals = [];
  for (const lx of [ox, ox + ROAD_SPACING]) {
    for (let k = Math.floor((oz - 90) / ROAD_SPACING) - 1; k <= Math.floor((oz + CHUNK_SIZE + 90) / ROAD_SPACING) + 1; k++) {
      const plan = bridgePlan('z', lx, k, settings.seed);
      if (!plan || !plan.kind) continue;
      const aMid = k * ROAD_SPACING + ROAD_SPACING * 0.5;
      if (aMid < oz || aMid >= oz + CHUNK_SIZE) continue;
      if (plan.kind === 'bridge') {
        const hw = roadHalfWidthAt(lx, aMid) || 5.6;
        for (const off of [-(hw + 1.6), hw + 1.6]) {
          for (const a of [aMid - 30, aMid, aMid + 30]) {
            const py = groundHeight(lx + off, a);
            const ph = plan.deckY - py;
            if (ph > 1) piers.push(mat4(lx + off, py + ph / 2, a, 0, 1.2, ph, 1.2));
          }
        }
      } else {
        const hw = roadHalfWidthAt(lx, k * ROAD_SPACING) || 5.6;
        for (const a of [k * ROAD_SPACING, k * ROAD_SPACING + ROAD_SPACING]) {
          const py = groundHeight(lx, a);
          portals.push(mat4(lx, py + 2.4, a, 0, hw * 2, 4.4, 1.4));
        }
      }
    }
  }
  for (const lz of [oz, oz + ROAD_SPACING]) {
    for (let k = Math.floor((ox - 90) / ROAD_SPACING) - 1; k <= Math.floor((ox + CHUNK_SIZE + 90) / ROAD_SPACING) + 1; k++) {
      const plan = bridgePlan('x', lz, k, settings.seed);
      if (!plan || !plan.kind) continue;
      const aMid = k * ROAD_SPACING + ROAD_SPACING * 0.5;
      if (aMid < ox || aMid >= ox + CHUNK_SIZE) continue;
      if (plan.kind === 'bridge') {
        const hw = roadHalfWidthAt(aMid, lz) || 5.6;
        for (const off of [-(hw + 1.6), hw + 1.6]) {
          for (const a of [aMid - 30, aMid, aMid + 30]) {
            const py = groundHeight(a, lz + off);
            const ph = plan.deckY - py;
            if (ph > 1) piers.push(mat4(a, py + ph / 2, lz + off, 0, 1.2, 1.2, ph));
          }
        }
      } else {
        const hw = roadHalfWidthAt(k * ROAD_SPACING, lz) || 5.6;
        for (const a of [k * ROAD_SPACING, k * ROAD_SPACING + ROAD_SPACING]) {
          const py = groundHeight(a, lz);
          portals.push(mat4(a, py + 2.4, lz, 0, 1.4, 4.4, hw * 2));
        }
      }
    }
  }

  const buildings = [], houses = [], roofs = [], trees = [], pines = [], poles = [], lamps = [], rocks = [], barriers = [];
  const bColors = [];
  const pushBuilding = (x, z, w, h, d, matArr, colorArr, mat) => {
    const y = groundHeight(x, z);
    matArr.push(mat4(x, y + h / 2 - 0.3, z, (rng() - 0.5) * 0.03, w, h, d));
    if (colorArr) colorArr.push(new THREE.Color(colorArr.length && rng() < 0.3 ? 0x9aa3ad : 0xffffff).multiplyScalar(0.85 + rng() * 0.3));
    colliders.push({ x, z, r: Math.max(w, d) * 0.58 });
  };
  const scatterPos = (minRoadDist) => {
    for (let t = 0; t < 24; t++) {
      const x = ox + rng() * CHUNK_SIZE, z = oz + rng() * CHUNK_SIZE;
      if (distToRoad(x, z) > minRoadDist) return [x, z];
    }
    return [ox + 30, oz + 30];
  };

  if (district === 'city') {
    const n = Math.round(16 * qualityFactor.bld);
    for (let i = 0; i < n; i++) {
      const [x, z] = scatterPos(13);
      const h = 14 + rng() * 52 * (1 - Math.min(1, Math.hypot(x, z) / 2600));
      pushBuilding(x, z, 10 + rng() * 14, h, 10 + rng() * 14, buildings, bColors);
    }
  } else if (district === 'suburban' || district === 'smalltown') {
    const n = Math.round((district === 'suburban' ? 13 : 8) * qualityFactor.bld);
    for (let i = 0; i < n; i++) {
      const [x, z] = scatterPos(10);
      const w = 6 + rng() * 3, d = 5 + rng() * 3, h = 3 + rng() * 1.6;
      pushBuilding(x, z, w, h, d, houses, null);
      roofs.push(mat4(x, groundHeight(x, z) + h + 0.9, z, rng() * Math.PI, w + 1.2, 1.5, d + 1.2, 0, 0.6));
      if (rng() < 0.6) { const [tx, tz] = scatterPos(8); trees.push(mat4(tx, groundHeight(tx, tz), tz, rng() * 6.3, 1, 0.8 + rng() * 0.6, 1)); colliders.push({ x: tx, z: tz, r: 0.7 }); }
    }
    if (district === 'smalltown') { const [x, z] = scatterPos(14); pushBuilding(x, z, 12, 7, 9, buildings, bColors); }
  } else if (district === 'rural') {
    for (let i = 0; i < 3; i++) {
      const [x, z] = scatterPos(14);
      pushBuilding(x, z, 7 + rng() * 4, 4 + rng() * 2, 6 + rng() * 4, houses, null);
      if (rng() < 0.5) { const [sx, sz] = scatterPos(15); pushesilo(sx, sz); }
    }
    const n = Math.round(10 * qualityFactor.veg);
    for (let i = 0; i < n; i++) { const [x, z] = scatterPos(7); trees.push(mat4(x, groundHeight(x, z), z, rng() * 6.3, 1, 0.9 + rng() * 0.7, 1)); colliders.push({ x, z, r: 0.7 }); }
    function pushesilo(x, z) { houses.push(mat4(x, groundHeight(x, z) + 3.4, z, 0, 2.6, 7.5, 2.6)); colliders.push({ x, z, r: 1.8 }); }
  } else if (district === 'desert') {
    for (let i = 0; i < 2; i++) { const [x, z] = scatterPos(14); pushBuilding(x, z, 5 + rng() * 3, 3 + rng() * 2, 5, houses, null); }
    for (let i = 0; i < Math.round(6 * qualityFactor.veg); i++) { const [x, z] = scatterPos(8); rocks.push(mat4(x, groundHeight(x, z) + 0.3, z, rng() * 6.3, 0.8 + rng(), 0.7 + rng() * 0.8, 0.8 + rng())); colliders.push({ x, z, r: 1.2 }); }
  } else if (district === 'forest') {
    const n = Math.round(46 * qualityFactor.veg);
    for (let i = 0; i < n; i++) {
      const [x, z] = scatterPos(7);
      (rng() < 0.55 ? pines : trees).push(mat4(x, groundHeight(x, z), z, rng() * 6.3, 0.9 + rng() * 0.7, 0.9 + rng() * 0.9, 0.9 + rng() * 0.7));
      colliders.push({ x, z, r: 0.8 });
    }
  } else { // mountain
    for (let i = 0; i < Math.round(16 * qualityFactor.veg); i++) { const [x, z] = scatterPos(7); rocks.push(mat4(x, groundHeight(x, z) + 0.4, z, rng() * 6.3, 1 + rng() * 2.4, 0.8 + rng() * 1.6, 1 + rng() * 2)); colliders.push({ x, z, r: 1.8 }); }
    for (let i = 0; i < Math.round(12 * qualityFactor.veg); i++) { const [x, z] = scatterPos(8); pines.push(mat4(x, groundHeight(x, z), z, rng() * 6.3, 1, 1 + rng() * 0.6, 1)); colliders.push({ x, z, r: 0.8 }); }
  }

  // Roadside poles + lamps + highway barriers
  for (let d = 30; d < CHUNK_SIZE; d += 45) {
    for (const lx of [ox, ox + ROAD_SPACING]) {
      const x = lx + 8.2, z = oz + d;
      poles.push(mat4(x, groundHeight(x, z) + 3.2, z, 0, 1, 1, 1));
      lamps.push(mat4(x - 1.1, groundHeight(x, z) + 6.2, z, 0, 0.55, 0.4, 0.9));
      if (isHighwayLine(lx)) barriers.push(mat4(lx, groundHeight(lx, z) + 0.55, z, 0, 0.5, 1.0, 6));
      const z2 = oz + d, x2 = ox + d;
      poles.push(mat4(x2, groundHeight(x2, lz2(z2)) + 3.2, lz2(z2) + 8.2, 0, 1, 1, 1));
    }
  }
  function lz2(v) { return oz + Math.round((v - oz) / ROAD_SPACING) * ROAD_SPACING; }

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
  addInst(GEO.box, MAT.barrier, piers);
  addInst(GEO.box, MAT.barrier, portals);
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
  return { group, colliders, disposables, signals };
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
  // Exterior trim/details (cheap boxes, shared materials per car)
  const trim = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.6, metalness: 0.3 });
  const addBox = (mat, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(GEO.box, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  addBox(trim, W * 0.98, 0.22, 0.18, 0, 0.42, L * 0.52);            // front bumper
  addBox(trim, W * 0.98, 0.22, 0.18, 0, 0.42, -L * 0.52);           // rear bumper
  addBox(trim, W * 0.55, 0.16, 0.05, 0, 0.32 + bodyH * 0.62, L * 0.585); // grille
  addBox(new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 }), 0.44, 0.11, 0.02, 0, 0.55, -L * 0.515); // plate
  for (const sx of [-1, 1]) addBox(paint, 0.16, 0.09, 0.05, sx * (W * 0.5 + 0.06), cab.position.y + 0.02, L * 0.16); // mirrors
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10), MAT.hub);
  exhaust.rotation.x = Math.PI / 2; exhaust.position.set(W * 0.3, 0.28, -L * 0.53); g.add(exhaust);
  if (spec.id === 'supercar-rwd' || spec.id === 'hot-hatch') {      // rear wing
    for (const sx of [-1, 1]) addBox(trim, 0.06, 0.24, 0.06, sx * W * 0.32, 0.32 + bodyH + 0.12, -L * 0.46);
    addBox(accent, W * 0.85, 0.05, 0.26, 0, 0.32 + bodyH + 0.28, -L * 0.47);
  }
  if (spec.id === 'muscle-rwd') addBox(accent, W * 0.28, 0.09, L * 0.18, 0, 0.32 + bodyH + 0.04, L * 0.34); // hood scoop
  if (spec.id === 'patrol-suv') for (const sx of [-1, 1]) addBox(trim, 0.06, 0.05, L * 0.3, sx * W * 0.3, cab.position.y + spec.height * 0.28, cab.position.z); // roof rails

  // Lights
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x444444, emissive: 0xffe9b0, emissiveIntensity: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2a2a, emissiveIntensity: 0.6 });
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(GEO.box, lampMat); hl.scale.set(W * 0.22, 0.14, 0.06); hl.position.set(sx * W * 0.32, 0.32 + bodyH * 0.7, L * 0.585); g.add(hl);
    const tl = new THREE.Mesh(GEO.box, tailMat); tl.scale.set(W * 0.22, 0.12, 0.06); tl.position.set(sx * W * 0.32, 0.32 + bodyH * 0.72, -L * 0.505); g.add(tl);
  }
  g.userData.lampMat = lampMat; g.userData.tailMat = tailMat;
  if (opts.player) g.userData.paintMat = paint; // dirt tint target (3.2.2.3)
  // Wheels
  const wheels = [];
  const wb = L * 0.58, track = W * 0.5;
  for (const [wz, front] of [[wb / 2, true], [-wb / 2, false]]) {
    for (const sx of [-1, 1]) {
      const steerG = new THREE.Group(); steerG.position.set(sx * track, spec.wheelRadius, wz);
      const spin = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.24, 18), MAT.tyre);
      tyre.rotation.z = Math.PI / 2; tyre.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(spec.wheelRadius * 0.55, spec.wheelRadius * 0.55, 0.26, 10), MAT.hub);
      hub.rotation.z = Math.PI / 2;
      spin.add(tyre, hub);
      // Brake discs (task 3.2.2.2): player/police only, one shared
      // material per car so glow costs a single emissive update.
      if (opts.player || opts.police) {
        if (!g.userData.discMat) {
          g.userData.discMat = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.65, roughness: 0.45, emissive: 0x000000, emissiveIntensity: 1 });
        }
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(spec.wheelRadius * 0.62, spec.wheelRadius * 0.62, 0.05, 14), g.userData.discMat);
        disc.rotation.z = Math.PI / 2;
        spin.add(disc);
      }
      steerG.add(spin); g.add(steerG);
      wheels.push({ steerG, spin, front });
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
    g.userData.cockpit = buildCockpit(spec);
    g.add(g.userData.cockpit.group);
  }
  return g;
}

// ---------- cockpit (hood camera) ----------
// Shell scaled from the car spec; instruments driven by mapCockpitInstruments
// (src/cockpit.js, PR #336) from real physics state. Visible only in hood cam.
function buildCockpit(spec) {
  const L = spec.length, W = spec.width;
  const group = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.9 });
  const faceMat = new THREE.MeshBasicMaterial({ color: 0x10151c });
  const add = (geo, mat, sx, sy, sz, x, y, z, rx = 0) => {
    const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.x = rx; group.add(m); return m;
  };
  add(GEO.box, dashMat, W * 0.92, 0.3, 0.38, 0, 0.78, L * 0.30);                    // dash
  add(GEO.box, dashMat, W * 0.36, 0.17, 0.1, -W * 0.16, 0.97, L * 0.24, -0.35);     // cluster hood
  const gaugeGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.03, 20);
  const mkNeedle = (x, color) => {
    const face = new THREE.Mesh(gaugeGeo, faceMat);
    face.rotation.x = Math.PI / 2; face.position.set(x, 0.99, L * 0.22); group.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 24), MAT.hub);
    rim.position.set(x, 0.99, L * 0.22 - 0.016); group.add(rim);
    const pivot = new THREE.Group(); pivot.position.set(x, 0.99, L * 0.22 - 0.028); group.add(pivot);
    const needleGeo = new THREE.BoxGeometry(0.014, 0.075, 0.008); needleGeo.translate(0, 0.032, 0);
    pivot.add(new THREE.Mesh(needleGeo, new THREE.MeshBasicMaterial({ color })));
    return pivot;
  };
  const speedNeedle = mkNeedle(-W * 0.16 - 0.11, 0xf2f5f7);
  const rpmNeedle = mkNeedle(-W * 0.16 + 0.11, 0xff5533);
  const warnRed = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2222, emissiveIntensity: 0.06 });
  const warnAmber = new THREE.MeshStandardMaterial({ color: 0x221a00, emissive: 0xffa020, emissiveIntensity: 0.06 });
  add(GEO.box, warnRed, 0.055, 0.032, 0.012, -W * 0.16 + 0.19, 0.99, L * 0.22 - 0.02);
  add(GEO.box, warnAmber, 0.055, 0.032, 0.012, -W * 0.16 + 0.19, 0.93, L * 0.22 - 0.02);
  // Steering wheel (tilt group -> spin group so spokes show rotation)
  const wheelTilt = new THREE.Group(); wheelTilt.position.set(-W * 0.17, 0.95, L * 0.17); wheelTilt.rotation.x = 0.45; group.add(wheelTilt);
  const wheelSpin = new THREE.Group(); wheelTilt.add(wheelSpin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.022, 10, 28), dashMat); wheelSpin.add(rim);
  const spokeH = new THREE.Mesh(GEO.box, dashMat); spokeH.scale.set(0.34, 0.035, 0.02); wheelSpin.add(spokeH);
  const spokeV = new THREE.Mesh(GEO.box, dashMat); spokeV.scale.set(0.035, 0.18, 0.02); spokeV.position.y = -0.09; wheelSpin.add(spokeV);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), dashMat);
  column.rotation.x = 1.15; column.position.set(-W * 0.17, 0.87, L * 0.215); group.add(column);
  // A-pillars + rear-view mirror
  for (const sx of [-1, 1]) add(GEO.box, dashMat, 0.05, 0.8, 0.05, sx * W * 0.43, 1.15, L * 0.10, 0.35);
  add(GEO.box, MAT.hub, 0.26, 0.09, 0.03, 0, 1.3, L * 0.12, 0.2);
  group.visible = false;
  return { group, speedNeedle, rpmNeedle, wheelSpin, warnRed, warnAmber };
}
function syncCockpit(spec, state, steerVis) {
  const c = playerMesh.userData.cockpit;
  if (!c || !c.group.visible) return;
  const inst = mapCockpitInstruments({
    speedMps: Math.abs(state.speed), rpm: state.rpm, gear: state.gear,
    redlineRpm: spec.redlineRpm, maxRpm: Math.round(spec.redlineRpm * 1.15), brake: state.brake,
  });
  c.speedNeedle.rotation.z = -inst.speedNeedleRad;
  c.rpmNeedle.rotation.z = -inst.rpmNeedleRad;
  c.wheelSpin.rotation.z = -(steerVis || 0) * 1.6;
  c.warnRed.emissiveIntensity = inst.redline ? 3 : 0.06;
  c.warnAmber.emissiveIntensity = inst.brakeOn ? 2.2 : 0.06;
}
function syncCarMesh(mesh, spec, state, steerVis) {
  mesh.position.set(state.x, groundHeight(state.x, state.z) + 0.02, state.z);
  mesh.rotation.set(0, state.heading, 0);
  // Body pitch/roll: suspension travel state when present (player/police
  // physics), falling back to the older lean proxy for traffic followers.
  const hasSusp = Array.isArray(state.suspTravel);
  const pitchSquat = -((state.throttle || 0) * 0.012) + (state.brake || 0) * 0.02;
  const pitch = clamp(pitchSquat + (hasSusp ? (state.suspPitch || 0) * 0.7 : ((state.axleLoadR ?? 0.5) - (state.axleLoadF ?? 0.5)) * 0.05), -0.08, 0.10);
  mesh.rotation.x = pitch;
  const rollLean = clamp((state.yawRate || 0) * -state.speed * 0.0016, -0.05, 0.05);
  mesh.rotation.z = clamp(rollLean + (hasSusp ? (state.suspRoll || 0) * 0.7 : 0), -0.09, 0.09);
  (mesh.userData.wheels || []).forEach((w, wi) => {
    w.spin.rotation.x = state.wheelSpin || 0;
    if (w.front) w.steerG.rotation.y = (steerVis || 0) * 0.5;
    if (hasSusp) w.steerG.position.y = spec.wheelRadius + ((state.suspTravel[wi] ?? 0.07) - 0.07) * 0.7;
  });
  // Thermal visuals (task 3.2.2.2): brake-disc glow + tyre deformation
  // from physics state. Player/police meshes only (discs exist there);
  // traffic meshes have no discMat and states without travel keep
  // unit scales, so this is a no-op for them.
  if (mesh.userData.discMat || hasSusp) {
    const tv = thermalVisualState(state, Math.abs(state.speed || 0));
    if (mesh.userData.discMat) {
      const [r, gch, b] = tv.glowRGB;
      mesh.userData.discMat.emissive.setRGB(r, gch, b);
      mesh.userData.discMat.emissiveIntensity = tv.glow * 2.4;
    }
    if (hasSusp) {
      (mesh.userData.wheels || []).forEach((w, wi) => {
        const d = tv.deform[wi] || { scaleY: 1, scaleXZ: 1 };
        w.steerG.scale.set(d.scaleXZ, d.scaleY, 1);
      });
    }
  }
  // Dirt layering (task 3.2.2.3) + damage darkening (task 4.10.2.1):
  // player paint tints dusty-brown/roughens with dirt, then darkens
  // toward bent-dark steel with impact damage. Player mesh only.
  if (mesh.userData.paintMat) {
    const c = spec.color;
    const base = [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
    const [r, gch, b] = damageTint(playerDamage, dirtTint(playerDirt, base));
    mesh.userData.paintMat.color.setRGB(r, gch, b);
    mesh.userData.paintMat.roughness = dirtRoughness(playerDirt, 0.32);
  }
}

// ---------- player ----------
let playerDirt = 0; // surface dirt level 0..1 (task 3.2.2.3, dirt part only)
let playerDamage = 0; // impact damage 0..1 (task 4.10.2.1; garage repairs)
let playerSpec = getVehicle(settings.vehicleId);
let player = createVehicleState(playerSpec);
let playerMesh = buildCarMesh(playerSpec, { player: true });
scene.add(playerMesh);
const SPAWN = { x: 3.1, z: 30 };
// Lifetime progress banking (task 8.2.2.1): fold session metres into the
// saved totals at safe points so reloads/swaps never lose or double-count.
let bankedDistanceM = 0;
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
  busted = false; policeActive = false; Object.assign(pursuit, createPursuitState());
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
  // LOD (task 5.1.4.1): skip spawn acceptance beyond the tier's far cutoff —
  // the plan would cull the agent immediately anyway.
  const farCutoff = tierBudget(lodTier()).farDistance;
  if (rng() > acceptP || Math.hypot(startWorld.x - px, startWorld.z - pz) > farCutoff) {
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
function stepTraffic(t, dt, px, pz, dec) {
  if (!t.active) {
    if (t.mesh.visible) t.mesh.visible = false;
    t.cooldown = Math.max(0, (t.cooldown || 0) - dt);
    if (t.cooldown <= 0) respawnTraffic(t, px, pz, false);
    return;
  }
  // LOD (task 5.1.4.1): culled agents are not simulated; reduced-fidelity
  // agents skip lane-change/per-corner work and update on their slot only.
  if (dec && dec.detail === 2) {
    if (t.mesh.visible) t.mesh.visible = false;
    if (Math.hypot(t.x - px, t.z - pz) > 620) respawnTraffic(t, px, pz, false);
    return;
  }
  if (dec && dec.detail === 1 && !dec.shouldUpdate) return; // wait for this agent's update slot
  if (!t.route?.length || t.waypointIndex >= t.route.length) { respawnTraffic(t, px, pz, false); return; }

  // Slow for a player vehicle immediately nearby; full collision response is
  // handled in the main loop. Route following itself lives in traffic.js.
  const obstacleSlow = Math.hypot(player.x - t.x, player.z - t.z) < 16;
  const signalDistrict = districtAt(t.x, t.z, settings.seed);
  const signalsEnabled = signalDistrict === 'city' || signalDistrict === 'suburban' || signalDistrict === 'smalltown';
  if (advanceRouteFollower(t, dt, { obstacleSlow, signalsEnabled, signalSeed: settings.seed, signalTimeSec: simTimeSec, agents: traffic, yieldUnsignalized: true, lodDetail: dec ? dec.detail : 0 }) !== 'driving') { respawnTraffic(t, px, pz, false); return; }

  t.wheelSpin += (t.speed / t.spec.wheelRadius) * dt;
  const st = { x: t.x, z: t.z, heading: t.heading, wheelSpin: t.wheelSpin, speed: t.speed, throttle: 0.3, brake: 0, yawRate: 0 };
  syncCarMesh(t.mesh, t.spec, st, 0);
  if (Math.hypot(t.x - px, t.z - pz) > 620) respawnTraffic(t, px, pz, false);
}

// ---------- police patrols (task 5.2.1.1, WRL-0046/0047) ----------
// Ambient law-enforcement cruisers that route on the road graph and drive
// like ordinary traffic (policy in src/traffic/police.js). The pursuit
// car below (task 5.2.2.1) is a separate, single activated unit.
const PATROL_MAX = 2;
const patrols = [];
function makePatrolCar(i) {
  const mesh = buildCarMesh(policeSpec, { police: true });
  mesh.visible = false; scene.add(mesh);
  const p = {
    id: 100000 + i, // distinct id space from traffic (LOD decision map key)
    kind: 'police', spec: policeSpec, mesh, x: 0, z: 0, speed: 10, targetSpeed: 12,
    rng: mulberry32(4242 + i * 131), spawnSerial: 0, cooldown: 0,
    route: [], routeNodes: [], waypointIndex: 0,
    active: false, heading: 0, wheelSpin: 0,
  };
  patrols.push(p); return p;
}
function respawnPatrol(p, px, pz, initial) {
  p.spawnSerial++;
  const seed = (settings.seed ^ Math.imul(p.id + 1, 0x9e3779b9) ^ Math.imul(p.spawnSerial, 0x85ebca6b)) >>> 0;
  const rng = mulberry32(seed);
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
  const densityWeight = districtTrafficWeightAt(startWorld.x, startWorld.z, settings.seed);
  const acceptP = clamp(densityWeight * (0.25 + settings.trafficDensity * 0.95), 0.02, 1);
  const farCutoff = tierBudget(lodTier()).farDistance;
  if (!patrolSpawnOk(rng, acceptP) || Math.hypot(startWorld.x - px, startWorld.z - pz) > farCutoff) {
    p.active = false; p.mesh.visible = false; p.route = []; p.routeNodes = []; p.waypointIndex = 0;
    p.cooldown = 3 + rng() * 4;
    return false;
  }
  const goal = chooseRouteGoal(startNode, rng);
  const car = createPatrolCar(p.id, rng, startNode, goal, { targetSpeed: 10 + rng() * 5 });
  p.route = car.route; p.routeNodes = car.routeNodes; p.waypointIndex = car.waypointIndex;
  p.x = car.x; p.z = car.z; p.heading = car.heading;
  p.speed = car.speed; p.targetSpeed = car.targetSpeed;
  p.active = true; p.mesh.visible = true;
  return true;
}
function stepPatrolCar(p, dt, px, pz, dec) {
  if (!p.active) {
    if (p.mesh.visible) p.mesh.visible = false;
    p.cooldown = Math.max(0, (p.cooldown || 0) - dt);
    if (p.cooldown <= 0) respawnPatrol(p, px, pz, false);
    return;
  }
  // LOD (task 5.1.4.1): culled patrols are not simulated; reduced patrols
  // update on their slot only.
  if (dec && dec.detail === 2) {
    if (p.mesh.visible) p.mesh.visible = false;
    if (Math.hypot(p.x - px, p.z - pz) > 620) respawnPatrol(p, px, pz, false);
    return;
  }
  if (dec && dec.detail === 1 && !dec.shouldUpdate) return;
  if (!p.route?.length || p.waypointIndex >= p.route.length) { respawnPatrol(p, px, pz, false); return; }

  const obstacleSlow = Math.hypot(player.x - p.x, player.z - p.z) < 16;
  const signalDistrict = districtAt(p.x, p.z, settings.seed);
  const signalsEnabled = signalDistrict === 'city' || signalDistrict === 'suburban' || signalDistrict === 'smalltown';
  if (stepPatrol(p, dt, { obstacleSlow, signalsEnabled, signalSeed: settings.seed, signalTimeSec: simTimeSec, agents: traffic, yieldUnsignalized: true, lodDetail: dec ? dec.detail : 0 }) !== 'driving') { respawnPatrol(p, px, pz, false); return; }

  p.wheelSpin += (p.speed / p.spec.wheelRadius) * dt;
  const st = { x: p.x, z: p.z, heading: p.heading, wheelSpin: p.wheelSpin, speed: p.speed, throttle: 0.3, brake: 0, yawRate: 0 };
  syncCarMesh(p.mesh, p.spec, st, 0);
  if (Math.hypot(p.x - px, p.z - pz) > 620) respawnPatrol(p, px, pz, false);
}

// ---------- police (pursuit, task 5.2.2.1) ----------
// Termination/engagement decisions live in the DOM-free state machine
// (src/traffic/pursuit.js); this section owns movement + rendering only.
let policeActive = false, busted = false;
const policeSpec = getVehicle('patrol-suv');
const policeState = createVehicleState(policeSpec);
let policeMesh = buildCarMesh(policeSpec, { police: true });
policeMesh.visible = false; scene.add(policeMesh);
const pursuit = createPursuitState();
function activatePolice() {
  policeActive = true;
  policeState.x = player.x - Math.sin(player.heading) * 55;
  policeState.z = player.z - Math.cos(player.heading) * 55;
  policeState.heading = player.heading; policeState.speed = Math.min(24, Math.abs(player.speed));
  policeMesh.visible = true;
  toast('🚨 Police pursuit — slow down and stop to pull over… or outrun them');
}
function deactivatePolice() {
  policeMesh.visible = false;
  policeActive = false;
}
// Map pursuit state-machine transitions onto the world/HUD.
function handlePursuitTransitions(before, st) {
  // v1: alerting and engagement are simultaneous — spawn the interceptor
  // when the machine leaves 'inactive' for alerted/pursuit.
  if ((st.stage === 'alerted' || st.stage === 'pursuit') && !policeMesh.visible) activatePolice();
  if (st.stage === 'busted' && !busted) {
    busted = true;
    $('hudBusted').style.display = '';
    toast('Busted! Press R or resume → restart drive.');
    audio.thud(0.6);
    deactivatePolice();
  }
  if (st.stage === 'escaped') {
    deactivatePolice();
    toast('🚔 Lost the pursuit — take it easy for a while');
  }
  if (st.stage === 'inactive' && (before === 'busted' || before === 'escaped')) {
    busted = false;
    $('hudBusted').style.display = 'none';
  }
}
function stepPolice(dt, inputForPlayer) {
  if (!policeMesh.visible) return;
  const dx = player.x - policeState.x, dz = player.z - policeState.z;
  const dist = Math.hypot(dx, dz);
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
}

// ---------- weather / rain ----------
const RAIN_N = 1600;
const rainGeo = new THREE.BufferGeometry();
{
  const arr = new Float32Array(RAIN_N * 3);
  for (let i = 0; i < RAIN_N; i++) { arr[i * 3] = (Math.random() - 0.5) * 90; arr[i * 3 + 1] = Math.random() * 45; arr[i * 3 + 2] = (Math.random() - 0.5) * 90; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
}
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xaac4dd, size: 0.55, transparent: true, opacity: 0.55 }));
rain.visible = false; rain.frustumCulled = false;
scene.add(rain);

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
// Post-processing chain (task 5.5.2.1): built from the quality tier plan.
let postfx = null;
let postfxForced = null; // null = follow quality tier; true/false = profiling override
function applyPostFX() {
  if (postfx) { postfx.dispose(); postfx = null; }
  const plan = postfxPlan(postfxForced === null ? appliedQuality : (postfxForced ? 'high' : 'low'));
  if (!plan.enabled) return;
  const s = renderer.getSize(new THREE.Vector2());
  postfx = createPostFX(renderer, scene, camera, plan, [s.x, s.y]);
}
function setPostFX(on) {
  postfxForced = on === null ? null : Boolean(on);
  applyPostFX();
}
function renderFrame() {
  if (postfx) postfx.render();
  else renderer.render(scene, camera);
}
// LOD tier for traffic (task 5.1.4.1): map the render quality preset to the
// traffic LOD budget. 'auto' resolves through appliedQuality at runtime.
const LOD_TIER_FOR_QUALITY = { low: 'low', medium: 'medium', high: 'high' };
function lodTier() { return LOD_TIER_FOR_QUALITY[appliedQuality] || 'high'; }
let lodFrame = 0;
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
  // Rebuild the post-processing chain for the new tier (task 5.5.2.1)
  applyPostFX();
}

// ---------- UI wiring ----------
function fmtClock(h) { const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; }
// ---------- HUD presets (task 7.1.1.1, issue #261) ----------
let hudWidgets = resolveHudWidgets(null);
function applyHud() {
  hudWidgets = resolveHudWidgets(settings.hud);
  const w = hudWidgets;
  const set = (id, on) => { const el = $(id); if (el) el.style.display = on ? '' : 'none'; };
  set('speedo', w.speedo);
  set('minimapWrap', w.minimap);
  set('hudTop', w.topInfo);
  set('helpbar', w.helpbar);
  set('racePanel', w.race);
  set('debugPanel', w.debug);
  set('perf', w.perf && settings.showPerf);
  document.querySelectorAll('#presetBar button').forEach((b) => {
    b.classList.toggle('active', b.dataset.hudpreset === (settings.hud?.preset || 'casual'));
  });
  syncHudUI();
}
function syncHudUI() {
  const sel = $('set-hudpreset'); if (sel) sel.value = settings.hud?.preset || 'casual';
  const w = resolveHudWidgets(settings.hud);
  document.querySelectorAll('.hud-widget').forEach((cb) => { cb.checked = !!w[cb.dataset.widget]; });
}
function setHudPreset(name, announce = true) {
  settings.hud = hudWithPreset(settings.hud, name);
  if (settings.hud.preset === 'performance' || settings.hud.preset === 'debugging') settings.showPerf = true;
  applyHud(); save();
  if (announce) toast('HUD preset: ' + (HUD_PRESETS[settings.hud.preset]?.label || settings.hud.preset));
}
document.querySelectorAll('#presetBar button').forEach((b) => {
  b.addEventListener('click', () => setHudPreset(b.dataset.hudpreset));
});
// Primary key rebinding (task 7.3.1 / key remapping v1): rows built from DOM,
// capture mode intercepts the next keydown while rebinding (Esc cancels).
let rebindingAction = null;
function keyLabelList(codes) { return (codes || []).map(keyLabel).join(' / '); }
function renderKeymap() {
  const host = $('keymapRows');
  if (!host) return;
  host.textContent = '';
  const map = sanitizeKeymap(settings.keymap);
  for (const { id, label } of KEYMAP_ACTIONS) {
    const row = document.createElement('div');
    row.className = 'row';
    const name = document.createElement('span');
    name.className = 'mono';
    name.style.cssText = 'font-size:13px;min-width:110px';
    name.textContent = label;
    const keys = document.createElement('span');
    keys.className = 'mono';
    keys.style.cssText = 'font-size:13px;color:var(--dim);min-width:120px';
    keys.textContent = keyLabelList(map[id]);
    const btn = document.createElement('button');
    btn.className = 'btn small';
    btn.textContent = rebindingAction === id ? 'Press a key…' : 'Rebind';
    btn.dataset.action = id;
    row.append(name, keys, btn);
    host.appendChild(row);
  }
}
$('keymapRows')?.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  rebindingAction = rebindingAction === btn.dataset.action ? null : btn.dataset.action;
  renderKeymap();
  if (rebindingAction) toast('Rebind: press a key for ' + (KEYMAP_ACTIONS.find(a => a.id === rebindingAction)?.label || rebindingAction) + ' (Esc cancels)');
});
$('btn-keymap-reset')?.addEventListener('click', () => {
  settings.keymap = sanitizeKeymap(null);
  input.setKeymap(settings.keymap);
  rebindingAction = null;
  save(); renderKeymap();
  toast('Key bindings reset to defaults.');
});
addEventListener('keydown', (e) => {
  if (!rebindingAction) return;
  e.preventDefault(); e.stopPropagation();
  const action = rebindingAction;
  if (e.code !== 'Escape') {
    settings.keymap = rebindPrimary(action, e.code, settings.keymap);
    input.setKeymap(settings.keymap);
    save();
    toast(`${KEYMAP_ACTIONS.find(a => a.id === action)?.label || action} → ${keyLabel(e.code)}`);
  } else {
    toast('Rebind cancelled.');
  }
  rebindingAction = null;
  renderKeymap();
}, true); // capture phase, so the driving handler never sees it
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
  $('mainMeta').textContent = `Vehicle: ${getVehicle(settings.vehicleId).name} · Seed ${settings.seed} · ${settings.simProfile} · ${settings.quality}`;
  $('mainMeta').textContent += ` · renderer: WebGL · dpr ${Math.min(devicePixelRatio || 1, 2)}`;
  if ((settings.progress?.drives || 0) > 0) $('mainMeta').textContent += ` · Lifetime: ${settings.progress.distanceMi.toFixed(1)} mi · top ${Math.round(settings.progress.topSpeedMph)} mph · ${settings.progress.drives} drives`;
  renderBenchmarkProfiles();
  renderKeymap();
}

// Saved benchmark profiles (task 8.3.2.1): list + Apply/Delete. Built with
// DOM textContent (labels are user data — never innerHTML).
function renderBenchmarkProfiles() {
  const host = $('benchProfiles');
  if (!host) return;
  host.textContent = '';
  const list = settings.benchmarkProfiles || [];
  if (!list.length) return;
  const title = document.createElement('div');
  title.className = 'mono';
  title.style.cssText = 'font-size:12.5px;color:var(--dim);margin-top:8px';
  title.textContent = 'Saved benchmark profiles:';
  host.appendChild(title);
  for (const p of list) {
    const row = document.createElement('div');
    row.className = 'row';
    const txt = document.createElement('span');
    txt.className = 'mono';
    txt.style.cssText = 'font-size:12.5px;color:var(--dim)';
    txt.textContent = formatProfileLine(p);
    const applyBtn = document.createElement('button');
    applyBtn.className = 'btn small'; applyBtn.textContent = 'Apply';
    applyBtn.dataset.action = 'apply'; applyBtn.dataset.id = p.id;
    const delBtn = document.createElement('button');
    delBtn.className = 'btn small danger'; delBtn.textContent = 'Delete';
    delBtn.dataset.action = 'delete'; delBtn.dataset.id = p.id;
    row.append(txt, applyBtn, delBtn);
    host.appendChild(row);
  }
}
$('benchProfiles').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const id = btn.dataset.id;
  if (btn.dataset.action === 'delete') {
    settings.benchmarkProfiles = removeBenchmarkProfile(settings.benchmarkProfiles, id);
    save(); renderBenchmarkProfiles();
    toast('Benchmark profile deleted.');
  } else if (btn.dataset.action === 'apply') {
    const p = (settings.benchmarkProfiles || []).find(x => x.id === id);
    if (!p) return;
    const tier = applyProfileTier(p);
    settings.quality = tier;
    $('set-quality').value = tier;
    applyQuality(tier);
    save();
    toast(`Applied benchmark profile: ${tier} quality.`);
  }
});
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
  audio.setMuted(settings.muted); audio.setVolume(settings.volume);
  $('trafficVal').textContent = Math.round(settings.trafficDensity * 100) + '%';
  $('timeVal').textContent = fmtClock(settings.timeOfDay);
  save();
}
for (const id of ['set-seed','set-profile','set-abs','set-tcs','set-manual','set-units','set-camera','set-traffic','set-quality','set-targetfps','set-time','set-weather','set-showperf','set-mute','set-volume','set-cal-steer-dz','set-cal-steer-expo','set-cal-pedal-dz','set-cal-pedal-expo']) {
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
$('set-hudpreset')?.addEventListener('change', (e) => { setHudPreset(e.target.value, false); });
document.querySelectorAll('.hud-widget').forEach((cb) => {
  cb.addEventListener('change', () => {
    settings.hud = hudWithWidgetToggle(settings.hud, cb.dataset.widget, cb.checked);
    if (cb.dataset.widget === 'perf') settings.showPerf = cb.checked || settings.showPerf;
    applyHud(); save();
  });
});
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
  // Police patrol pool (task 5.2.1.1): a couple of ambient cruisers.
  while (patrols.length < PATROL_MAX) makePatrolCar(patrols.length);
  patrols.forEach((p) => { if (!p.active) respawnPatrol(p, player.x, player.z, true); });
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
  settings = { ...DEFAULT_SETTINGS, assists: { ...DEFAULT_SETTINGS.assists }, progress: { ...DEFAULT_SETTINGS.progress }, inputCalibration: { ...DEFAULT_SETTINGS.inputCalibration } };
  input.setCalibration(settings.inputCalibration);
  setVehicle(settings.vehicleId); syncSettingsUI(); toast('Save reset to defaults.');
});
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
    let rec = base.q;
    if (base.fps < settings.targetFps * 0.8) rec = base.q === 'high' ? 'medium' : 'low';
    else if (base.fps > settings.targetFps * 1.5 && base.q === 'low') rec = 'medium';
    out.textContent = `Measured ${base.q}: ${base.ms.toFixed(2)} ms/frame (${base.fps.toFixed(1)} FPS render-only, ${renderer.info.render.calls} calls last frame). Recommended: ${rec} for ${settings.targetFps} FPS target. ${settings.quality === 'auto' ? 'Auto mode is on — it applies this adaptively.' : 'Apply manually in Quality.'}`;
    // Persist as a saved benchmark profile (task 8.3.2.1).
    const profile = makeBenchmarkProfile({
      tier: rec, msPerFrame: base.ms, fps: base.fps, targetFps: settings.targetFps,
      calls: renderer.info.render.calls, at: Date.now(),
      deviceLabel: `${navigator.platform || 'unknown device'}`.slice(0, 24),
    });
    if (profile) {
      settings.benchmarkProfiles = addBenchmarkProfile(settings.benchmarkProfiles, profile);
      save(); renderBenchmarkProfiles();
      out.textContent += ' Saved as a benchmark profile below.';
    }
    if (settings.quality === prev) applyQuality(rec === base.q ? base.q : rec);
  });
}

function renderGarage() {
  // Garage repairs impact damage (task 4.10.2.1 repair rule).
  if (playerDamage > 0) { playerDamage = 0; toast('Damage repaired in the garage.'); }
  const list = $('vehicleList'); list.innerHTML = '';
  for (const v of VEHICLES) {
    const div = document.createElement('div');
    div.className = 'vehicle' + (v.id === settings.vehicleId ? ' sel' : '');
    const hex = '#' + v.color.toString(16).padStart(6, '0');
    div.innerHTML = `<h3><span class="swatch" style="background:${hex}"></span>${v.name}</h3>
      <p>${v.category} · ${v.drivetrain} · ${v.mass} kg · ~${v.powerKw} kW (gameplay) · ${v.gears.length}-speed auto${settings.manualShift ? '/manual' : ''}</p>
      <p>${v.note} Confidence ${v.confidence}.</p>`;
    div.addEventListener('click', () => { setVehicle(v.id); renderGarage(); syncSettingsUI(); });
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
      if (busted) { resetPlayer(); toast('Restarted drive.'); }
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
}
function cycleCamera() {
  const order = ['chase', 'hood', 'cinematic'];
  settings.camera = order[(order.indexOf(settings.camera) + 1) % 3];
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
  MAT.building.emissiveIntensity = night * 1.5;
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
  const parts = [];
  const prof = profileAssists(settings.simProfile);
  if (settings.assists.abs || prof.abs) parts.push('ABS');
  if (settings.assists.tcs || prof.tcs) parts.push('TCS');
  $('hudAssists').textContent = parts.join(' ') || 'no assists';
  $('hudCtrl').textContent = lastPad ? 'PAD' : ('ontouchstart' in window ? 'TOUCH' : 'KB');
  $('hudPolice').style.display = policeActive && policeMesh.visible ? '' : 'none';
  if (hudWidgets.race) {
    const topTxt = settings.units === 'mph' ? speedMph(player.topSpeedSeen).toFixed(0) + ' mph' : speedKmh(player.topSpeedSeen).toFixed(0) + ' km/h';
    $('racePanel').textContent =
      `TELEMETRY\nSESSION ${(player.distance * 0.000621371).toFixed(2)} mi · TOP ${topTxt}\n` +
      `BRAKE ${Math.round((player.brakeTemp || 0) * 100)}% · SLIP ${(player.slip || 0).toFixed(2)} · DMG ${Math.round(playerDamage * 100)}%\n` +
      `LOAD F ${Math.round((player.axleLoadF || 0.5) * 100)}% R ${Math.round((player.axleLoadR || 0.5) * 100)}%\n` +
      `TYRE ${Math.round((player.tyreTemp || 0) * 100)}% GRIP ${Math.round((player.tyreGripFactor || 1) * 100)}% WEAR ${Math.round((player.tyreWear || 0) * 100)}% · COOL ${Math.round((player.coolantTemp || 0) * 100)}%\n` +
      `STEER ${(player.steering || 0).toFixed(2)} · YAW ${(player.yawRate || 0).toFixed(2)} rad/s`;
  }
  if (hudWidgets.debug) {
    const activeTraffic = traffic.filter(t => t.active).length;
    $('debugPanel').textContent =
      `DEBUG\nPOS ${player.x.toFixed(0)}, ${player.z.toFixed(0)} · HDG ${(player.heading * 57.2958).toFixed(0)}°\n` +
      `${player.speed.toFixed(1)} m/s · ${Math.round(player.rpm)} rpm · gear ${gearLabel}\n` +
      `SEED ${settings.seed} · CHUNK ${Math.floor(player.x / CHUNK_SIZE)},${Math.floor(player.z / CHUNK_SIZE)} · ${districtAt(player.x, player.z, settings.seed)}\n` +
      `RENDER ${renderer.info.render.calls} calls · ${(renderer.info.render.triangles || 0).toLocaleString()} tris\n` +
      `AI traffic ${activeTraffic} · police ${policeMesh.visible ? 'active' : 'idle'}\n` +
      `SURFACE ${surf.label} · preset ${settings.hud?.preset || 'casual'}`;
  }
  if (hudWidgets.perf && settings.showPerf) {
    const p = $('perf'); p.style.display = 'block';
    p.textContent = `${fps.toFixed(0)} FPS · ${frameMs.toFixed(1)} ms · ${renderer.info.render.calls} calls · ${renderer.info.render.triangles.toLocaleString()} tris · ${appliedQuality}${settings.quality === 'auto' ? ' (auto)' : ''}`;
  } else $('perf').style.display = 'none';
  if (hudWidgets.minimap) drawMinimap();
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
  // Frames up to 0.25 s are fully simulated so the car keeps real-time speed on slow machines.
  const rawDt = Math.min(0.25, clock.getDelta());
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
    // Dirt accumulation (task 3.2.2.3): offroad surfaces dirty the paint,
    // asphalt/rain clean it. Damage deferred — no collision impulses yet.
    playerDirt = dirtStep(playerDirt, surfaceKeyOf(surf), Math.abs(player.speed), rawDt,
      settings.weather === 'rain' || settings.weather === 'storm');
    // Per-wheel ground heights for the suspension model (task 4.2.2.1):
    // relative to chassis-centre ground so bumps compress individual wheels.
    const wbP = Math.max(2.2, playerSpec.length * 0.58), trP = playerSpec.width * 0.5;
    const fxP = Math.sin(player.heading), fzP = Math.cos(player.heading);
    const rxP = Math.cos(player.heading), rzP = -Math.sin(player.heading);
    const gCentre = groundHeight(player.x, player.z);
    const wheelGround = [[wbP / 2, -trP], [wbP / 2, trP], [-wbP / 2, -trP], [-wbP / 2, trP]].map(([ax, lat]) =>
      groundHeight(player.x + fxP * ax + rxP * lat, player.z + fzP * ax + rzP * lat) - gCentre);
    // stability assist: damp yawRate influence by trimming steering at speed
    // At least 4 substeps per frame; more when frames are long so each substep stays <= 1/240 s.
    const sub = Math.max(4, Math.ceil(rawDt * 240 - 1e-9));
    for (let i = 0; i < sub; i++) {
      // PHY-RDS: grade of the road under the car along its heading
      const gr = (groundHeight(player.x + Math.sin(player.heading) * 2.5, player.z + Math.cos(player.heading) * 2.5)
                - groundHeight(player.x - Math.sin(player.heading) * 2.5, player.z - Math.cos(player.heading) * 2.5)) / 5;
      stepVehicle(player, playerSpec, inp, rawDt / sub, surf, assists, { ground: wheelGround, damage: playerDamage, grade: gr });
      if (prof.stability && settings.assists) { /* modelled via steer smoothing in physics */ }
    }
    // Collisions (buildings/trees)
    const cols = nearbyColliders(player.x, player.z);
    for (const c of cols) {
      const dx = player.x - c.x, dz = player.z - c.z;
      const rr = c.r + 1.15, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        player.x = c.x + dx / d * rr; player.z = c.z + dz / d * rr;
        if (Math.abs(player.speed) > 3) { audio.thud(clamp(Math.abs(player.speed) / 40, 0.15, 0.7)); input.setRumble(lastPad, clamp(Math.abs(player.speed) / 35, 0, 1)); }
        playerDamage = impactDamageStep(playerDamage, Math.abs(player.speed)); // pre-damp impact speed (4.10.2.1)
        player.speed *= 0.35;
      }
    }
    // Traffic collision (gentle) — ordinary traffic and police cruisers
    for (const t of [...traffic, ...patrols]) {
      if (!t.active) continue;
      const dx = player.x - t.x, dz = player.z - t.z, d2 = dx * dx + dz * dz;
      if (d2 < 20 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        player.x = t.x + dx / d * 4.6; player.z = t.z + dz / d * 4.6;
        playerDamage = impactDamageStep(playerDamage, Math.abs(player.speed)); // pre-damp impact speed (4.10.2.1)
        player.speed *= 0.55; t.speed *= 0.4;
        if (Math.abs(player.speed) > 4) audio.thud(0.4);
      }
    }
    syncCarMesh(playerMesh, playerSpec, player, inp.steer);
    // traffic + police patrols (LOD plan covers both pools; patrol ids live
    // in a distinct id space so the per-vehicle decision map stays unambiguous)
    const lod = lodPlan([...traffic, ...patrols], player.x, player.z, lodTier(), lodFrame++);
    const lodById = new Map(lod.decisions.map((d) => [d.vehicle.id, d]));
    for (const t of traffic) stepTraffic(t, rawDt, player.x, player.z, lodById.get(t.id));
    for (const p of patrols) stepPatrolCar(p, rawDt, player.x, player.z, lodById.get(p.id));
    // speeding enforcement + pursuit state machine (task 5.2.2.1)
    const district = districtAt(player.x, player.z, settings.seed);
    const policeDist = policeMesh.visible ? Math.hypot(player.x - policeState.x, player.z - policeState.z) : null;
    const before = pursuit.stage;
    stepPursuit(pursuit, { playerSpeed: Math.abs(player.speed), district, policeDistance: policeDist }, rawDt);
    handlePursuitTransitions(before, pursuit);
    if (policeMesh.visible) stepPolice(rawDt, inp);
    audio.update({ rpm: player.rpm, load: inp.throttle, speed: player.speed, baseHz: playerSpec.engineSoundBase, offroad: surf === SURFACES.grass || surf === SURFACES.desert ? Math.abs(player.speed) * 0.01 : 0, raining: settings.weather === 'rain' || settings.weather === 'storm', interior: interiorForCamera(settings.camera) });
    bankTimer += rawDt; if (bankTimer > 5) { bankTimer = 0; bankProgressNow(); }
    ensureChunks(player.x, player.z);
  } else {
    // idle world life for menu background
    const lodIdle = lodPlan([...traffic, ...patrols], player.x, player.z, lodTier(), lodFrame++);
    const lodIdleById = new Map(lodIdle.decisions.map((d) => [d.vehicle.id, d]));
    for (const t of traffic) stepTraffic(t, rawDt, player.x, player.z, lodIdleById.get(t.id));
    for (const p of patrols) stepPatrolCar(p, rawDt, player.x, player.z, lodIdleById.get(p.id));
    syncCarMesh(playerMesh, playerSpec, player, 0);
    if (audio.engineGain && mode !== 'driving') audio.engineGain.gain.value = mode === 'paused' ? 0 : (audio.engineGain.gain.value || 0);
  }

  updateEnvironment(driving ? rawDt : rawDt * 0.1);

  // Camera
  if (mode === 'driving' || mode === 'paused') {
    if (playerMesh.userData.cockpit) playerMesh.userData.cockpit.group.visible = settings.camera === 'hood';
    if (settings.camera === 'hood') {
      const fwd = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
      camera.position.copy(playerMesh.position).add(fwd.clone().multiplyScalar(playerSpec.length * 0.18)).add(new THREE.Vector3(0, 1.12, 0));
      camera.lookAt(camera.position.clone().add(fwd.multiplyScalar(10)));
      camera.fov = lerp(camera.fov, 66 + Math.abs(player.speed) * 0.12, 0.05); camera.updateProjectionMatrix();
      syncCockpit(playerSpec, player, player.steering);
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
  renderFrame();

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
  if (postfx) { const s = renderer.getSize(new THREE.Vector2()); postfx.setSize(s.x, s.y); }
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
  // Ambient police cruisers for the menu backdrop (task 5.2.1.1)
  while (patrols.length < PATROL_MAX) makePatrolCar(patrols.length);
  patrols.forEach(p => respawnPatrol(p, player.x, player.z, true));
  log('Ready. Procedural world live — highways, city, desert & forest streaming around you.');
  $('btn-enter').disabled = false;
  syncSettingsUI(); renderGarage(); applyHud();
  setMode('boot'); show('scr-boot');
  window.__driveAmerica = { version: BUILD, settings, player, THREE, renderer, scene, setPostFX };
}
boot();
animate();
