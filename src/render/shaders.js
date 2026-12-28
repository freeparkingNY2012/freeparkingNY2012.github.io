export const WORLD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aMatId;

uniform mat4 uViewProj;
out vec3 vNormal;
out vec3 vColor;
out vec3 vWorldPos;
out float vMatId;

void main() {
  vWorldPos = aPos;
  vNormal = aNormal;
  vColor = aColor;
  vMatId = aMatId;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const WORLD_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vColor;
in vec3 vWorldPos;
in float vMatId;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyTop;
uniform vec3 uSkyBot;
uniform float uFogDensity;
uniform float uAmbient;
uniform float uWetness;
uniform float uIsNight;
uniform vec3 uPlayerPos;
uniform vec2 uPlayerFwd;

out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 H = normalize(L + V);

  vec3 baseCol = vColor;
  float roughness = 0.72;
  float emissive = 0.0;

  // Material ID: 0=default/prop, 1=asphalt, 2=terrain, 3=car paint, 4=emissive/light, 5=building, 6=shadow
  if (vMatId > 5.5) {
    // Grounded contact shadow decal
    outColor = vec4(vec3(0.04, 0.05, 0.06), 1.0);
    return;
  } else if (vMatId > 4.5) {
    // Building facade with procedural lit/dark window grid
    vec2 wuv = vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y) * 0.42;
    vec2 cell = fract(wuv);
    float winMask = step(0.22, cell.x) * step(cell.x, 0.78) * step(0.26, cell.y) * step(cell.y, 0.74) * (1.0 - step(0.8, abs(N.y)));
    float litSeed = hash21(floor(wuv));
    if (winMask > 0.5) {
      if (uIsNight > 0.5 && litSeed > 0.48) {
        baseCol = vec3(1.0, 0.86, 0.54);
        emissive = 0.9;
      } else {
        baseCol = mix(uSkyTop, uSkyBot, 0.55) * 0.55;
        roughness = 0.14;
      }
    }
  } else if (vMatId > 3.5) {
    emissive = 1.0;
    roughness = 0.2;
  } else if (vMatId > 2.5) {
    // Car clearcoat paint
    roughness = 0.16;
  } else if (vMatId > 1.5) {
    // Terrain macro + micro procedural variation
    float n1 = noise2(vWorldPos.xz * 0.045);
    float n2 = noise2(vWorldPos.xz * 0.35);
    baseCol *= (0.82 + 0.28 * n1 + 0.10 * n2);
    roughness = 0.92;
  } else if (vMatId > 0.5) {
    // Asphalt aggregate grain & subtle tire track wear
    float grain = noise2(vWorldPos.xz * 2.8);
    float patchN = noise2(vWorldPos.xz * 0.09);
    baseCol *= (0.86 + 0.18 * grain + 0.10 * patchN);
    roughness = mix(0.68, 0.18, uWetness);
  }

  float ndotl = max(dot(N, L), 0.0);
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(vec3(0.14, 0.16, 0.20), uSkyBot, hemi) * uAmbient;

  float specPower = mix(128.0, 10.0, roughness);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  float spec = pow(max(dot(N, H), 0.0), specPower) * ndotl * mix(0.65, 0.08, roughness);
  vec3 envRefl = mix(uSkyBot, uSkyTop, clamp(reflect(-V, N).y, 0.0, 1.0)) * fresnel * mix(0.48, 0.04, roughness);

  // Player headlight illumination cone on road/terrain at night
  vec3 headlightAdd = vec3(0.0);
  if (uIsNight > 0.5 && vMatId < 3.5) {
    vec2 toFrag = vWorldPos.xz - uPlayerPos.xz;
    float d = length(toFrag);
    if (d < 68.0 && d > 0.5) {
      float fwdDot = dot(normalize(toFrag), normalize(uPlayerFwd));
      float cone = smoothstep(0.76, 0.96, fwdDot);
      float atten = 1.0 / (1.0 + d * d * 0.0022);
      headlightAdd = vec3(1.0, 0.94, 0.78) * cone * atten * 0.95;
    }
  }

  vec3 lit = baseCol * (ambient + uSunColor * ndotl * 0.92 + headlightAdd) + uSunColor * spec + envRefl;
  lit = mix(lit, baseCol * 1.15, emissive);

  // Wet road horizon reflection glint
  if (uWetness > 0.05 && vMatId > 0.5 && vMatId < 1.5) {
    lit += uSkyBot * fresnel * uWetness * 0.35;
  }

  float dist = length(uCamPos - vWorldPos);
  float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.38));
  fogFactor = clamp(fogFactor, 0.0, 1.0);
  vec3 fogColor = mix(uSkyBot, uSkyTop, 0.18);

  outColor = vec4(mix(lit, fogColor, fogFactor), 1.0);
}
`;
