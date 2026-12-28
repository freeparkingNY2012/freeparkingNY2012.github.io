import { mat4LookAt, mat4Multiply, mat4Perspective } from '../core/math.js';
import { WORLD_FS, WORLD_VS } from './shaders.js';

const FLOATS_PER_VERT = 10; // pos(3), normal(3), color(3), matId(1)

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || 'Program link error');
  }
  return p;
}

class MeshBatch {
  constructor(initialFloats = FLOATS_PER_VERT * 16384) {
    this.data = new Float32Array(initialFloats);
    this.count = 0;
  }

  reset() {
    this.count = 0;
  }

  ensure(extraFloats) {
    const needed = this.count * FLOATS_PER_VERT + extraFloats;
    if (needed <= this.data.length) return;
    let nextLen = this.data.length * 2;
    while (nextLen < needed) nextLen *= 2;
    const grown = new Float32Array(nextLen);
    grown.set(this.data);
    this.data = grown;
  }

  vertex(x, y, z, nx, ny, nz, r, g, b, matId = 0) {
    const i = this.count * FLOATS_PER_VERT;
    this.data[i] = x;
    this.data[i + 1] = y;
    this.data[i + 2] = z;
    this.data[i + 3] = nx;
    this.data[i + 4] = ny;
    this.data[i + 5] = nz;
    this.data[i + 6] = r;
    this.data[i + 7] = g;
    this.data[i + 8] = b;
    this.data[i + 9] = matId;
    this.count++;
  }

  quad(p0, p1, p2, p3, n, c, matId = 0) {
    this.ensure(6 * FLOATS_PER_VERT);
    this.vertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], c[0], c[1], c[2], matId);
    this.vertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], c[0], c[1], c[2], matId);
    this.vertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], c[0], c[1], c[2], matId);
    this.vertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], c[0], c[1], c[2], matId);
    this.vertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], c[0], c[1], c[2], matId);
    this.vertex(p3[0], p3[1], p3[2], n[0], n[1], n[2], c[0], c[1], c[2], matId);
  }

  box(cx, cy, cz, sx, sy, sz, yaw, color, pitch = 0, roll = 0, matId = 0) {
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);

    const xform = (lx, ly, lz) => {
      const x1 = lx * cr - ly * sr;
      const y1 = lx * sr + ly * cr;
      const z1 = lz;
      const y2 = y1 * cp - z1 * sp;
      const z2 = y1 * sp + z1 * cp;
      return [cx + x1 * cyaw + z2 * syaw, cy + y2, cz - x1 * syaw + z2 * cyaw];
    };
    const nform = (nx, ny, nz) => {
      const x1 = nx * cr - ny * sr;
      const y1 = nx * sr + ny * cr;
      const y2 = y1 * cp - nz * sp;
      const z2 = y1 * sp + nz * cp;
      return [x1 * cyaw + z2 * syaw, y2, -x1 * syaw + z2 * cyaw];
    };

    const p = [
      xform(-hx, -hy, -hz), xform(hx, -hy, -hz), xform(hx, hy, -hz), xform(-hx, hy, -hz),
      xform(-hx, -hy, hz), xform(hx, -hy, hz), xform(hx, hy, hz), xform(-hx, hy, hz),
    ];
    this.quad(p[3], p[2], p[6], p[7], nform(0, 1, 0), color, matId);
    this.quad(p[0], p[4], p[5], p[1], nform(0, -1, 0), color, matId);
    this.quad(p[4], p[7], p[6], p[5], nform(0, 0, 1), color, matId);
    this.quad(p[0], p[1], p[2], p[3], nform(0, 0, -1), color, matId);
    this.quad(p[1], p[5], p[6], p[2], nform(1, 0, 0), color, matId);
    this.quad(p[0], p[3], p[7], p[4], nform(-1, 0, 0), color, matId);
  }
}

export class WebGLRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
    this.supported = !!this.gl;
    this.webgpuDetected = typeof navigator !== 'undefined' && !!navigator.gpu;
    this.lastDrawCalls = 0;
    this.lastTriangles = 0;

    if (!this.supported) return;

    const gl = this.gl;
    this.program = createProgram(gl, WORLD_VS, WORLD_FS);
    this.uViewProj = gl.getUniformLocation(this.program, 'uViewProj');
    this.uCamPos = gl.getUniformLocation(this.program, 'uCamPos');
    this.uSunDir = gl.getUniformLocation(this.program, 'uSunDir');
    this.uSunColor = gl.getUniformLocation(this.program, 'uSunColor');
    this.uSkyTop = gl.getUniformLocation(this.program, 'uSkyTop');
    this.uSkyBot = gl.getUniformLocation(this.program, 'uSkyBot');
    this.uFogDensity = gl.getUniformLocation(this.program, 'uFogDensity');
    this.uAmbient = gl.getUniformLocation(this.program, 'uAmbient');
    this.uWetness = gl.getUniformLocation(this.program, 'uWetness');
    this.uIsNight = gl.getUniformLocation(this.program, 'uIsNight');
    this.uPlayerPos = gl.getUniformLocation(this.program, 'uPlayerPos');
    this.uPlayerFwd = gl.getUniformLocation(this.program, 'uPlayerFwd');

    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    const stride = FLOATS_PER_VERT * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 6 * 4);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 9 * 4);
    gl.bindVertexArray(null);

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    this.batch = new MeshBatch(FLOATS_PER_VERT * 48000);
    this.camPos = [0, 5, -10];
  }

  resize() {
    if (!this.supported) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  _drawVehicle(x, y, z, yaw, spec, color, options = {}) {
    const b = this.batch;
    const { pitch = 0, roll = 0, braking = false, isPolice = false, timeSec = 0, steerAngle = 0 } = options;
    const w = spec.widthM || spec.width || 1.9;
    const l = spec.lengthM || spec.length || 4.6;
    const h = spec.heightM || spec.height || 1.38;

    // Grounded contact shadow decal
    b.box(x, y + 0.04, z, w * 1.12, 0.02, l * 1.08, yaw, [0, 0, 0], 0, 0, 6);

    // Lower body (clearcoat car paint matId = 3)
    b.box(x, y + 0.56, z, w, h * 0.44, l, yaw, color, pitch, roll, 3);
    // Hood / front splitter accent
    b.box(x + Math.sin(yaw) * (l * 0.47), y + 0.34, z + Math.cos(yaw) * (l * 0.47), w * 0.96, 0.14, 0.35, yaw, [0.09, 0.1, 0.12], pitch, roll, 0);
    // Cabin
    const cabinColor = [color[0] * 0.88, color[1] * 0.88, color[2] * 0.88];
    b.box(x - Math.sin(yaw) * 0.25, y + 0.56 + h * 0.36, z - Math.cos(yaw) * 0.25, w * 0.84, h * 0.38, l * 0.52, yaw, cabinColor, pitch, roll, 3);
    // Windshield / glass band
    b.box(x - Math.sin(yaw) * 0.25, y + 0.56 + h * 0.37, z - Math.cos(yaw) * 0.25, w * 0.86, h * 0.21, l * 0.54, yaw, [0.10, 0.15, 0.22], pitch, roll, 3);

    // Wheels (front wheels visually turn with steerAngle)
    const wheelOffsets = [
      [-w * 0.48, l * 0.31, steerAngle],
      [w * 0.48, l * 0.31, steerAngle],
      [-w * 0.48, -l * 0.31, 0],
      [w * 0.48, -l * 0.31, 0],
    ];
    for (const [ox, oz, ws] of wheelOffsets) {
      const wx = x + ox * Math.cos(yaw) + oz * Math.sin(yaw);
      const wz = z - ox * Math.sin(yaw) + oz * Math.cos(yaw);
      b.box(wx, y + 0.34, wz, 0.31, 0.66, 0.66, yaw + ws, [0.08, 0.08, 0.09], 0, 0, 0);
      // Alloy rim cap
      b.box(wx, y + 0.34, wz, 0.34, 0.36, 0.36, yaw + ws, [0.68, 0.70, 0.74], 0, 0, 3);
    }

    // Headlights & Taillights (emissive matId = 4)
    const hlColor = [1.0, 0.96, 0.80];
    const tlColor = braking ? [1.0, 0.08, 0.06] : [0.58, 0.07, 0.06];
    for (const side of [-1, 1]) {
      const hx = x + side * (w * 0.34) * Math.cos(yaw) + (l * 0.505) * Math.sin(yaw);
      const hz = z - side * (w * 0.34) * Math.sin(yaw) + (l * 0.505) * Math.cos(yaw);
      b.box(hx, y + 0.60, hz, 0.38, 0.16, 0.08, yaw, hlColor, pitch, roll, 4);

      const tx = x + side * (w * 0.34) * Math.cos(yaw) - (l * 0.505) * Math.sin(yaw);
      const tz = z - side * (w * 0.34) * Math.sin(yaw) - (l * 0.505) * Math.cos(yaw);
      b.box(tx, y + 0.62, tz, 0.42, 0.16, 0.08, yaw, tlColor, pitch, roll, braking ? 4 : 0);
    }

    // Police lightbar
    if (isPolice) {
      const flash = Math.sin(timeSec * 14) > 0;
      b.box(x - Math.sin(yaw) * 0.15, y + 0.56 + h * 0.60, z - Math.cos(yaw) * 0.15, w * 0.56, 0.14, 0.24, yaw, [0.15, 0.15, 0.18], 0, 0, 0);
      b.box(x - Math.cos(yaw) * 0.26 - Math.sin(yaw) * 0.15, y + 0.56 + h * 0.63, z + Math.sin(yaw) * 0.26 - Math.cos(yaw) * 0.15, 0.28, 0.14, 0.22, yaw, flash ? [1.0, 0.1, 0.1] : [0.3, 0.05, 0.05], 0, 0, flash ? 4 : 0);
      b.box(x + Math.cos(yaw) * 0.26 - Math.sin(yaw) * 0.15, y + 0.56 + h * 0.63, z - Math.sin(yaw) * 0.26 - Math.cos(yaw) * 0.15, 0.28, 0.14, 0.22, yaw, !flash ? [0.12, 0.42, 1.0] : [0.05, 0.1, 0.3], 0, 0, !flash ? 4 : 0);
    }
  }

  render(world, player, traffic, weatherCfg, cameraMode, timeSec, quality = 'high') {
    if (!this.supported) return;
    this.resize();
    const gl = this.gl;
    const b = this.batch;
    b.reset();

    const segLength = 20;
    const segBack = 6;
    const segAhead = quality === 'low' ? 16 : quality === 'medium' ? 22 : 28;
    const playerSeg = Math.floor(player.z / segLength);
    const halfRoad = world.roadType.width * 0.5;
    const halfShoulder = halfRoad + world.roadType.shoulderWidth;
    const terrainExtent = 140;
    const isNight = weatherCfg.label === 'Night';

    for (let s = playerSeg - segBack; s <= playerSeg + segAhead; s++) {
      const z0 = s * segLength;
      const z1 = z0 + segLength;
      const x0 = world.getRoadCenterX(z0);
      const x1 = world.getRoadCenterX(z1);
      const y0 = world.getRoadElevation(z0);
      const y1 = world.getRoadElevation(z1);
      const yawSeg = Math.atan2(x1 - x0, segLength);

      const biome = world.getBiomeAt(z0);
      const groundCol =
        biome === 'desert' ? [0.74, 0.61, 0.42] :
        biome === 'mountain' ? [0.30, 0.39, 0.28] :
        [0.27, 0.46, 0.22];

      const alt = Math.abs(s) % 2 === 0 ? 0.0 : 0.02;
      const asphalt = [0.20 + alt, 0.21 + alt, 0.23 + alt];
      const shoulder = [0.36, 0.34, 0.30];

      // Asphalt surface (matId = 1)
      b.quad(
        [x0 - halfRoad, y0, z0], [x0 + halfRoad, y0, z0],
        [x1 + halfRoad, y1, z1], [x1 - halfRoad, y1, z1],
        [0, 1, 0], asphalt, 1
      );

      // Shoulders (matId = 1)
      b.quad(
        [x0 - halfShoulder, y0 - 0.01, z0], [x0 - halfRoad, y0, z0],
        [x1 - halfRoad, y1, z1], [x1 - halfShoulder, y1 - 0.01, z1],
        [0, 1, 0], shoulder, 1
      );
      b.quad(
        [x0 + halfRoad, y0, z0], [x0 + halfShoulder, y0 - 0.01, z0],
        [x1 + halfShoulder, y1 - 0.01, z1], [x1 + halfRoad, y1, z1],
        [0, 1, 0], shoulder, 1
      );

      // Double yellow centerline
      b.quad(
        [x0 - 0.28, y0 + 0.03, z0], [x0 - 0.08, y0 + 0.03, z0],
        [x1 - 0.08, y1 + 0.03, z1], [x1 - 0.28, y1 + 0.03, z1],
        [0, 1, 0], [0.95, 0.76, 0.12], 0
      );
      b.quad(
        [x0 + 0.08, y0 + 0.03, z0], [x0 + 0.28, y0 + 0.03, z0],
        [x1 + 0.28, y1 + 0.03, z1], [x1 + 0.08, y1 + 0.03, z1],
        [0, 1, 0], [0.95, 0.76, 0.12], 0
      );

      // White solid edge lines
      for (const side of [-1, 1]) {
        const edge = side * (halfRoad - 0.35);
        b.quad(
          [x0 + edge - 0.11, y0 + 0.03, z0], [x0 + edge + 0.11, y0 + 0.03, z0],
          [x1 + edge + 0.11, y1 + 0.03, z1], [x1 + edge - 0.11, y1 + 0.03, z1],
          [0, 1, 0], [0.92, 0.92, 0.92], 0
        );
      }

      // Dashed white lane dividers
      if (Math.abs(s) % 2 === 0) {
        for (const laneX of [-4.5, 4.5]) {
          b.quad(
            [x0 + laneX - 0.11, y0 + 0.03, z0 + 2], [x0 + laneX + 0.11, y0 + 0.03, z0 + 2],
            [x1 + laneX + 0.11, y1 + 0.03, z1 - 4], [x1 + laneX - 0.11, y1 + 0.03, z1 - 4],
            [0, 1, 0], [0.92, 0.92, 0.92], 0
          );
        }
      }

      // Metal highway guardrails along outer shoulders
      if (Math.abs(s) % 1 === 0) {
        const midX = (x0 + x1) * 0.5;
        const midY = (y0 + y1) * 0.5;
        const midZ = (z0 + z1) * 0.5;
        for (const side of [-1, 1]) {
          const gx = midX + side * (halfShoulder + 0.35);
          b.box(gx, midY + 0.68, midZ, 0.14, 0.30, segLength + 0.4, yawSeg, [0.64, 0.67, 0.72], 0, 0, 0);
          b.box(gx, midY + 0.38, z0, 0.18, 0.76, 0.18, yawSeg, [0.36, 0.38, 0.42], 0, 0, 0);
        }
      }

      // Overhead highway gantry sign every ~360m
      if (Math.abs(s) % 18 === 10) {
        const gx = x0;
        const gy = y0;
        b.box(gx - halfShoulder - 1.2, gy + 4.4, z0, 0.45, 8.8, 0.45, 0, [0.45, 0.48, 0.52], 0, 0, 0);
        b.box(gx + halfShoulder + 1.2, gy + 4.4, z0, 0.45, 8.8, 0.45, 0, [0.45, 0.48, 0.52], 0, 0, 0);
        b.box(gx, gy + 8.3, z0, (halfShoulder + 1.5) * 2, 0.42, 0.42, yawSeg, [0.45, 0.48, 0.52], 0, 0, 0);
        b.box(gx + 3.2, gy + 7.4, z0, 6.2, 1.9, 0.18, yawSeg, [0.05, 0.42, 0.24], 0, 0, 0);
      }

      // Flanking terrain strips (matId = 2)
      const lx0 = x0 - terrainExtent;
      const lx1 = x1 - terrainExtent;
      const rx0 = x0 + terrainExtent;
      const rx1 = x1 + terrainExtent;
      b.quad(
        [lx0, world.getTerrainHeight(lx0, z0), z0], [x0 - halfShoulder, y0 - 0.02, z0],
        [x1 - halfShoulder, y1 - 0.02, z1], [lx1, world.getTerrainHeight(lx1, z1), z1],
        [0, 1, 0], groundCol, 2
      );
      b.quad(
        [x0 + halfShoulder, y0 - 0.02, z0], [rx0, world.getTerrainHeight(rx0, z0), z0],
        [rx1, world.getTerrainHeight(rx1, z1), z1], [x1 + halfShoulder, y1 - 0.02, z1],
        [0, 1, 0], groundCol, 2
      );

      // Roadside props
      const props = world.getRoadsidePropsForSegment(s, segLength);
      for (const p of props) {
        if (p.type === 'pole') {
          b.box(p.x, p.y + 3.5, p.z, 0.18, 7.0, 0.18, 0, [0.42, 0.44, 0.48], 0, 0, 0);
          b.box(p.x, p.y + 7.0, p.z, 1.1, 0.18, 0.36, 0, [1.0, 0.92, 0.68], 0, 0, isNight ? 4 : 0);
        } else if (p.type === 'tree') {
          b.box(p.x, p.y + 1.6 * p.scale, p.z, 0.55 * p.scale, 3.2 * p.scale, 0.55 * p.scale, p.yaw || 0, [0.34, 0.23, 0.14], 0, 0, 0);
          b.box(p.x, p.y + 4.4 * p.scale, p.z, 2.8 * p.scale, 3.6 * p.scale, 2.8 * p.scale, p.yaw || 0, [0.15, 0.37, 0.14], 0, 0, 2);
        } else if (p.type === 'cactus') {
          b.box(p.x, p.y + 1.8 * p.scale, p.z, 0.5 * p.scale, 3.6 * p.scale, 0.5 * p.scale, p.yaw || 0, [0.22, 0.48, 0.24], 0, 0, 0);
          b.box(p.x + 0.55 * p.scale, p.y + 2.0 * p.scale, p.z, 0.8 * p.scale, 0.4 * p.scale, 0.4 * p.scale, p.yaw || 0, [0.22, 0.48, 0.24], 0, 0, 0);
        } else if (p.type === 'building') {
          const bh = 9 + p.scale * 14;
          b.box(p.x, p.y + bh * 0.5, p.z, 9.5 * p.scale, bh, 9.5 * p.scale, 0, [0.52, 0.51, 0.50], 0, 0, 5);
        } else if (p.type === 'rock') {
          b.box(p.x, p.y + 0.7 * p.scale, p.z, 2.2 * p.scale, 1.4 * p.scale, 1.9 * p.scale, p.yaw || 0, [0.46, 0.44, 0.41], 0, 0, 2);
        } else if (p.type === 'sign') {
          b.box(p.x, p.y + 1.8, p.z, 0.16, 3.6, 0.16, 0, [0.52, 0.52, 0.55], 0, 0, 0);
          b.box(p.x, p.y + 3.2, p.z, 2.9, 1.3, 0.14, 0, [0.06, 0.44, 0.24], 0, 0, 0);
        }
      }
    }

    // Traffic vehicles
    for (const v of traffic.vehicles) {
      if (Math.abs(v.z - player.z) < segAhead * segLength) {
        this._drawVehicle(v.x, v.y, v.z, v.yaw, v, v.color, { isPolice: v.isPolice, timeSec });
      }
    }

    // Player vehicle
    if (cameraMode !== 'hood') {
      this._drawVehicle(player.x, player.y, player.z, player.yaw, player.spec, player.spec.color, {
        pitch: player.bodyPitch,
        roll: player.bodyRoll,
        braking: player.braking,
        steerAngle: player.steerAngle,
        timeSec,
      });
    }

    // Camera with speed-sensitive FOV kick
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    const speedMph = Math.abs(player.vz) * 2.23694;
    const fovDeg = Math.min(78, 60 + speedMph * 0.12);

    let targetEye;
    let lookTarget;
    if (cameraMode === 'hood') {
      targetEye = [player.x + sinY * 0.9, player.y + 1.35, player.z + cosY * 0.9];
      lookTarget = [player.x + sinY * 24, player.y + 1.15, player.z + cosY * 24];
    } else if (cameraMode === 'far') {
      targetEye = [player.x - sinY * 12.2, player.y + 4.7, player.z - cosY * 12.2];
      lookTarget = [player.x + sinY * 12, player.y + 1.4, player.z + cosY * 12];
    } else {
      targetEye = [player.x - sinY * 7.8, player.y + 3.0, player.z - cosY * 7.8];
      lookTarget = [player.x + sinY * 12, player.y + 1.2, player.z + cosY * 12];
    }

    this.camPos[0] += (targetEye[0] - this.camPos[0]) * 0.24;
    this.camPos[1] += (targetEye[1] - this.camPos[1]) * 0.24;
    this.camPos[2] += (targetEye[2] - this.camPos[2]) * 0.24;

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = mat4Perspective((fovDeg * Math.PI) / 180, aspect, 0.25, 620);
    const view = mat4LookAt(this.camPos, lookTarget, [0, 1, 0]);
    const viewProj = mat4Multiply(proj, view);

    gl.clearColor(weatherCfg.skyBot[0], weatherCfg.skyBot[1], weatherCfg.skyBot[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uViewProj, false, viewProj);
    gl.uniform3fv(this.uCamPos, this.camPos);
    gl.uniform3f(this.uSunDir, 0.45, 0.72, 0.52);
    gl.uniform3f(this.uSunColor, isNight ? 0.20 : 1.0, isNight ? 0.26 : 0.96, isNight ? 0.42 : 0.88);
    gl.uniform3fv(this.uSkyTop, weatherCfg.skyTop);
    gl.uniform3fv(this.uSkyBot, weatherCfg.skyBot);
    gl.uniform1f(this.uFogDensity, weatherCfg.fogDensity);
    gl.uniform1f(this.uAmbient, isNight ? 0.34 : 0.62);
    gl.uniform1f(this.uWetness, weatherCfg.rain > 0 ? 0.92 : 0.0);
    gl.uniform1f(this.uIsNight, isNight ? 1.0 : 0.0);
    gl.uniform3f(this.uPlayerPos, player.x, player.y, player.z);
    gl.uniform2f(this.uPlayerFwd, sinY, cosY);

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.count * FLOATS_PER_VERT), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, b.count);
    gl.bindVertexArray(null);

    this.lastDrawCalls = 1;
    this.lastTriangles = Math.floor(b.count / 3);
  }
}
