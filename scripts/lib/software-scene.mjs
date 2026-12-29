/**
 * Deterministic, DOM-free software preview renderer.
 *
 * This is intentionally a small preview renderer, not a second WebGL renderer.
 * It consumes the same world, traffic, and VehicleDynamics state as the game,
 * then draws a painter-sorted scene into the dependency-free Framebuffer.
 */
import { Framebuffer } from './framebuffer.mjs';
import { createDefaultSettings, SIM_PROFILES, WEATHER_MODES } from '../../src/core/config.js';
import { mulberry32 } from '../../src/core/prng.js';
import { getVehicleById } from '../../src/physics/vehicles.js';
import { VehicleDynamics } from '../../src/physics/dynamics.js';
import { TrafficManager } from '../../src/world/traffic.js';
import { WorldGenerator } from '../../src/world/world-gen.js';

const NEAR_PLANE = 0.25;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, scalar) => [a[0] * scalar, a[1] * scalar, a[2] * scalar];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
function normalize(v) {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length > 1e-9 ? mul(v, 1 / length) : [0, 0, 0];
}
function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
function rgb(color, multiplier = 1) {
  return color.map((component) => Math.round(clamp(component * multiplier, 0, 1) * 255));
}
function shade(color, multiplier) {
  return color.map((component) => clamp(component * multiplier, 0, 1));
}

/** Create a repeatable driving state using the actual runtime simulation modules. */
export function createPreviewState(options = {}) {
  const settings = {
    ...createDefaultSettings(),
    ...(options.settings || {}),
  };
  if (options.seed !== undefined) settings.seed = options.seed;
  if (options.vehicleId !== undefined) settings.vehicleId = options.vehicleId;
  if (options.weather !== undefined) settings.weather = options.weather;
  if (options.cameraMode !== undefined) settings.cameraMode = options.cameraMode;

  const world = new WorldGenerator(settings.seed);
  const player = new VehicleDynamics(getVehicleById(settings.vehicleId));
  const traffic = new TrafficManager(world, settings.seed, options.trafficCount ?? 16);
  const weather = WEATHER_MODES[settings.weather] || WEATHER_MODES.clear;
  const profile = SIM_PROFILES[settings.simProfile] || SIM_PROFILES.assisted;
  const startZ = options.startZ ?? 100;
  const laneOffset = options.laneOffset ?? 2.2;
  const targetSpeed = options.targetSpeed ?? 32;
  const simulationSeconds = options.simulationSeconds ?? 6;
  const fixedDt = 1 / 120;
  const steps = Math.max(0, Math.round(simulationSeconds / fixedDt));

  player.reset(
    world.getRoadCenterX(startZ) + laneOffset,
    world.getRoadElevation(startZ),
    startZ,
    Math.atan2(world.getRoadTangentX(startZ), 1),
  );

  for (let step = 0; step < steps; step++) {
    const center = world.getRoadCenterX(player.z);
    const tangent = world.getRoadTangentX(player.z);
    const desiredYaw = Math.atan2(tangent, 1) + clamp((center + laneOffset - player.x) * 0.025, -0.18, 0.18);
    const steer = clamp(wrapAngle(desiredYaw - player.yaw) * 2.8, -1, 1);
    const controls = {
      throttle: player.vz < targetSpeed ? 0.85 : 0.15,
      brake: player.vz > targetSpeed + 5 ? 0.25 : 0,
      steer,
      handbrake: false,
    };
    player.step(fixedDt, controls, world, settings, weather.grip, profile.gripMult);
    const speedMph = Math.abs(player.vz) * 2.23694;
    traffic.update(fixedDt, player.z, speedMph, player.x);
    traffic.resolvePlayerCollisions(player);
  }

  if (![player.x, player.y, player.z, player.vx, player.vz, player.yaw, player.rpm].every(Number.isFinite)) {
    throw new Error('Preview simulation produced a non-finite vehicle state');
  }

  return {
    world,
    player,
    traffic,
    settings,
    weather,
    profile,
    simulationSeconds: steps * fixedDt,
    simulationSteps: steps,
  };
}

function createCamera(state, width, height) {
  const player = state.player;
  const sinY = Math.sin(player.yaw);
  const cosY = Math.cos(player.yaw);
  const mode = state.settings.cameraMode || 'chase';
  let eye;
  let target;
  if (mode === 'hood') {
    eye = [player.x + sinY * 0.9, player.y + 1.35, player.z + cosY * 0.9];
    target = [player.x + sinY * 24, player.y + 1.15, player.z + cosY * 24];
  } else if (mode === 'far') {
    eye = [player.x - sinY * 12.2, player.y + 4.7, player.z - cosY * 12.2];
    target = [player.x + sinY * 12, player.y + 1.4, player.z + cosY * 12];
  } else {
    eye = [player.x - sinY * 7.8, player.y + 3.0, player.z - cosY * 7.8];
    target = [player.x + sinY * 12, player.y + 1.2, player.z + cosY * 12];
  }
  const forward = normalize(sub(target, eye));
  const right = normalize(cross([0, 1, 0], forward));
  const up = normalize(cross(forward, right));
  const speedMph = Math.abs(player.vz) * 2.23694;
  const fovDeg = Math.min(78, 60 + speedMph * 0.12);
  const focal = (height * 0.5) / Math.tan((fovDeg * Math.PI) / 360);
  return { eye, forward, right, up, focal, width, height, mode };
}

function toCamera(point, camera) {
  const relative = sub(point, camera.eye);
  return [dot(relative, camera.right), dot(relative, camera.up), dot(relative, camera.forward)];
}

function clipNearPlane(points) {
  const output = [];
  for (let i = 0; i < points.length; i++) {
    const current = points[i];
    const next = points[(i + 1) % points.length];
    const currentInside = current[2] >= NEAR_PLANE;
    const nextInside = next[2] >= NEAR_PLANE;
    if (currentInside) output.push(current);
    if (currentInside !== nextInside) {
      const t = (NEAR_PLANE - current[2]) / (next[2] - current[2]);
      output.push([
        current[0] + (next[0] - current[0]) * t,
        current[1] + (next[1] - current[1]) * t,
        NEAR_PLANE,
      ]);
    }
  }
  return output;
}

function projectFace(face, camera) {
  const clipped = clipNearPlane(face.points.map((point) => toCamera(point, camera)));
  if (clipped.length < 3) return null;
  const points = clipped.map((point) => [
    camera.width * 0.5 + (point[0] * camera.focal) / point[2],
    camera.height * 0.5 - (point[1] * camera.focal) / point[2],
    point[2],
  ]);
  if (points.some((point) => !point.every(Number.isFinite))) return null;
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  if (Math.max(...xs) < 0 || Math.min(...xs) > camera.width - 1 || Math.max(...ys) < 0 || Math.min(...ys) > camera.height - 1) {
    return null;
  }
  return {
    ...face,
    points,
    depth: clipped.reduce((sum, point) => sum + point[2], 0) / clipped.length,
  };
}

function drawFaces(fb, faces, camera, weather) {
  const projected = faces.map((face) => projectFace(face, camera)).filter(Boolean);
  projected.sort((a, b) => b.depth - a.depth);
  const skyTop = rgb(weather.skyTop);
  const skyBot = rgb(weather.skyBot);
  const fogColor = skyBot.map((value, index) => value * 0.82 + skyTop[index] * 0.18);
  for (const face of projected) {
    if (face.shadow) {
      // The projected ellipse is clipped by the polygon scanlines. Alpha is
      // zero at r=1 and strongest at the contact centre, with no fog/lighting.
      const xs = face.points.map((point) => point[0]);
      const ys = face.points.map((point) => point[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) * 0.5;
      const cy = (Math.min(...ys) + Math.max(...ys)) * 0.5;
      const rx = Math.max(1, (Math.max(...xs) - Math.min(...xs)) * 0.5);
      const ry = Math.max(1, (Math.max(...ys) - Math.min(...ys)) * 0.5);
      fb.polygon(face.points, face.color, face.alpha, (x, y) => {
        const radius = Math.hypot((x - cx) / rx, (y - cy) / ry);
        return radius >= 1 ? 0 : face.alpha * (1 - radius) * (1 - radius);
      });
      continue;
    }

    let color = face.color;
    if (weather.fogDensity > 0 && face.depth > 0) {
      const fog = clamp(1 - Math.exp(-Math.pow(face.depth * weather.fogDensity, 1.38)), 0, 0.92);
      color = face.color.map((value, index) => value + (fogColor[index] - value) * fog);
    }
    fb.polygon(face.points, color, face.alpha);
  }
}

function quad(points, color, alpha = 255) {
  return { points, color, alpha };
}

function addBox(target, cx, cy, cz, sx, sy, sz, yaw, color, options = {}) {
  const { pitch = 0, roll = 0, alpha = 255 } = options;
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const xform = (lx, ly, lz) => {
    const x1 = lx * cr - ly * sr;
    const y1 = lx * sr + ly * cr;
    const z1 = lz;
    const y2 = y1 * cp - z1 * sp;
    const z2 = y1 * sp + z1 * cp;
    return [cx + x1 * cyaw + z2 * syaw, cy + y2, cz - x1 * syaw + z2 * cyaw];
  };
  const p = [
    xform(-hx, -hy, -hz), xform(hx, -hy, -hz), xform(hx, hy, -hz), xform(-hx, hy, -hz),
    xform(-hx, -hy, hz), xform(hx, -hy, hz), xform(hx, hy, hz), xform(-hx, hy, hz),
  ];
  const faces = [
    [p[3], p[2], p[6], p[7]],
    [p[0], p[4], p[5], p[1]],
    [p[4], p[7], p[6], p[5]],
    [p[0], p[1], p[2], p[3]],
    [p[1], p[5], p[6], p[2]],
    [p[0], p[3], p[7], p[4]],
  ];
  const packedColor = rgb(color);
  for (const points of faces) target.push(quad(points, packedColor, alpha));
}

function addShadow(markings, vehicle, width, length) {
  const yaw = vehicle.yaw || 0;
  const forward = [Math.sin(yaw), 0, Math.cos(yaw)];
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const center = [vehicle.x, vehicle.y + 0.035, vehicle.z];
  const hw = width * 0.58;
  const hl = length * 0.56;
  const point = (forwardAmount, rightAmount) => add(center, add(mul(forward, forwardAmount), mul(right, rightAmount)));
  const points = [];
  const segments = 24;
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(point(Math.cos(angle) * hl, Math.sin(angle) * hw));
  }
  markings.push({ points, color: [5, 8, 12], alpha: 140, shadow: true });
}

function addVehicle(objects, markings, vehicle, spec, isPlayer, cameraMode) {
  if (isPlayer && cameraMode === 'hood') return;
  const width = spec.widthM || spec.width || 1.9;
  const length = spec.lengthM || spec.length || 4.6;
  const height = spec.heightM || spec.height || 1.38;
  const yaw = vehicle.yaw || 0;
  const color = spec.color || [0.4, 0.45, 0.52];
  const x = vehicle.x;
  const y = vehicle.y;
  const z = vehicle.z;
  addShadow(markings, vehicle, width, length);

  const pitch = isPlayer ? vehicle.bodyPitch || 0 : 0;
  const roll = isPlayer ? vehicle.bodyRoll || 0 : 0;
  addBox(objects, x, y + 0.56, z, width, height * 0.44, length, yaw, color, { pitch, roll });
  addBox(
    objects,
    x + Math.sin(yaw) * length * 0.47,
    y + 0.34,
    z + Math.cos(yaw) * length * 0.47,
    width * 0.96, 0.14, 0.35, yaw, [0.09, 0.1, 0.12], { pitch, roll },
  );
  addBox(
    objects,
    x - Math.sin(yaw) * 0.25,
    y + 0.56 + height * 0.36,
    z - Math.cos(yaw) * 0.25,
    width * 0.84, height * 0.38, length * 0.52, yaw, shade(color, 0.88), { pitch, roll },
  );
  addBox(
    objects,
    x - Math.sin(yaw) * 0.25,
    y + 0.56 + height * 0.37,
    z - Math.cos(yaw) * 0.25,
    width * 0.86, height * 0.21, length * 0.54, yaw, [0.1, 0.15, 0.22], { pitch, roll },
  );

  const wheelOffsets = [
    [-width * 0.48, length * 0.31, vehicle.steerAngle || 0],
    [width * 0.48, length * 0.31, vehicle.steerAngle || 0],
    [-width * 0.48, -length * 0.31, 0],
    [width * 0.48, -length * 0.31, 0],
  ];
  for (const [ox, oz, wheelSteer] of wheelOffsets) {
    const wx = x + ox * Math.cos(yaw) + oz * Math.sin(yaw);
    const wz = z - ox * Math.sin(yaw) + oz * Math.cos(yaw);
    addBox(objects, wx, y + 0.34, wz, 0.31, 0.66, 0.66, yaw + wheelSteer, [0.08, 0.08, 0.09]);
    if (isPlayer) addBox(objects, wx, y + 0.34, wz, 0.34, 0.36, 0.36, yaw + wheelSteer, [0.68, 0.7, 0.74]);
  }

  const headlight = [1.0, 0.96, 0.8];
  const taillight = vehicle.braking ? [1.0, 0.08, 0.06] : [0.58, 0.07, 0.06];
  for (const side of [-1, 1]) {
    const hx = x + side * width * 0.34 * Math.cos(yaw) + length * 0.505 * Math.sin(yaw);
    const hz = z - side * width * 0.34 * Math.sin(yaw) + length * 0.505 * Math.cos(yaw);
    addBox(objects, hx, y + 0.6, hz, 0.38, 0.16, 0.08, yaw, headlight);
    const tx = x + side * width * 0.34 * Math.cos(yaw) - length * 0.505 * Math.sin(yaw);
    const tz = z - side * width * 0.34 * Math.sin(yaw) - length * 0.505 * Math.cos(yaw);
    addBox(objects, tx, y + 0.62, tz, 0.42, 0.16, 0.08, yaw, taillight);
  }

  if (vehicle.isPolice) {
    const flash = Math.sin(2 * 14) > 0;
    addBox(objects, x - Math.sin(yaw) * 0.15, y + 0.56 + height * 0.6, z - Math.cos(yaw) * 0.15, width * 0.56, 0.14, 0.24, yaw, [0.15, 0.15, 0.18]);
    addBox(objects, x - Math.cos(yaw) * 0.26 - Math.sin(yaw) * 0.15, y + 0.56 + height * 0.63, z + Math.sin(yaw) * 0.26 - Math.cos(yaw) * 0.15, 0.28, 0.14, 0.22, yaw, flash ? [1, 0.1, 0.1] : [0.3, 0.05, 0.05]);
    addBox(objects, x + Math.cos(yaw) * 0.26 - Math.sin(yaw) * 0.15, y + 0.56 + height * 0.63, z - Math.sin(yaw) * 0.26 - Math.cos(yaw) * 0.15, 0.28, 0.14, 0.22, yaw, !flash ? [0.12, 0.42, 1] : [0.05, 0.1, 0.3]);
  }
}

function biomeGroundColor(biome) {
  if (biome === 'desert') return [0.74, 0.61, 0.42];
  if (biome === 'mountain') return [0.3, 0.39, 0.28];
  return [0.27, 0.46, 0.22];
}

function addProp(objects, prop, isNight) {
  const scale = prop.scale || 1;
  const yaw = prop.yaw || 0;
  if (prop.type === 'pole') {
    addBox(objects, prop.x, prop.y + 3.5, prop.z, 0.18, 7, 0.18, 0, [0.42, 0.44, 0.48]);
    addBox(objects, prop.x, prop.y + 7, prop.z, 1.1, 0.18, 0.36, 0, isNight ? [1, 0.92, 0.68] : [0.72, 0.7, 0.62]);
  } else if (prop.type === 'tree') {
    addBox(objects, prop.x, prop.y + 1.6 * scale, prop.z, 0.55 * scale, 3.2 * scale, 0.55 * scale, yaw, [0.34, 0.23, 0.14]);
    addBox(objects, prop.x, prop.y + 4.4 * scale, prop.z, 2.8 * scale, 3.6 * scale, 2.8 * scale, yaw, [0.15, 0.37, 0.14]);
  } else if (prop.type === 'cactus') {
    addBox(objects, prop.x, prop.y + 1.8 * scale, prop.z, 0.5 * scale, 3.6 * scale, 0.5 * scale, yaw, [0.22, 0.48, 0.24]);
    addBox(objects, prop.x + 0.55 * scale, prop.y + 2 * scale, prop.z, 0.8 * scale, 0.4 * scale, 0.4 * scale, yaw, [0.22, 0.48, 0.24]);
  } else if (prop.type === 'building') {
    const buildingHeight = 9 + scale * 14;
    addBox(objects, prop.x, prop.y + buildingHeight * 0.5, prop.z, 9.5 * scale, buildingHeight, 9.5 * scale, 0, [0.52, 0.51, 0.5]);
  } else if (prop.type === 'rock') {
    addBox(objects, prop.x, prop.y + 0.7 * scale, prop.z, 2.2 * scale, 1.4 * scale, 1.9 * scale, yaw, [0.46, 0.44, 0.41]);
  } else if (prop.type === 'sign') {
    addBox(objects, prop.x, prop.y + 1.8, prop.z, 0.16, 3.6, 0.16, 0, [0.52, 0.52, 0.55]);
    addBox(objects, prop.x, prop.y + 3.2, prop.z, 2.9, 1.3, 0.14, 0, [0.06, 0.44, 0.24]);
  }
}

function buildWorldFaces(state) {
  const { world, player, traffic, weather, settings } = state;
  const ground = [];
  const markings = [];
  const objects = [];
  const segLength = 20;
  const playerSeg = Math.floor(player.z / segLength);
  const halfRoad = world.roadType.width * 0.5;
  const halfShoulder = halfRoad + world.roadType.shoulderWidth;
  const terrainExtent = 140;
  const isNight = weather.label === 'Night';
  const wet = weather.rain > 0;

  for (let s = playerSeg - 5; s <= playerSeg + 26; s++) {
    const z0 = s * segLength;
    const z1 = z0 + segLength;
    const x0 = world.getRoadCenterX(z0);
    const x1 = world.getRoadCenterX(z1);
    const y0 = world.getRoadElevation(z0);
    const y1 = world.getRoadElevation(z1);
    const yawSeg = Math.atan2(x1 - x0, segLength);
    const biome = world.getBiomeAt(z0);
    const groundColor = biomeGroundColor(biome);
    const alt = Math.abs(s) % 2 === 0 ? 0 : 0.02;
    const asphalt = [0.2 + alt, 0.21 + alt, 0.23 + alt].map((v) => v * (wet ? 0.72 : 1));
    const shoulder = [0.36, 0.34, 0.3].map((v) => v * (wet ? 0.78 : 1));

    const lx0 = x0 - terrainExtent;
    const lx1 = x1 - terrainExtent;
    const rx0 = x0 + terrainExtent;
    const rx1 = x1 + terrainExtent;
    ground.push(quad([
      [lx0, world.getTerrainHeight(lx0, z0), z0],
      [x0 - halfShoulder, y0 - 0.02, z0],
      [x1 - halfShoulder, y1 - 0.02, z1],
      [lx1, world.getTerrainHeight(lx1, z1), z1],
    ], rgb(groundColor)));
    ground.push(quad([
      [x0 + halfShoulder, y0 - 0.02, z0],
      [rx0, world.getTerrainHeight(rx0, z0), z0],
      [rx1, world.getTerrainHeight(rx1, z1), z1],
      [x1 + halfShoulder, y1 - 0.02, z1],
    ], rgb(groundColor)));
    ground.push(quad([
      [x0 - halfRoad, y0, z0], [x0 + halfRoad, y0, z0],
      [x1 + halfRoad, y1, z1], [x1 - halfRoad, y1, z1],
    ], rgb(asphalt)));
    ground.push(quad([
      [x0 - halfShoulder, y0 - 0.01, z0], [x0 - halfRoad, y0, z0],
      [x1 - halfRoad, y1, z1], [x1 - halfShoulder, y1 - 0.01, z1],
    ], rgb(shoulder)));
    ground.push(quad([
      [x0 + halfRoad, y0, z0], [x0 + halfShoulder, y0 - 0.01, z0],
      [x1 + halfShoulder, y1 - 0.01, z1], [x1 + halfRoad, y1, z1],
    ], rgb(shoulder)));

    const lineY0 = y0 + 0.03;
    const lineY1 = y1 + 0.03;
    for (const offset of [-0.28, 0.08]) {
      markings.push(quad([
        [x0 + offset, lineY0, z0], [x0 + offset + 0.2, lineY0, z0],
        [x1 + offset + 0.2, lineY1, z1], [x1 + offset, lineY1, z1],
      ], [242, 193, 31]));
    }
    for (const side of [-1, 1]) {
      const edge = side * (halfRoad - 0.35);
      markings.push(quad([
        [x0 + edge - 0.11, lineY0, z0], [x0 + edge + 0.11, lineY0, z0],
        [x1 + edge + 0.11, lineY1, z1], [x1 + edge - 0.11, lineY1, z1],
      ], [235, 235, 235]));
    }
    if (Math.abs(s) % 2 === 0) {
      for (const laneX of [-4.5, 4.5]) {
        markings.push(quad([
          [x0 + laneX - 0.11, lineY0, z0 + 2], [x0 + laneX + 0.11, lineY0, z0 + 2],
          [x1 + laneX + 0.11, lineY1, z1 - 4], [x1 + laneX - 0.11, lineY1, z1 - 4],
        ], [235, 235, 235]));
      }
    }

    // Keep nearby guardrails detailed without submitting the whole world.
    if (s >= playerSeg - 2 && s <= playerSeg + 14) {
      const midX = (x0 + x1) * 0.5;
      const midY = (y0 + y1) * 0.5;
      const midZ = (z0 + z1) * 0.5;
      for (const side of [-1, 1]) {
        const gx = midX + side * (halfShoulder + 0.35);
        addBox(objects, gx, midY + 0.68, midZ, 0.14, 0.3, segLength + 0.4, yawSeg, [0.64, 0.67, 0.72]);
        addBox(objects, gx, midY + 0.38, z0, 0.18, 0.76, 0.18, yawSeg, [0.36, 0.38, 0.42]);
      }
    }

    if (Math.abs(s) % 18 === 10) {
      const gx = x0;
      const gy = y0;
      addBox(objects, gx - halfShoulder - 1.2, gy + 4.4, z0, 0.45, 8.8, 0.45, 0, [0.45, 0.48, 0.52]);
      addBox(objects, gx + halfShoulder + 1.2, gy + 4.4, z0, 0.45, 8.8, 0.45, 0, [0.45, 0.48, 0.52]);
      addBox(objects, gx, gy + 8.3, z0, (halfShoulder + 1.5) * 2, 0.42, 0.42, yawSeg, [0.45, 0.48, 0.52]);
      addBox(objects, gx + 3.2, gy + 7.4, z0, 6.2, 1.9, 0.18, yawSeg, [0.05, 0.42, 0.24]);
    }

    if (s >= playerSeg - 3 && s <= playerSeg + 18) {
      for (const prop of world.getRoadsidePropsForSegment(s, segLength)) addProp(objects, prop, isNight);
    }
  }

  for (const vehicle of traffic.vehicles) {
    if (Math.abs(vehicle.z - player.z) < 340) {
      addVehicle(objects, markings, vehicle, vehicle, false, settings.cameraMode);
    }
  }
  addVehicle(objects, markings, player, player.spec, true, settings.cameraMode);

  if (isNight) {
    // A translucent, world-space headlight pool; this is preview shading only.
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    const forward = [sinY, 0, cosY];
    const right = [cosY, 0, -sinY];
    for (let distance = 5; distance < 65; distance += 10) {
      const nextDistance = distance + 10;
      const width0 = 1.8 + distance * 0.1;
      const width1 = 1.8 + nextDistance * 0.1;
      const center0 = add([player.x, 0, player.z], mul(forward, distance));
      const center1 = add([player.x, 0, player.z], mul(forward, nextDistance));
      const point = (center, side, width) => {
        const p = add(center, mul(right, side * width));
        p[1] = world.getTerrainHeight(p[0], p[2]) + 0.06;
        return p;
      };
      markings.push(quad([
        point(center0, -1, width0), point(center0, 1, width0),
        point(center1, 1, width1), point(center1, -1, width1),
      ], [255, 221, 145], 32));
    }
  }

  return { ground, markings, objects };
}

function drawSky(fb, state) {
  const { width, height } = fb;
  const weather = state.weather;
  fb.vGradient(0, 0, width, height, rgb(weather.skyTop), rgb(weather.skyBot));
  const isNight = weather.label === 'Night';
  const isSunset = weather.label === 'Golden Hour';
  const rng = mulberry32((state.settings.seed ^ 0x6a09e667) >>> 0);

  if (isNight) {
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(rng() * width);
      const y = Math.floor(rng() * height * 0.48);
      const brightness = 120 + Math.floor(rng() * 135);
      fb.rect(x, y, rng() > 0.85 ? 2 : 1, 1, [brightness, brightness, Math.min(255, brightness + 20)]);
    }
    fb.disc(Math.floor(width * 0.79), Math.floor(height * 0.18), 18, [218, 226, 238]);
    fb.disc(Math.floor(width * 0.79) + 7, Math.floor(height * 0.18) - 5, 17, rgb(weather.skyTop));
  } else if (weather.rain <= 0) {
    const sunX = Math.floor(width * (isSunset ? 0.77 : 0.8));
    const sunY = Math.floor(height * (isSunset ? 0.29 : 0.2));
    fb.disc(sunX, sunY, isSunset ? 30 : 20, isSunset ? [255, 183, 92] : [255, 232, 174], 230);
    if (isSunset) fb.disc(sunX, sunY, 42, [255, 143, 75], 35);
  }

  // Fixed-seed cloud bands keep the preview repeatable without image assets.
  const cloudColor = isNight ? [20, 27, 43] : weather.rain > 0 ? [70, 82, 91] : [218, 228, 235];
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(rng() * width);
    const y = Math.floor(height * (0.12 + rng() * 0.22));
    const radius = 18 + Math.floor(rng() * 34);
    fb.disc(x, y, radius, cloudColor, isNight ? 45 : 38);
    fb.disc(x + radius, y + 4, Math.floor(radius * 0.7), cloudColor, isNight ? 45 : 38);
  }
}

function drawWeather(fb, state) {
  const { width, height } = fb;
  if (state.weather.rain > 0) {
    const rng = mulberry32((state.settings.seed ^ 0xbb67ae85) >>> 0);
    for (let i = 0; i < 150; i++) {
      const x = Math.floor(rng() * width);
      const y = Math.floor(rng() * height);
      const length = 8 + Math.floor(rng() * 18);
      fb.line(x, y, x - Math.floor(length * 0.28), y + length, [174, 202, 224], 105, 1);
    }
  } else if (state.weather.label === 'Fog') {
    fb.rect(0, 0, width, height, [190, 200, 207], 32);
  }
}

function panel(fb, x, y, width, height, alpha = 218) {
  fb.rect(x, y, width, height, [8, 13, 22], alpha);
  fb.line(x, y, x + width - 1, y, [93, 112, 135], 190);
  fb.line(x, y + height - 1, x + width - 1, y + height - 1, [40, 53, 70], 220);
}

function drawHud(fb, state) {
  const { width, height } = fb;
  const player = state.player;
  const speedMph = Math.round(Math.abs(player.vz) * 2.23694);
  const gear = player.gear === -1 ? 'R' : player.gear === 0 ? 'N' : String(player.gear);
  const rpmPct = clamp(player.rpm / player.spec.redlineRpm, 0, 1);
  const biome = state.world.getBiomeAt(player.z).toUpperCase();
  const weather = state.weather.label.toUpperCase();

  panel(fb, 18, 18, 340, 78, 205);
  fb.text('DRIVE AMERICA', 30, 29, 3, [245, 158, 11]);
  fb.text('DETERMINISTIC SOFTWARE PREVIEW', 30, 57, 1, [184, 202, 222]);
  fb.text('NO WEBGL / NO NETWORK', 30, 73, 1, [126, 151, 177]);

  panel(fb, 18, 108, 340, 60, 190);
  fb.text(`SEED ${state.settings.seed}  ${biome}`, 30, 120, 2, [239, 244, 250]);
  fb.text(`${weather}  ${state.settings.cameraMode.toUpperCase()} CAM`, 30, 143, 1, [184, 202, 222]);
  fb.text(`TRAFFIC ${state.traffic.vehicles.length}  SURFACE ${player.surface.toUpperCase()}`, 30, 158, 1, [184, 202, 222]);

  panel(fb, width - 188, 18, 170, 52, 190);
  fb.text(`${state.settings.cameraMode.toUpperCase()} VIEW`, width - 174, 31, 2, [239, 244, 250]);
  fb.text('FIXED 120 HZ STATE', width - 174, 53, 1, [184, 202, 222]);

  const telemetryWidth = Math.min(480, width - 36);
  const telemetryY = height - 108;
  panel(fb, 18, telemetryY, telemetryWidth, 90, 205);
  fb.text(`X ${player.x.toFixed(1)}  Z ${player.z.toFixed(1)}  Y ${player.y.toFixed(1)}`, 30, telemetryY + 12, 1, [220, 230, 240]);
  fb.text(`RPM ${Math.round(player.rpm)}  GEAR ${gear}  SPEED ${speedMph} MPH`, 30, telemetryY + 30, 2, [239, 244, 250]);
  fb.text(`LAT ${player.latAccel.toFixed(2)}  LONG ${player.longAccel.toFixed(2)}  SLIP ${(player.slipRatio * 100).toFixed(0)}%`, 30, telemetryY + 55, 1, [184, 202, 222]);
  fb.text('WASD DRIVE  SPACE HANDBRAKE  C CAMERA', 30, telemetryY + 73, 1, [126, 151, 177]);

  const speedWidth = 206;
  const speedX = width - speedWidth - 18;
  const speedY = height - 154;
  panel(fb, speedX, speedY, speedWidth, 136, 225);
  fb.text(String(speedMph), speedX + 18, speedY + 14, 5, [245, 245, 248]);
  fb.text('MPH', speedX + 20, speedY + 58, 2, [184, 202, 222]);
  fb.text(`GEAR ${gear}`, speedX + 112, speedY + 58, 2, [245, 158, 11]);
  fb.rect(speedX + 18, speedY + 88, speedWidth - 36, 9, [40, 52, 66]);
  fb.rect(speedX + 18, speedY + 88, Math.round((speedWidth - 36) * rpmPct), 9, rpmPct > 0.85 ? [239, 68, 68] : [245, 158, 11]);
  fb.text(`RPM ${Math.round(player.rpm)} / ${player.spec.redlineRpm}`, speedX + 18, speedY + 108, 1, [184, 202, 222]);
}

/** Render one frame and return the framebuffer; callers choose PNG encoding. */
export function renderSoftwareScene(state, { width = 960, height = 540 } = {}) {
  const fb = new Framebuffer(width, height);
  const camera = createCamera(state, width, height);
  drawSky(fb, state);
  const { ground, markings, objects } = buildWorldFaces(state);
  drawFaces(fb, ground, camera, state.weather);
  drawFaces(fb, markings, camera, state.weather);
  drawFaces(fb, objects, camera, state.weather);
  drawWeather(fb, state);
  drawHud(fb, state);
  return fb;
}
