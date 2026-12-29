// Drive America — WebGL2 shader programs (tasks 3.1.2.1, 5.1, 5.2, 5.9, 7.4).
// GLSL ES 3.00 with explicit attribute locations, so the CPU-side vertex layout
// in DA.renderBuffer and the GPU-side declarations can never drift apart (a
// silent-blank-screen class of bug). One forward-rendering surface program for
// terrain/roads/vehicles, an instanced prop program with procedural facades, an
// animated sky dome, and a soft contact-shadow program.
DA.renderShaders3D = (function () {
  "use strict";

  const VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aUv;
uniform mat4 uViewProj;
uniform mat4 uModel;
uniform float uWave;
uniform float uTime;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vColor;
out vec2 vUv;
void main() {
  vec3 p = aPosition;
  if (uWave > 0.5) {
    p.y += sin(uTime * 0.9 + p.x * 0.12) * 0.09 + cos(uTime * 1.3 + p.z * 0.1) * 0.07;
  }
  vec4 world = uModel * vec4(p, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNormal);
  vColor = aColor;
  vUv = aUv;
  gl_Position = uViewProj * world;
}`;

  const FS = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vColor;
in vec2 vUv;
out vec4 fragColor;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
uniform vec3 uFogColor;
uniform vec2 uFogRange;      // near, far
uniform float uFogDensity;
uniform float uEmissive;
uniform float uWet;
uniform float uWave;
uniform float uGrain;
uniform float uNight;
uniform vec3 uTint;
uniform float uFacade;       // 0 = plain surface, 1 = windowed building facade

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec3 n = normalize(vNormal);
  if (uWave > 0.5) {
    float sx = cos(uTime * 0.9 + vWorld.x * 0.12) * 0.12;
    float sz = -sin(uTime * 1.3 + vWorld.z * 0.1) * 0.12;
    n = normalize(vec3(n.x + sx, max(0.35, n.y), n.z + sz));
  }
  vec3 base = vColor * uTint;

  // Procedural grain: breaks up flat shading with zero texture memory.
  float grain = vnoise(vWorld.xz * 0.35) * 0.5 + vnoise(vWorld.xz * 2.7) * 0.5;
  base *= 1.0 + (grain - 0.5) * uGrain;

  // Night windows on vertical facade surfaces.
  if (uFacade > 0.5) {
    float vertical = 1.0 - abs(n.y);
    float u = vWorld.x * 0.6 + vWorld.z * 0.35;
    float v = vWorld.y * 0.5;
    vec2 cellId = floor(vec2(u, v));
    float pane = step(0.16, fract(u)) * step(fract(u), 0.84) * step(0.2, fract(v)) * step(fract(v), 0.8);
    float lit = step(0.55, hash21(cellId * 7.13 + vec2(3.7, 1.9)));
    vec3 glass = mix(vec3(0.05, 0.07, 0.10), vec3(1.0, 0.82, 0.5) * (0.25 + uNight * 0.9), lit * uNight + 0.06);
    base = mix(base, glass, pane * vertical * 0.82);
  }

  float ndl = max(dot(n, normalize(uSunDir)), 0.0);
  float hemi = 0.5 + 0.5 * n.y;
  // The floor keeps daytime geometry off the soot-black end of the palette,
  // but it has to fade out at night or it overrides lightingFromSky()'s
  // moonFloor entirely and every building stays sunlit at midnight.
  vec3 ambFloor = mix(vec3(0.30), vec3(0.045), uNight);
  vec3 ambient = max(mix(uGroundAmbient, uSkyAmbient, hemi), ambFloor);
  vec3 lit = base * (ambient + uSunColor * ndl);

  // Specular sheen; wet surfaces get a broad glossy sun reflection.
  vec3 v = normalize(uCamPos - vWorld);
  vec3 h = normalize(v + normalize(uSunDir));
  float rough = mix(0.85, 0.35, uWet);
  float spec = pow(max(dot(n, h), 0.0), mix(12.0, 90.0, 1.0 - rough)) * (0.08 + uWet * 0.55);
  lit += uSunColor * spec * step(0.0, ndl);

  // Night headlight pool: a soft cone in front of the camera.
  if (uNight > 0.01) {
    vec3 fwd = normalize(vec3(v.x, 0.0, v.z));
    float beam = max(dot(normalize(vWorld - uCamPos), fwd), 0.0);
    float pool = pow(beam, 8.0) * max(0.0, 1.0 - length(vWorld - uCamPos) / 45.0);
    lit += base * pool * uNight * 0.9;
  }

  lit = mix(lit, base, uEmissive);

  float dist = length(uCamPos - vWorld);
  float t = clamp((dist - uFogRange.x) / max(1.0, uFogRange.y - uFogRange.x), 0.0, 1.0);
  float fog = 1.0 - exp(-uFogDensity * t * (dist * 0.01 + 1.0));
  lit = mix(lit, uFogColor, clamp(fog, 0.0, 1.0));

  fragColor = vec4(pow(max(lit, vec3(0.0)), vec3(0.92)), 1.0);
}`;

  const SKY_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aUv;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec3 vDir;
void main() {
  vDir = aPosition;
  vec4 clip = uViewProj * uModel * vec4(aPosition, 1.0);
  gl_Position = clip.xyww;
}`;

  const SKY_FRAG = `#version 300 es
precision highp float;
in vec3 vDir;
out vec4 fragColor;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uTime;
uniform float uNight;
uniform float uOvercast;
uniform float uHaze;

float hash21(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) { s += vnoise(p) * amp; p *= 2.03; amp *= 0.5; }
  return s;
}

void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y, -0.2, 1.0);
  float t = pow(clamp(h * 1.15, 0.0, 1.0), 0.75);
  vec3 col = mix(uHorizon, uZenith, t);

  vec3 sd = normalize(uSunDir);
  float cosA = clamp(dot(dir, sd), 0.0, 1.0);
  col += uSunColor * (pow(cosA, 900.0) * 3.0 + pow(cosA, 24.0) * 0.35 + pow(cosA, 4.0) * 0.12);

  if (uNight > 0.02) {
    vec2 sp = dir.xz / max(0.12, abs(dir.y) + 0.35);
    vec2 cell = floor(sp * 220.0);
    float star = step(0.9965, hash21(cell));
    col += vec3(star) * uNight * (0.7 + 0.3 * sin(uTime * 2.0 + hash21(cell) * 30.0));
  }

  float band = clamp(dir.y * 3.2, 0.02, 1.0);
  vec2 cuv = vec2(dir.x / (band * 2.4 + 0.4) + uTime * 0.006, dir.z / (band * 2.4 + 0.4));
  float cloud = fbm(cuv * 1.7);
  float cover = clamp((cloud - (0.62 - uOvercast * 0.45)) * 4.0, 0.0, 1.0) * smoothstep(0.02, 0.35, dir.y);
  vec3 cloudLit = mix(vec3(0.92, 0.94, 0.98), uSunColor * 1.1, 0.35);
  cloudLit = mix(cloudLit * 0.42, cloudLit, 1.0 - uNight * 0.8);
  col = mix(col, cloudLit, cover * (0.55 + uOvercast * 0.45));

  col = mix(col, uHorizon, exp(-abs(dir.y) * 7.0) * uHaze * 0.8);
  fragColor = vec4(col, 1.0);
}`;

  // Instanced props: buildings, trees, poles, signage.
  const PROP_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aUv;
layout(location = 4) in vec4 aOffset;   // x, y, z, yaw
layout(location = 5) in vec4 aScale;    // sx, sy, sz, kind
layout(location = 6) in vec3 aTint;
uniform mat4 uViewProj;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vColor;
out vec2 vUv;
out float vKind;
void main() {
  vec3 s = vec3(aScale);
  vec3 p = aPosition * s;
  float c = cos(aOffset.w), sn = sin(aOffset.w);
  vec3 q = vec3(p.x * c + p.z * sn, p.y, p.z * c - p.x * sn);
  vec3 nw = vec3(aNormal.x * c + aNormal.z * sn, aNormal.y, aNormal.z * c - aNormal.x * sn);
  vec3 world = q + aOffset.xyz;
  vWorld = world;
  vNormal = normalize(nw);
  vColor = aColor * aTint;
  vUv = aUv;
  vKind = aScale.w;
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

  const PROP_FRAG = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vColor;
in vec2 vUv;
in float vKind;
out vec4 fragColor;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
uniform vec3 uFogColor;
uniform vec2 uFogRange;
uniform float uFogDensity;
uniform float uNight;
uniform float uWet;
uniform float uTime;

float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec3 n = normalize(vNormal);
  vec3 base = vColor;

  // kind 1 = building facade with window grid; 2 = foliage; 3 = metal; 4 = road sign
  float vertical = 1.0 - abs(n.y);
  if (vKind > 0.5 && vKind < 1.5 && vertical > 0.35) {
    float u = vWorld.x * 0.6 + vWorld.z * 0.35;
    float v = vWorld.y * 0.5;
    vec2 cellId = floor(vec2(u, v));
    float pane = step(0.18, fract(u)) * step(fract(u), 0.84) * step(0.22, fract(v)) * step(fract(v), 0.78);
    float lit = step(0.52, hash21(cellId * 3.7 + vec2(11.3, 7.1)));
    vec3 glass = mix(vec3(0.05, 0.07, 0.10), vec3(1.0, 0.84, 0.55) * (0.2 + uNight), lit * (0.12 + uNight));
    base = mix(base, glass, pane * 0.85);
  } else if (vKind > 1.5 && vKind < 2.5) {
    // Foliage: clumping noise gives canopy volume without geometry.
    float clump = hash21(floor(vWorld.xz * 1.7) + floor(vWorld.y * 2.3) * 0.5);
    base *= 0.78 + clump * 0.42;
  } else if (vKind > 3.5 && vKind < 4.5) {
    float band = step(0.45, fract(vWorld.y * 0.9));
    base = mix(base, vec3(0.75, 0.72, 0.10), band * 0.6);
  }

  float ndl = max(dot(n, normalize(uSunDir)), 0.0);
  float hemi = 0.5 + 0.5 * n.y;
  // The floor keeps daytime geometry off the soot-black end of the palette,
  // but it has to fade out at night or it overrides lightingFromSky()'s
  // moonFloor entirely and every building stays sunlit at midnight.
  vec3 ambFloor = mix(vec3(0.30), vec3(0.045), uNight);
  vec3 ambient = max(mix(uGroundAmbient, uSkyAmbient, hemi), ambFloor);
  vec3 lit = base * (ambient + uSunColor * ndl);
  vec3 v = normalize(uCamPos - vWorld);
  vec3 h = normalize(v + normalize(uSunDir));
  lit += uSunColor * pow(max(dot(n, h), 0.0), 24.0) * (0.04 + uWet * 0.18);

  float dist = length(uCamPos - vWorld);
  float t = clamp((dist - uFogRange.x) / max(1.0, uFogRange.y - uFogRange.x), 0.0, 1.0);
  float fog = 1.0 - exp(-uFogDensity * t * (dist * 0.01 + 1.0));
  lit = mix(lit, uFogColor, clamp(fog, 0.0, 1.0));
  fragColor = vec4(pow(max(lit, vec3(0.0)), vec3(0.92)), 1.0);
}`;

  const SHADOW_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aUv;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vColor;
out vec2 vUv;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz; vNormal = aNormal; vColor = aColor; vUv = aUv;
  gl_Position = uViewProj * world;
}`;

  const SHADOW_FRAG = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vColor;
in vec2 vUv;
out vec4 fragColor;
uniform float uAlpha;
void main() {
  vec2 d = vUv * 2.0 - 1.0;
  float r = length(d);
  if (r > 1.0) discard;
  float f = clamp(1.0 - r, 0.0, 1.0);
  float a = f * f * (3.0 - 2.0 * f) * 0.42 * uAlpha;
  fragColor = vec4(0.0, 0.0, 0.0, a);
}`;

  const UNIFORMS = {
    surface: ["uViewProj", "uModel", "uCamPos", "uSunDir", "uSunColor", "uSkyAmbient",
      "uGroundAmbient", "uFogColor", "uFogRange", "uFogDensity", "uEmissive",
      "uWet", "uWave", "uGrain", "uNight", "uTime", "uTint", "uFacade"],
    props: ["uViewProj", "uCamPos", "uSunDir", "uSunColor", "uSkyAmbient", "uGroundAmbient",
      "uFogColor", "uFogRange", "uFogDensity", "uNight", "uWet", "uTime"],
    sky: ["uViewProj", "uModel", "uZenith", "uHorizon", "uSunDir", "uSunColor", "uTime", "uNight", "uOvercast", "uHaze"],
    shadow: ["uViewProj", "uModel", "uAlpha"],
  };

  const ATTRIBUTES = {
    shared: ["aPosition", "aNormal", "aColor", "aUv"],
    props: ["aPosition", "aNormal", "aColor", "aUv", "aOffset", "aScale", "aTint"],
  };

  // Light parameters derived from the sky state (single source of truth).
  function lightingFromSky(skyParams, weatherState) {
    const tod = skyParams.timeOfDay;
    const night = tod < 0.23 || tod > 0.77 ? 1 : (tod < 0.28 ? (0.28 - tod) / 0.05 : tod > 0.72 ? (tod - 0.72) / 0.05 : 0);
    const sunUp = Math.max(0, skyParams.sunDir[1]);
    // Ambient floor: moonlight plus sky bounce. Without it a dawn or night
    // scene renders as a black void instead of a dark blue one.
    const moonFloor = 0.10 + 0.22 * (1 - night);
    const cloud = weatherState === "cloudy" ? 0.55 : weatherState === "rain" ? 0.78 : weatherState === "fog" ? 0.85 : weatherState === "snow" ? 0.72 : 0.1;
    const dim = 1 - cloud * 0.5;
    const ambientScale = 0.42 + 0.5 * sunUp;
    // The sun must stop lighting the scene once it is below the horizon. sunDir
    // keeps a horizontal component after sunset, and a vertical building facade
    // has n.y = 0, so dot(n, sunDir) stays strongly positive: without this gate
    // the far skyline was lit gold at midnight by a sun that had already set.
    const dayGate = Math.max(0, Math.min(1, (skyParams.sunDir[1] + 0.04) / 0.16));
    const sunScale = dim * dayGate;
    return {
      sunDir: skyParams.sunDir,
      sunColor: [
        skyParams.sunColor[0] * (0.5 + 0.6 * sunUp) * sunScale,
        skyParams.sunColor[1] * (0.47 + 0.61 * sunUp) * sunScale,
        skyParams.sunColor[2] * (0.44 + 0.62 * sunUp) * sunScale,
      ],
      skyAmbient: [
        skyParams.zenith[0] * ambientScale + moonFloor * 0.9,
        skyParams.zenith[1] * ambientScale + moonFloor,
        skyParams.zenith[2] * ambientScale + moonFloor * 1.3,
      ],
      groundAmbient: [
        0.05 + 0.04 * dim + moonFloor * 0.5,
        0.055 + 0.04 * dim + moonFloor * 0.5,
        0.045 + 0.03 * dim + moonFloor * 0.55,
      ],
      fogColor: [
        skyParams.horizon[0] * 0.8 + 0.2 * (skyParams.zenith[0] + 0.35),
        skyParams.horizon[1] * 0.8 + 0.2 * (skyParams.zenith[1] + 0.38),
        skyParams.horizon[2] * 0.8 + 0.2 * (skyParams.zenith[2] + 0.42),
      ],
      night: Math.max(0, Math.min(1, night)),
      overcast: weatherState === "cloudy" ? 0.55 : weatherState === "rain" ? 0.85 : weatherState === "fog" ? 0.9 : weatherState === "snow" ? 0.8 : 0.12,
      haze: skyParams.haze,
    };
  }

  function fogRange(viewDistance, weatherState) {
    const base = viewDistance || 900;
    // near/far are distances in metres; density shapes the falloff curve. Clear
    // weather must stay readable to the draw distance, so the near plane sits at
    // half the view distance and the density is gentle.
    if (weatherState === "fog") return { near: base * 0.05, far: base * 0.5, density: 2.2 };
    if (weatherState === "rain") return { near: base * 0.2, far: base * 0.85, density: 1.5 };
    if (weatherState === "snow") return { near: base * 0.16, far: base * 0.75, density: 1.6 };
    if (weatherState === "cloudy") return { near: base * 0.3, far: base, density: 1.0 };
    return { near: base * 0.4, far: base * 1.15, density: 0.85 };
  }

  return {
    VS, FS, SKY_VERT, SKY_FRAG, SHADOW_VERT, SHADOW_FRAG, PROP_VERT, PROP_FRAG,
    UNIFORMS, ATTRIBUTES, lightingFromSky, fogRange,
  };
})();
