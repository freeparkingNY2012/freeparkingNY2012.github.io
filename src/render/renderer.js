// Zero-dependency WebGL2 3D forward renderer with Canvas2D fallback.

import { mat4LookAt, mat4Multiply, mat4Perspective, mat4TRS } from '../core/math.js';
import { getHighwayCenterX, getTerrainHeight } from '../world/road-network.js';
import { getWeatherState } from '../world/weather.js';

const VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uVP;
uniform mat4 uModel;
out vec3 vNormal;
out vec3 vWorldPos;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  gl_Position = uVP * wp;
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vWorldPos;
uniform vec3 uColor;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform vec3 uCamPos;
uniform float uFogDist;
uniform float uEmissive;
out vec4 fragColor;
void main() {
  vec3 n = normalize(vNormal);
  float diff = max(dot(n, normalize(uSunDir)), 0.0);
  vec3 ambient = uColor * 0.42;
  vec3 lit = ambient + uColor * diff * 0.72 + uColor * uEmissive;
  float dist = length(vWorldPos - uCamPos);
  float fog = clamp((dist - uFogDist * 0.35) / (uFogDist * 0.65), 0.0, 1.0);
  vec3 outCol = mix(lit, uFogColor, fog * fog);
  fragColor = vec4(outCol, 1.0);
}`;

function createBoxGeometry() {
  // Unit cube centered at origin (-0.5..0.5)
  const p = [
    // +Z front
    -0.5,-0.5, 0.5,  0.5,-0.5, 0.5,  0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
    // -Z back
     0.5,-0.5,-0.5, -0.5,-0.5,-0.5, -0.5, 0.5,-0.5,  0.5, 0.5,-0.5,
    // +X right
     0.5,-0.5, 0.5,  0.5,-0.5,-0.5,  0.5, 0.5,-0.5,  0.5, 0.5, 0.5,
    // -X left
    -0.5,-0.5,-0.5, -0.5,-0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5,-0.5,
    // +Y top
    -0.5, 0.5, 0.5,  0.5, 0.5, 0.5,  0.5, 0.5,-0.5, -0.5, 0.5,-0.5,
    // -Y bottom
    -0.5,-0.5,-0.5,  0.5,-0.5,-0.5,  0.5,-0.5, 0.5, -0.5,-0.5, 0.5,
  ];
  const n = [
    0,0,1, 0,0,1, 0,0,1, 0,0,1,
    0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1,
    1,0,0, 1,0,0, 1,0,0, 1,0,0,
    -1,0,0, -1,0,0, -1,0,0, -1,0,0,
    0,1,0, 0,1,0, 0,1,0, 0,1,0,
    0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0,
  ];
  const idx = [];
  for (let i = 0; i < 6; i++) {
    const o = i * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return {
    positions: new Float32Array(p),
    normals: new Float32Array(n),
    indices: new Uint16Array(idx),
  };
}

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
  }
  return s;
}

export function createRenderer(canvas) {
  let gl = null;
  let mode = 'canvas2d';
  let program = null;
  let boxVao = null;
  let boxIndexCount = 0;
  let locs = null;
  let drawCalls = 0;

  try {
    gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'Program link error');
      }
      locs = {
        uVP: gl.getUniformLocation(program, 'uVP'),
        uModel: gl.getUniformLocation(program, 'uModel'),
        uColor: gl.getUniformLocation(program, 'uColor'),
        uSunDir: gl.getUniformLocation(program, 'uSunDir'),
        uFogColor: gl.getUniformLocation(program, 'uFogColor'),
        uCamPos: gl.getUniformLocation(program, 'uCamPos'),
        uFogDist: gl.getUniformLocation(program, 'uFogDist'),
        uEmissive: gl.getUniformLocation(program, 'uEmissive'),
      };

      const geo = createBoxGeometry();
      boxIndexCount = geo.indices.length;
      boxVao = gl.createVertexArray();
      gl.bindVertexArray(boxVao);

      const pBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.positions, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      const nBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, nBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.normals, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      const iBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);

      gl.bindVertexArray(null);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      mode = 'webgl2';
    }
  } catch {
    gl = null;
    mode = 'canvas2d';
  }

  function drawBox(tx, ty, tz, rx, ry, rz, sx, sy, sz, color, emissive = 0.0) {
    const model = mat4TRS(tx, ty, tz, rx, ry, rz, sx, sy, sz);
    gl.uniformMatrix4fv(locs.uModel, false, model);
    gl.uniform3fv(locs.uColor, color);
    gl.uniform1f(locs.uEmissive, emissive);
    gl.drawElements(gl.TRIANGLES, boxIndexCount, gl.UNSIGNED_SHORT, 0);
    drawCalls++;
  }

  function getSkyColor(timeOfDay) {
    const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const daylight = Math.max(0, Math.sin(sunAngle));
    const dusk = Math.max(0, 1 - Math.abs(daylight - 0.18) * 3.5);
    return [
      0.06 + daylight * 0.42 + dusk * 0.28,
      0.08 + daylight * 0.56 + dusk * 0.10,
      0.16 + daylight * 0.72,
    ];
  }

  return {
    get mode() { return mode; },
    get drawCalls() { return drawCalls; },
    resize(width, height, renderScale = 1.0) {
      const w = Math.max(320, Math.floor(width * renderScale));
      const h = Math.max(180, Math.floor(height * renderScale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (gl) gl.viewport(0, 0, w, h);
    },
    render(vehicle, chunks, traffic, options = {}) {
      drawCalls = 0;
      const seed = options.seed ?? 20261228;
      const timeOfDay = options.timeOfDay ?? 14.5;
      const weather = getWeatherState(options.weather || 'clear');
      const drawDistance = (options.drawDistance ?? 320) * weather.fogScale;
      const cameraMode = options.cameraMode ?? 0; // 0 chase, 1 close, 2 hood
      const baseSky = getSkyColor(timeOfDay);
      const sky = [
        baseSky[0] * weather.brightness,
        baseSky[1] * weather.brightness,
        baseSky[2] * weather.brightness,
      ];

      if (mode === 'canvas2d') {
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const w = canvas.width, h = canvas.height;
        ctx.fillStyle = `rgb(${Math.round(sky[0]*255)},${Math.round(sky[1]*255)},${Math.round(sky[2]*255)})`;
        ctx.fillRect(0, 0, w, h * 0.52);
        ctx.fillStyle = '#2d442b';
        ctx.fillRect(0, h * 0.52, w, h * 0.48);
        ctx.fillStyle = '#33363c';
        ctx.beginPath();
        ctx.moveTo(w * 0.42, h * 0.52);
        ctx.lineTo(w * 0.58, h * 0.52);
        ctx.lineTo(w * 0.92, h);
        ctx.lineTo(w * 0.08, h);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#e5c142';
        ctx.lineWidth = 4;
        ctx.setLineDash([24, 24]);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.52);
        ctx.lineTo(w * 0.5, h);
        ctx.stroke();
        ctx.setLineDash([]);
        // Player car rectangle
        ctx.fillStyle = '#c42424';
        ctx.fillRect(w * 0.5 - 48, h * 0.72, 96, 48);
        drawCalls = 4;
        return;
      }

      gl.clearColor(sky[0], sky[1], sky[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindVertexArray(boxVao);

      const sinH = Math.sin(vehicle.heading);
      const cosH = Math.cos(vehicle.heading);

      let camDist = 8.2, camHeight = 3.2, lookAhead = 14.0;
      if (cameraMode === 1) { camDist = 5.4; camHeight = 2.1; lookAhead = 12.0; }
      else if (cameraMode === 2) { camDist = -0.5; camHeight = 1.15; lookAhead = 28.0; }

      const camX = vehicle.x - sinH * camDist;
      const camY = vehicle.y + camHeight;
      const camZ = vehicle.z - cosH * camDist;

      const targetX = vehicle.x + sinH * lookAhead;
      const targetY = vehicle.y + (cameraMode === 2 ? 1.05 : 1.35);
      const targetZ = vehicle.z + cosH * lookAhead;

      const aspect = canvas.width / Math.max(1, canvas.height);
      const proj = mat4Perspective(1.05, aspect, 0.3, drawDistance);
      const view = mat4LookAt(camX, camY, camZ, targetX, targetY, targetZ, 0, 1, 0);
      const vp = mat4Multiply(proj, view);

      const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
      gl.uniformMatrix4fv(locs.uVP, false, vp);
      gl.uniform3f(locs.uSunDir, Math.cos(sunAngle) * 0.7, Math.max(0.25, Math.sin(sunAngle)), 0.45);
      gl.uniform3fv(locs.uFogColor, sky);
      gl.uniform3f(locs.uCamPos, camX, camY, camZ);
      gl.uniform1f(locs.uFogDist, drawDistance);

      // Large ground plane following player.
      drawBox(vehicle.x, vehicle.y - 0.85, vehicle.z, 0, 0, 0, drawDistance * 2.2, 0.6, drawDistance * 2.2, [0.22, 0.34, 0.20]);

      // Procedural Interstate ribbon segments around player Z.
      const segLen = 16;
      const startZ = Math.floor((vehicle.z - 80) / segLen) * segLen;
      const endZ = vehicle.z + drawDistance * 0.92;
      for (let z = startZ; z <= endZ; z += segLen) {
        const cx = getHighwayCenterX(z);
        const cxNext = getHighwayCenterX(z + segLen);
        const y = getTerrainHeight(cx, z, seed);
        const yaw = Math.atan2(cxNext - cx, segLen);
        const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
        const rightX = cosY, rightZ = -sinY;
        // Shoulders
        drawBox(cx, y - 0.20, z + segLen * 0.5, 0, yaw, 0, 28, 0.25, segLen + 1.5, [0.36, 0.34, 0.30]);
        // Asphalt deck (darker when wet)
        const asphaltShade = weather.rainIntensity > 0 ? 0.10 : 0.16;
        drawBox(cx, y - 0.08, z + segLen * 0.5, 0, yaw, 0, 22, 0.16, segLen + 1.5, [asphaltShade, asphaltShade + 0.01, asphaltShade + 0.03]);
        // Double yellow center line
        drawBox(cx, y + 0.02, z + segLen * 0.5, 0, yaw, 0, 0.32, 0.04, segLen + 1.0, [0.92, 0.72, 0.18], 0.08);
        // White edge lines
        drawBox(cx + rightX * 10.6, y + 0.02, z + segLen * 0.5 + rightZ * 10.6, 0, yaw, 0, 0.24, 0.04, segLen + 1.0, [0.88, 0.88, 0.90], 0.04);
        drawBox(cx - rightX * 10.6, y + 0.02, z + segLen * 0.5 - rightZ * 10.6, 0, yaw, 0, 0.24, 0.04, segLen + 1.0, [0.88, 0.88, 0.90], 0.04);
        // Dashed white lane dividers
        if (Math.abs(Math.floor(z / segLen)) % 2 === 0) {
          drawBox(cx + rightX * 5.2, y + 0.02, z + segLen * 0.5 + rightZ * 5.2, 0, yaw, 0, 0.22, 0.04, segLen * 0.45, [0.92, 0.92, 0.92], 0.05);
          drawBox(cx - rightX * 5.2, y + 0.02, z + segLen * 0.5 - rightZ * 5.2, 0, yaw, 0, 0.22, 0.04, segLen * 0.45, [0.92, 0.92, 0.92], 0.05);
        }
        // Guardrails along both shoulders
        drawBox(cx + rightX * 13.8, y + 0.55, z + segLen * 0.5 + rightZ * 13.8, 0, yaw, 0, 0.25, 0.45, segLen + 0.5, [0.58, 0.60, 0.64]);
        drawBox(cx - rightX * 13.8, y + 0.55, z + segLen * 0.5 - rightZ * 13.8, 0, yaw, 0, 0.25, 0.45, segLen + 0.5, [0.58, 0.60, 0.64]);
        // Highway streetlights every 4 segments
        if (Math.abs(Math.floor(z / segLen)) % 4 === 0) {
          const isDark = Math.sin(sunAngle) < 0.25;
          const lampEmissive = isDark ? 1.0 : 0.15;
          const side = Math.floor(z / segLen) % 8 === 0 ? 1 : -1;
          const px = cx + rightX * (14.4 * side);
          const pz = z + rightZ * (14.4 * side);
          drawBox(px, y + 4.2, pz, 0, yaw, 0, 0.22, 8.4, 0.22, [0.35, 0.37, 0.40]);
          drawBox(px - rightX * 1.4 * side, y + 8.3, pz - rightZ * 1.4 * side, 0, yaw, 0, 2.8, 0.18, 0.18, [0.35, 0.37, 0.40]);
          drawBox(px - rightX * 2.4 * side, y + 8.15, pz - rightZ * 2.4 * side, 0, yaw, 0, 0.65, 0.16, 0.35, [1.0, 0.90, 0.68], lampEmissive);
        }
      }

      // Roadside chunk props (trees & buildings).
      for (const chunk of chunks) {
        for (const p of chunk.props) {
          if (Math.hypot(p.x - vehicle.x, p.z - vehicle.z) > drawDistance * 0.95) continue;
          if (p.kind === 'building') {
            drawBox(p.x, p.y + p.h * 0.5, p.z, 0, p.rotY, 0, p.w, p.h, p.d, p.color);
          } else {
            const s = p.scale;
            drawBox(p.x, p.y + 1.6 * s, p.z, 0, 0, 0, 0.55 * s, 3.2 * s, 0.55 * s, [0.34, 0.22, 0.14]);
            drawBox(p.x, p.y + 4.4 * s, p.z, 0, p.rotY, 0, 3.2 * s, 3.6 * s, 3.2 * s, [0.13 * p.colorTint, 0.30 * p.colorTint, 0.14 * p.colorTint]);
          }
        }
      }

      // Traffic & Police vehicles.
      for (const t of traffic) {
        if (Math.hypot(t.x - vehicle.x, t.z - vehicle.z) > drawDistance * 0.9) continue;
        drawBox(t.x, t.y + 0.72, t.z, 0, t.heading, 0, 1.9, 0.85, 4.6, t.color);
        drawBox(t.x, t.y + 1.32, t.z - 0.15, 0, t.heading, 0, 1.65, 0.65, 2.3, t.isPolice ? [0.92, 0.92, 0.95] : [0.14, 0.16, 0.20]);
        if (t.isPolice) {
          const flash = Math.sin(t.sirenPhase) > 0;
          drawBox(t.x - 0.35, t.y + 1.72, t.z - 0.1, 0, t.heading, 0, 0.55, 0.18, 0.35, flash ? [1, 0.15, 0.15] : [0.2, 0.05, 0.05], flash ? 0.9 : 0);
          drawBox(t.x + 0.35, t.y + 1.72, t.z - 0.1, 0, t.heading, 0, 0.55, 0.18, 0.35, !flash ? [0.15, 0.45, 1] : [0.05, 0.08, 0.2], !flash ? 0.9 : 0);
        }
      }

      // Player vehicle (hidden in hood cam).
      if (cameraMode !== 2) {
        const spec = vehicle.spec;
        const halfL = spec.lengthM * 0.5;
        const halfW = spec.widthM * 0.5;
        // Main chassis
        drawBox(vehicle.x, vehicle.y + 0.68, vehicle.z, vehicle.pitch, vehicle.heading, vehicle.roll, spec.widthM, 0.62, spec.lengthM, spec.color);
        // Cabin / glasshouse
        drawBox(vehicle.x, vehicle.y + 1.18, vehicle.z - sinH * 0.25, vehicle.pitch, vehicle.heading, vehicle.roll, spec.widthM * 0.84, 0.54, spec.lengthM * 0.48, [0.10, 0.14, 0.20]);
        // Four wheels
        const wbHalf = spec.wheelbaseM * 0.5;
        const twHalf = spec.trackWidthM * 0.5;
        const wOff = [
          [-twHalf, wbHalf, vehicle.steerAngle],
          [ twHalf, wbHalf, vehicle.steerAngle],
          [-twHalf, -wbHalf, 0],
          [ twHalf, -wbHalf, 0],
        ];
        for (const [ox, oz, st] of wOff) {
          const wx = vehicle.x + cosH * ox + sinH * oz;
          const wz = vehicle.z - sinH * ox + cosH * oz;
          drawBox(wx, vehicle.y + spec.wheelRadiusM, wz, vehicle.wheelSpinAngle, vehicle.heading + st, 0, 0.28, spec.wheelRadiusM * 2, spec.wheelRadiusM * 2, [0.10, 0.10, 0.12]);
        }
        // Headlights (brighter at dusk/night)
        const hlEmissive = Math.sin(sunAngle) < 0.25 ? 1.0 : 0.45;
        drawBox(vehicle.x - cosH * (halfW - 0.3) + sinH * halfL, vehicle.y + 0.70, vehicle.z + sinH * (halfW - 0.3) + cosH * halfL, 0, vehicle.heading, 0, 0.38, 0.14, 0.08, [1.0, 0.96, 0.82], hlEmissive);
        drawBox(vehicle.x + cosH * (halfW - 0.3) + sinH * halfL, vehicle.y + 0.70, vehicle.z - sinH * (halfW - 0.3) + cosH * halfL, 0, vehicle.heading, 0, 0.38, 0.14, 0.08, [1.0, 0.96, 0.82], hlEmissive);
        // Brake lights / taillights
        const brakeGlow = vehicle.brake > 0.05 ? 1.0 : 0.25;
        drawBox(vehicle.x - cosH * 0.68 - sinH * halfL, vehicle.y + 0.72, vehicle.z + sinH * 0.68 - cosH * halfL, 0, vehicle.heading, 0, 0.42, 0.16, 0.1, [0.95, 0.08, 0.08], brakeGlow);
        drawBox(vehicle.x + cosH * 0.68 - sinH * halfL, vehicle.y + 0.72, vehicle.z - sinH * 0.68 - cosH * halfL, 0, vehicle.heading, 0, 0.42, 0.16, 0.1, [0.95, 0.08, 0.08], brakeGlow);
        // Rear spoiler for performance cars
        if (spec.downforceCoeff > 0.2) {
          drawBox(vehicle.x - sinH * (halfL - 0.25), vehicle.y + 1.12, vehicle.z - cosH * (halfL - 0.25), 0, vehicle.heading, 0, spec.widthM * 0.92, 0.08, 0.35, spec.accentColor);
        }
      }

      // Dynamic rain streak particles around camera when weather is rain.
      if (weather.rainIntensity > 0) {
        const now = (typeof performance !== 'undefined' ? performance.now() : 0) * 0.025;
        for (let i = 0; i < 48; i++) {
          const rx = Math.sin(i * 12.9898) * 18;
          const rz = Math.cos(i * 78.233) * 24 + 10;
          const ry = ((i * 2.7 - now) % 12 + 12) % 12;
          drawBox(camX + rx, camY - 2 + ry, camZ + rz, 0, 0, 0.08, 0.03, 0.95, 0.03, [0.76, 0.84, 0.94], 0.45);
        }
      }

      gl.bindVertexArray(null);
    },
  };
}
