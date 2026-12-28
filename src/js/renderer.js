// Custom WebGL2 renderer (Phase 5, ADR-002). No external libraries, no textures shipped:
// all surface detail is procedural in shaders. Shared "lit" shader family with part codes:
// 0 paint · 1 glass · 2 trim · 3 tire · 4 rim · 5 headlamp · 6 taillamp · 7 foliage · 8 trunk
// 9 building · 10 lamp head · 11 barrier metal · 12 sign · 13 rock · 14 police lightbar
// 20 terrain · 21 road · 22 plain asphalt disc

import { mat4Perspective, mat4LookAt, mat4Multiply, mat4Compose, mat4Normal, mat4Identity } from './math3d.js';
import { clamp } from './rng.js';

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function toLinear(c) { return c.map((x) => Math.pow(x, 2.2)); }

function mat4Ortho(l, r, b, t, n, f) {
  const o = new Float32Array(16);
  o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n);
  o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1;
  return o;
}

// ---------- geometry builder ----------
class Geom {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.part = []; this.idx = []; }
  vert(x, y, z, nx, ny, nz, u, v, color, part) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v);
    this.col.push(color[0], color[1], color[2]); this.part.push(part);
    return this.pos.length / 3 - 1;
  }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  box(cx, cy, cz, w, h, d, color, part, rotY = 0) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const cs = Math.cos(rotY), sn = Math.sin(rotY);
    const R = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const faces = [
      { n: [0, 0, 1], p: [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]] },
      { n: [0, 0, -1], p: [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]] },
      { n: [1, 0, 0], p: [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]] },
      { n: [-1, 0, 0], p: [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]] },
      { n: [0, 1, 0], p: [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]] },
      { n: [0, -1, 0], p: [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]] },
    ];
    for (const f of faces) {
      const rn = [f.n[0] * cs + f.n[2] * sn, f.n[1], -f.n[0] * sn + f.n[2] * cs];
      const ids = f.p.map((p, i) => {
        const rp = R(p[0], p[1], p[2]);
        return this.vert(rp[0], rp[1], rp[2], rn[0], rn[1], rn[2], (i % 2), (i > 1 ? 1 : 0), color, part);
      });
      this.quad(ids[0], ids[1], ids[2], ids[3]);
    }
    return this;
  }
  // cabin frustum: bottom rect -> smaller top rect shifted in z
  frustum(cx, baseY, cz, wBot, dBot, wTop, dTop, h, topShiftZ, color, part) {
    const y0 = baseY, y1 = baseY + h;
    const b = [[-wBot / 2, y0, -dBot / 2], [wBot / 2, y0, -dBot / 2], [wBot / 2, y0, dBot / 2], [-wBot / 2, y0, dBot / 2]];
    const t = [[-wTop / 2, y1, -dTop / 2 + topShiftZ], [wTop / 2, y1, -dTop / 2 + topShiftZ], [wTop / 2, y1, dTop / 2 + topShiftZ], [-wTop / 2, y1, dTop / 2 + topShiftZ]];
    const all = [...b.map((p) => [p[0] + cx, p[1], p[2] + cz]), ...t.map((p) => [p[0] + cx, p[1], p[2] + cz])];
    const faceIdx = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]];
    for (const f of faceIdx) {
      const p0 = all[f[0]], p1 = all[f[1]], p2 = all[f[2]];
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (f[4] === 7 && ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const center = [0, 1, 2, 3].map((i) => {
        const a = all[f[i]];
        return this.vert(a[0], a[1], a[2], nx, ny, nz, (i % 2), (i > 1 ? 1 : 0), color, part);
      });
      this.quad(center[0], center[1], center[2], center[3]);
    }
    return this;
  }
  cylinderY(cx, cy, cz, r, h, seg, color, part, rTop = null) {
    const rt = rTop === null ? r : rTop;
    const rings = [];
    for (let ring = 0; ring < 2; ring++) {
      const y = cy + (ring === 0 ? 0 : h);
      const rr = ring === 0 ? r : rt;
      const ids = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        ids.push(this.vert(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr, Math.cos(a), 0, Math.sin(a), i / seg, ring, color, part));
      }
      rings.push(ids);
    }
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      this.quad(rings[0][i], rings[0][j], rings[1][j], rings[1][i]);
    }
    return this;
  }
  cone(cx, cy, cz, r, h, seg, color, part) {
    const tip = this.vert(cx, cy + h, cz, 0, 1, 0, 0.5, 1, color, part);
    const base = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      base.push(this.vert(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r, Math.cos(a) * 0.6, 0.5, Math.sin(a) * 0.6, i / seg, 0, color, part));
    }
    for (let i = 0; i < seg; i++) this.idx.push(base[i], base[(i + 1) % seg], tip);
    return this;
  }
  // wheel: axis along X, radius r, width w. Tire part3 + rim caps part4.
  wheel(r, w, colorTire, colorRim) {
    const seg = 14;
    const left = [], right = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const ny = Math.cos(a), nz = Math.sin(a);
      left.push(this.vert(-w / 2, ny * r, nz * r, 0, ny, nz, i / seg, 0, colorTire, 3));
      right.push(this.vert(w / 2, ny * r, nz * r, 0, ny, nz, i / seg, 0, colorTire, 3));
    }
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      this.quad(left[i], right[i], right[j], left[j]);
    }
    for (const side of [-1, 1]) {
      const cx = side * w / 2;
      const center = this.vert(cx, 0, 0, side, 0, 0, 0.5, 0.5, colorRim, 4);
      const ring = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        ring.push(this.vert(cx, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, side, 0, 0, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, colorRim, 4));
      }
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg;
        if (side > 0) this.idx.push(center, ring[i], ring[j]); else this.idx.push(center, ring[j], ring[i]);
      }
    }
    return this;
  }
}

// ---------- shaders ----------
const STD_VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUV; layout(location=3) in vec3 aColor; layout(location=4) in float aPart;
#ifdef INSTANCED
layout(location=5) in vec4 iM0; layout(location=6) in vec4 iM1; layout(location=7) in vec4 iM2; layout(location=8) in vec4 iM3;
#endif
uniform mat4 uModel; uniform mat4 uNormalMat; uniform mat4 uViewProj; uniform mat4 uShadowVP;
out vec3 vWorld; out vec3 vNorm; out vec2 vUV; out vec3 vColor; out float vPart; out vec4 vShadowPos;
void main(){
  vec4 wp;
  #ifdef INSTANCED
    mat4 im = mat4(iM0,iM1,iM2,iM3);
    wp = uModel * im * vec4(aPos,1.0);
    vNorm = mat3(uNormalMat) * (mat3(im) * aNorm);
  #else
    wp = uModel * vec4(aPos,1.0);
    vNorm = mat3(uNormalMat) * aNorm;
  #endif
  vWorld = wp.xyz; vUV = aUV; vColor = aColor; vPart = aPart;
  vShadowPos = uShadowVP * wp;
  gl_Position = uViewProj * wp;
}`;

const STD_FRAG = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNorm; in vec2 vUV; in vec3 vColor; in float vPart; out vec4 outColor;
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uSkyAmb; uniform vec3 uGndAmb;
uniform vec3 uCamPos; uniform vec3 uFogColor; uniform float uFogDensity;
uniform vec3 uPaint; uniform float uWet; uniform float uNight; uniform float uBrake;
uniform float uHeadlightOn; uniform float uTime; uniform float uPolice;
uniform vec3 uSpotPos; uniform vec3 uSpotDir; uniform float uSpotOn;
uniform sampler2DShadow uShadowMap; uniform float uShadowOn;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return vnoise(p)*0.55 + vnoise(p*2.13)*0.28 + vnoise(p*4.41)*0.17; }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
float shadowFactor(vec4 sp){
  if(uShadowOn < 0.5) return 1.0;
  vec3 proj = sp.xyz / sp.w;
  proj = proj*0.5 + 0.5;
  if(proj.x<0.0||proj.x>1.0||proj.y<0.0||proj.y>1.0||proj.z>1.0) return 1.0;
  float s = 0.0;
  float texel = 1.0/2048.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
    s += texture(uShadowMap, vec3(proj.xy + vec2(float(x),float(y))*texel, proj.z - 0.0018));
  }
  return s/9.0;
}
void main(){
  vec3 N = normalize(vNorm);
  vec3 V = normalize(uCamPos - vWorld);
  float part = vPart;
  vec3 base = vColor;
  float roughness = 0.85; float specAmt = 0.25; float metal = 0.0;
  float emissive = 0.0; vec3 emissiveCol = vec3(0.0);

  if(part < 0.5){ // car paint
    base = uPaint; roughness = 0.32; specAmt = 1.15; metal = 0.15;
  } else if(part < 1.5){ // glass
    base = vec3(0.05,0.08,0.11); roughness = 0.08; specAmt = 1.4;
  } else if(part < 2.5){ // trim
    base = vec3(0.035); roughness = 0.9; specAmt = 0.08;
  } else if(part < 3.5){ // tire
    base = vec3(0.03); roughness = 0.96; specAmt = 0.04;
  } else if(part < 4.5){ // rim
    base = vec3(0.45,0.46,0.48); roughness = 0.35; specAmt = 0.9; metal = 0.7;
  } else if(part < 5.5){ // headlamp
    base = vec3(0.55,0.58,0.55); emissive = mix(0.12, 2.6, uHeadlightOn); emissiveCol = vec3(1.0,0.93,0.75);
    roughness = 0.2; specAmt = 0.8;
  } else if(part < 6.5){ // taillamp
    base = vec3(0.25,0.02,0.02); emissive = 0.7 + uBrake*2.2; emissiveCol = vec3(1.0,0.08,0.06);
    roughness = 0.25; specAmt = 0.6;
  } else if(part < 7.5){ // foliage
    float n = fbm(vWorld.xz*0.55 + vWorld.y);
    base = vColor * (0.55 + 0.8*n); roughness = 0.95; specAmt = 0.03;
  } else if(part < 8.5){ // trunk
    base = vec3(0.23,0.15,0.09); roughness = 0.95; specAmt = 0.03;
  } else if(part < 9.5){ // building wall with windows
    base = vColor;
    float vert = sign(N.x) != 0.0 ? vWorld.z : vWorld.x;
    vec2 g = vec2(vert/2.6, vWorld.y/3.1);
    vec2 cell = floor(g);
    float win = step(0.35, fract(g.x)) * step(0.3, fract(g.y)) * step(fract(g.y), 0.78);
    float lit = step(0.72, hash(cell + floor(vWorld.xz*0.01)));
    float roofF = step(0.92, N.y);
    base = mix(base, vec3(0.16,0.15,0.14), roofF);
    vec3 winCol = mix(vec3(0.05,0.07,0.09), vec3(1.0,0.78,0.42), lit*uNight);
    base = mix(base, winCol, win*(1.0-roofF)*0.9);
    emissive = win*lit*uNight*0.9; emissiveCol = vec3(1.0,0.72,0.38);
    roughness = 0.85; specAmt = 0.12;
  } else if(part < 10.5){ // lamp head
    base = vec3(0.2); emissive = uNight*2.4; emissiveCol = vec3(1.0,0.8,0.5); roughness = 0.5; specAmt = 0.2;
  } else if(part < 11.5){ // barrier metal
    base = vColor; roughness = 0.45; specAmt = 0.7; metal = 0.4;
  } else if(part < 12.5){ // sign
    base = vColor; roughness = 0.55; specAmt = 0.35;
    float stripe = step(0.72, vUV.y)*step(vUV.y,0.9);
    base = mix(base, vec3(0.92), stripe*0.85);
  } else if(part < 13.5){ // rock
    float n = fbm(vWorld.xy*0.6 + vWorld.z);
    base = vColor*(0.6+0.7*n); roughness = 0.95; specAmt = 0.03;
  } else if(part < 14.5){ // police lightbar
    float phase = step(0.0, sin(uTime*9.0 + vUV.x*3.14159));
    vec3 c = mix(vec3(0.1,0.1,0.9), vec3(0.95,0.08,0.08), phase);
    base = c*0.3; emissive = uPolice * 2.6; emissiveCol = c; roughness = 0.3; specAmt = 0.5;
  } else if(part < 20.5){ // terrain
    float n1 = fbm(vWorld.xz*0.045);
    float n2 = fbm(vWorld.xz*0.35);
    vec3 grass = mix(vec3(0.10,0.20,0.05), vec3(0.20,0.30,0.09), n1);
    vec3 dirt = vec3(0.32,0.24,0.14);
    vec3 rock = vec3(0.30,0.29,0.28)*(0.7+0.6*n2);
    vec3 sand = vec3(0.45,0.38,0.24);
    base = mix(grass, dirt, smoothstep(0.55,0.78,n1));
    base = mix(base, sand, smoothstep(1.2,-1.0,vWorld.y)*0.7*smoothstep(0.4,0.7,n2));
    base = mix(base, rock, smoothstep(0.78,0.55,N.y));
    base *= 0.82 + 0.36*n2;
    roughness = 0.96; specAmt = 0.05;
  } else if(part < 21.5 || part > 21.5){ // ROAD or asphalt disc share base; markings only for exact 21
    float n = fbm(vWorld.xz*0.22);
    float n2 = vnoise(vWorld.xz*2.6);
    base = mix(vec3(0.055), vec3(0.11), n) * (0.85+0.3*n2);
    roughness = 0.92; specAmt = 0.10;
    if(abs(part-21.0) < 0.5){
      float across = vUV.x; float along = vUV.y;
      float wear = 0.75 + 0.5*vnoise(vWorld.xz*0.8);
      float edgeL = smoothstep(0.045,0.055,across)*smoothstep(0.085,0.075,across);
      float edgeR = smoothstep(0.955,0.945,across)*smoothstep(0.915,0.925,across);
      float type = vColor.r; // 0 highway,1 arterial,2 town,3 rural
      float center = 0.0; vec3 centerCol = vec3(0.85,0.62,0.08);
      float dash = step(0.5, fract(along/6.0));
      if(type < 2.5){
        center = smoothstep(0.468,0.478,across)*smoothstep(0.492,0.482,across)
               + smoothstep(0.508,0.518,across)*smoothstep(0.532,0.522,across);
      } else {
        center = smoothstep(0.478,0.488,across)*smoothstep(0.522,0.512,across)*dash;
      }
      float lane = 0.0;
      if(type < 0.5){
        float lanes = smoothstep(0.240,0.252,across)*smoothstep(0.262,0.250,across)
                    + smoothstep(0.738,0.750,across)*smoothstep(0.760,0.748,across);
        lane = lanes*dash;
      }
      float lines = clamp(edgeL+edgeR,0.0,1.0)*0.8*wear;
      base = mix(base, vec3(0.82), lines);
      base = mix(base, centerCol, clamp(center,0.0,1.0)*0.85*wear);
      base = mix(base, vec3(0.85), lane*0.75*wear);
      // polished tire tracks darken
      float polish = smoothstep(0.32,0.18,abs(across-0.36)) + smoothstep(0.32,0.18,abs(across-0.64));
      base *= 1.0 - 0.16*clamp(polish,0.0,1.0);
    }
  }
  if(part > 19.5 && part < 21.5){ // wet roads/terrain
    base *= 1.0 - 0.38*uWet;
    roughness = mix(roughness, 0.32, uWet*0.8);
    specAmt = mix(specAmt, 1.1, uWet*0.85);
  }

  float ndotl = max(dot(N, uSunDir), 0.0);
  float sh = shadowFactor(vShadowPos);
  vec3 hemi = mix(uGndAmb, uSkyAmb, N.y*0.5+0.5);
  vec3 col = base * (hemi + uSunColor * ndotl * sh);
  // specular (Blinn)
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N,H),0.0), mix(90.0, 10.0, roughness)) * specAmt * sh;
  float fres = pow(1.0 - max(dot(N,V),0.0), 3.0);
  col += uSunColor * spec * (1.0 + fres*1.5) * (0.35 + 0.65*metal + 0.35);
  // sky reflection tint on glass/paint at glancing angles
  if(part < 1.5 || (part < 0.5)){
    col += uSkyAmb * fres * 0.55 * specAmt;
  }
  // headlight spotlight
  if(uSpotOn > 0.5){
    vec3 Ld = uSpotPos - vWorld;
    float dist = length(Ld);
    vec3 L = Ld / max(dist, 0.001);
    float spotCos = dot(normalize(-L), normalize(uSpotDir));
    float cone = smoothstep(0.82, 0.94, spotCos);
    float att = cone * clamp(1.0 - dist/85.0, 0.0, 1.0);
    att *= att;
    float sdiff = max(dot(N,L),0.0);
    vec3 Hs = normalize(L+V);
    float sspec = pow(max(dot(N,Hs),0.0), 42.0) * specAmt;
    col += base * vec3(1.0,0.92,0.72) * (sdiff*1.9 + sspec) * att * 2.2 * sh;
  }
  col += emissiveCol * emissive;
  // fog (exp2 distance + slight height bias)
  float dist = length(uCamPos - vWorld);
  float f = 1.0 - exp(-uFogDensity*uFogDensity*dist*dist);
  col = mix(col, uFogColor, clamp(f,0.0,1.0));
  outColor = vec4(aces(col*1.12), 1.0);
}`;

const SHADOW_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
#ifdef INSTANCED
layout(location=5) in vec4 iM0; layout(location=6) in vec4 iM1; layout(location=7) in vec4 iM2; layout(location=8) in vec4 iM3;
#endif
uniform mat4 uModel; uniform mat4 uShadowVP;
void main(){
  #ifdef INSTANCED
    mat4 im = mat4(iM0,iM1,iM2,iM3);
    gl_Position = uShadowVP * uModel * im * vec4(aPos,1.0);
  #else
    gl_Position = uShadowVP * uModel * vec4(aPos,1.0);
  #endif
}`;

const SKY_VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNorm;
uniform mat4 uModel; uniform mat4 uViewProj;
out vec3 vDir;
void main(){ vec4 wp = uModel*vec4(aPos,1.0); vDir = aPos; gl_Position = uViewProj*wp; gl_Position.z = gl_Position.w; }`;
const SKY_FRAG = `#version 300 es
precision highp float;
in vec3 vDir; out vec4 outColor;
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uZenith; uniform vec3 uHorizon;
uniform float uNight; uniform float uTime; uniform float uCloudCover; uniform float uWetSky;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.12, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(max(h,0.0), 0.58));
  float sd = dot(d, uSunDir);
  col += uSunColor * pow(max(sd,0.0), 350.0) * 3.0;
  col += uSunColor * pow(max(sd,0.0), 24.0) * 0.28;
  col += uSunColor * smoothstep(0.9991,0.99955,sd) * 4.0;
  // procedural cloud layer projected on dome
  if(d.y > 0.015){
    vec2 cuv = d.xz/(d.y+0.18)*1.35 + vec2(uTime*0.006, uTime*0.0018);
    float cn = vnoise(cuv*1.6)*0.6 + vnoise(cuv*3.7)*0.4;
    float cov = smoothstep(1.0-uCloudCover, 1.18-uCloudCover, cn) * smoothstep(0.015,0.16,d.y);
    vec3 cloudCol = mix(uHorizon*1.05, vec3(0.92), 0.55) * (0.35 + 0.85*max(uZenith.r,0.06));
    cloudCol += uSunColor * pow(max(sd,0.0),6.0)*0.35;
    col = mix(col, cloudCol, cov*0.88);
  }
  // stars
  if(uNight > 0.03 && d.y > 0.02){
    vec3 sp = floor(d*220.0);
    float star = step(0.9985, hash(sp.xy + sp.z*17.0));
    col += vec3(star) * uNight * smoothstep(0.02,0.3,d.y) * (0.6+0.4*hash(sp.yz));
  }
  outColor = vec4(aces(col*1.12), 1.0);
}`;

const RAIN_VERT = `#version 300 es
layout(location=0) in vec4 aSeed; // x,z in [0,1), y phase, w len
uniform mat4 uViewProj; uniform vec3 uCamPos; uniform float uTime; uniform float uIntensity;
out float vA;
void main(){
  float box = 46.0;
  float fall = mod(aSeed.z*30.0 + uTime*22.0, 30.0);
  vec3 base = uCamPos + vec3((aSeed.x-0.5)*box, 17.0-fall, (aSeed.y-0.5)*box);
  // vertical streak: vertex position y component doubles as top/bottom via position.x sign trick
  vec3 p = base + vec3(0.18, aSeed.w, 0.0);
  vA = uIntensity * (0.25 + 0.45*aSeed.z);
  gl_Position = uViewProj * vec4(p,1.0);
}`;
const RAIN_FRAG = `#version 300 es
precision highp float;
in float vA; out vec4 o;
void main(){ o = vec4(vec3(0.62,0.70,0.82), vA); }`;

// ---------- GL helpers ----------
function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    console.error('shader error', log, src.slice(0, 400));
    throw new Error('Shader compile failed: ' + log);
  }
  return sh;
}
function withDefines(src, defines) {
  if (!defines) return src;
  // #version must remain the first statement in GLSL ES — insert defines after it.
  const nl = src.indexOf('\n');
  return nl === -1 ? src : src.slice(0, nl + 1) + defines + src.slice(nl + 1);
}
function makeProgram(gl, vs, fs, defines = '') {
  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, withDefines(vs, defines)));
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, withDefines(fs, defines)));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('Program link failed: ' + gl.getProgramInfoLog(prog));
  const uniforms = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(prog, i);
    uniforms[info.name] = gl.getUniformLocation(prog, info.name);
  }
  return { prog, uniforms };
}
function U(gl, P, name, kind, v) {
  const loc = P.uniforms[name];
  if (loc === null || loc === undefined) return;
  if (kind === 'f') gl.uniform1f(loc, v);
  else if (kind === '3f') gl.uniform3f(loc, v[0], v[1], v[2]);
  else if (kind === 'm4') gl.uniformMatrix4fv(loc, false, v);
  else if (kind === '1i') gl.uniform1i(loc, v);
}

// ---------- world geometry builders ----------
const TYPE_CODE = { highway: 0, arterial: 1, town: 2, rural: 3 };

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, depth: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    this.gl = gl;
    this.canvas = canvas;
    this.stats = { drawCalls: 0, triangles: 0 };
    this.progStd = makeProgram(gl, STD_VERT, STD_FRAG);
    this.progStdInst = makeProgram(gl, STD_VERT, STD_FRAG, '#define INSTANCED\n');
    this.progShadow = makeProgram(gl, SHADOW_VERT, '');
    this.progShadowInst = makeProgram(gl, SHADOW_VERT, '', '#define INSTANCED\n');
    this.progSky = makeProgram(gl, SKY_VERT, SKY_FRAG);
    this.rainProg = makeProgram(gl, RAIN_VERT, RAIN_FRAG);
    this._initShadow(2048);
    this._carGeomCache = new Map();
    this.worldGL = null;
    this._buildSkySphere();
    this._buildRain();
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  _initShadow(size) {
    const gl = this.gl;
    if (this.shadowTex) gl.deleteTexture(this.shadowTex);
    if (this.shadowFbo) gl.deleteFramebuffer(this.shadowFbo);
    this.shadowSize = size;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.shadowTex = tex; this.shadowFbo = fbo;
  }
  setShadowSize(size) { this._initShadow(size); }

  _uploadGeom(geom, instanced = false) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const mk = (arr, size, loc, type = gl.FLOAT) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, type, false, 0, 0);
      return b;
    };
    mk(geom.pos, 3, 0); mk(geom.nor, 3, 1); mk(geom.uv, 2, 2); mk(geom.col, 3, 3);
    const partBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, partBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.part), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 0, 0);
    if (geom.idx.length) {
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geom.idx), gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return { vao, count: geom.idx.length ? geom.idx.length : geom.pos.length / 3, indexed: geom.idx.length > 0, geom };
  }

  _makeInstanced(geom, matrices) {
    const gl = this.gl;
    const base = this._uploadGeom(geom, true);
    gl.bindVertexArray(base.vao);
    const data = new Float32Array(matrices.length * 16);
    matrices.forEach((m, i) => data.set(m, i * 16));
    for (let c = 0; c < 4; c++) {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      // column c of every matrix: stride 64 bytes
      const colData = new Float32Array(matrices.length * 4);
      for (let i = 0; i < matrices.length; i++) for (let j = 0; j < 4; j++) colData[i * 4 + j] = data[i * 16 + c * 4 + j];
      gl.bufferData(gl.ARRAY_BUFFER, colData, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(5 + c);
      gl.vertexAttribPointer(5 + c, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(5 + c, 1);
    }
    gl.bindVertexArray(null);
    return { ...base, instances: matrices.length };
  }

  _buildSkySphere() {
    const g = new Geom();
    const seg = 20, rings = 12;
    for (let j = 0; j <= rings; j++) {
      const phi = (j / rings) * Math.PI;
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        const x = Math.sin(phi) * Math.cos(th), y = Math.cos(phi), z = Math.sin(phi) * Math.sin(th);
        g.vert(x, y, z, x, y, z, i / seg, j / rings, [1, 1, 1], 0);
      }
    }
    const stride = seg + 1;
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = j * stride + i, b = a + 1, c = a + stride, d = c + 1;
      g.idx.push(a, c, b, b, c, d);
    }
    this.skyMesh = this._uploadGeom(g);
  }

  _buildRain() {
    const gl = this.gl;
    const N = 850;
    const data = new Float32Array(N * 2 * 4);
    let seed = 1234567;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < N; i++) {
      const x = rnd(), z = rnd(), ph = rnd(), len = 0.5 + rnd() * 0.9;
      data.set([x, z, ph, len], i * 8);
      data.set([x, z, ph, 0], i * 8 + 4);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.rainMesh = { vao, count: N * 2 };
  }

  buildWorld(world, props) {
    const gl = this.gl;
    // terrain
    const tg = new Geom();
    const SEG = 118, SIZE = 2620;
    const t0 = performanceSafeNow();
    for (let j = 0; j <= SEG; j++) {
      for (let i = 0; i <= SEG; i++) {
        const x = -SIZE / 2 + (i / SEG) * SIZE;
        const z = -SIZE / 2 + (j / SEG) * SIZE;
        const y = world.heightAt(x, z);
        const n = world.normalAt(x, z);
        tg.vert(x, y, z, n.x, n.y, n.z, x / 40, z / 40, [1, 1, 1], 20);
      }
    }
    for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) {
      const a = j * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1;
      tg.idx.push(a, c, b, b, c, d);
    }
    const terrainMesh = this._uploadGeom(tg);

    // roads ribbons + intersection discs
    const rg = new Geom();
    for (const road of world.roads) {
      const tc = TYPE_CODE[road.type] / 10; // encode type in color.r*10
      const colArr = [tc, 0, 0];
      const ss = road.samples;
      const n = road.closed ? ss.length : ss.length - 1;
      let prevCenter = null, prevLeft = null, prevRight = null;
      const pushRow = (s, cum) => {
        const hw = road.width / 2;
        const lx = s.x - s.dz * hw, lz = s.z + s.dx * hw;
        const rx = s.x + s.dz * hw, rz = s.z - s.dx * hw;
        // approximate up normal tilted by cross/longitudinal slope
        const nL = world.normalAt(lx, lz), nC = world.normalAt(s.x, s.z), nR = world.normalAt(rx, rz);
        const iL = rg.vert(lx, s.yLeft + 0.05, lz, nL.x, nL.y, nL.z, 0, cum, colArr, 21);
        const iC = rg.vert(s.x, s.y + 0.06, s.z, nC.x, nC.y, nC.z, 0.5, cum, colArr, 21);
        const iR = rg.vert(rx, s.yRight + 0.05, rz, nR.x, nR.y, nR.z, 1, cum, colArr, 21);
        return [iL, iC, iR];
      };
      const rows = [];
      for (let i = 0; i <= n; i++) {
        const s = ss[i % ss.length];
        rows.push(pushRow(s, s.cum !== undefined ? s.cum : i * 10));
      }
      if (road.closed) rows.push(rows[0]);
      for (let i = 0; i + 1 < rows.length; i++) {
        const [l0, c0, r0] = rows[i], [l1, c1, r1] = rows[i + 1];
        rg.idx.push(l0, l1, c0, c0, l1, c1, c0, c1, r0, r0, c1, r1);
      }
    }
    // intersection discs (plain asphalt, part 22)
    const discCenters = [];
    for (const x of world.arterialLines) for (const z of world.arterialLines) discCenters.push([x, z, 8.6]);
    for (const x of world.townLines) for (const z of world.townLines) discCenters.push([x, z, 7.2]);
    for (const [cx, cz, rad] of discCenters) {
      const s = world.surfaceAt(cx, cz);
      const cy = s.y + 0.07;
      const center = rg.vert(cx, cy, cz, 0, 1, 0, cx / 9, cz / 9, [1, 1, 1], 22);
      const ring = [];
      const SEG2 = 14;
      for (let i = 0; i < SEG2; i++) {
        const a = (i / SEG2) * Math.PI * 2;
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        const sy = world.surfaceAt(x, z).y + 0.07;
        ring.push(rg.vert(x, sy, z, 0, 1, 0, x / 9, z / 9, [1, 1, 1], 22));
      }
      for (let i = 0; i < SEG2; i++) rg.idx.push(center, ring[i], ring[(i + 1) % SEG2]);
    }
    const roadMesh = this._uploadGeom(rg);

    // props geometries
    const treeG = new Geom();
    treeG.cylinderY(0, 0, 0, 0.14, 1.6, 6, [0.30, 0.20, 0.11], 8);
    treeG.cone(0, 1.1, 0, 1.55, 3.4, 8, [0.16, 0.34, 0.10], 7);
    treeG.cone(0, 2.7, 0, 1.15, 2.6, 8, [0.20, 0.40, 0.12], 7);
    const treeMesh = this._makeInstanced(treeG, props.trees.map((t) =>
      mat4Compose(t.x, t.y - 0.15, t.z, t.rot, 0, 0, t.s, t.s * (0.85 + (t.tint || 0) * 0.4), t.s)));

    const rockG = new Geom();
    rockG.cone(0, 0, 0, 1.0, 0.8, 7, [0.38, 0.37, 0.36], 13);
    const rockMesh = this._makeInstanced(rockG, props.rocks.map((r) =>
      mat4Compose(r.x, r.y - 0.1, r.z, r.rot, 0, 0, r.s, r.s * 0.7, r.s)));

    const bColors = [[0.62, 0.55, 0.47], [0.52, 0.48, 0.50], [0.66, 0.58, 0.50], [0.48, 0.52, 0.58], [0.58, 0.50, 0.44]];
    const bldMeshes = bColors.map((col) => {
      const g = new Geom();
      g.box(0, 0.5, 0, 1, 1, 1, col, 9);
      const mats = props.buildings
        .filter((b) => Math.floor((b.tint || 0) * bColors.length) % bColors.length === bColors.indexOf(col))
        .map((b) => mat4Compose(b.x, b.y - 0.2, b.z, b.rot, 0, 0, b.w, b.h, b.d));
      return mats.length ? this._makeInstanced(g, mats) : null;
    }).filter(Boolean);
    const bldMesh = bldMeshes[0] || null;

    const lightG = new Geom();
    lightG.cylinderY(0, 0, 0, 0.07, 5.2, 6, [0.25, 0.26, 0.28], 11);
    lightG.box(0, 5.2, 0.9, 0.12, 0.14, 1.9, [0.25, 0.26, 0.28], 11);
    lightG.box(0, 5.1, 1.75, 0.30, 0.18, 0.55, [0.9, 0.85, 0.7], 10);
    const lightMesh = this._makeInstanced(lightG, props.lights.map((l) =>
      mat4Compose(l.x, l.y, l.z, l.rot, 0, 0)));

    const barrierG = new Geom();
    barrierG.box(0, 0.45, 0, 0.35, 0.9, 3.4, [0.55, 0.57, 0.60], 11);
    const barrierMesh = this._makeInstanced(barrierG, props.barriers.map((b) =>
      mat4Compose(b.x, b.y, b.z, b.rot, 0, 0)));

    const signG = new Geom();
    signG.cylinderY(0, 0, 0, 0.08, 3.4, 6, [0.30, 0.31, 0.33], 11);
    signG.box(0, 3.6, 0, 2.2, 1.1, 0.12, [0.05, 0.35, 0.16], 12);
    const signMesh = this._makeInstanced(signG, props.signs.map((s) =>
      mat4Compose(s.x, s.y, s.z, s.rot, 0, 0)));

    this.worldGL = { terrainMesh, roadMesh, treeMesh, rockMesh, bldMesh, lightMesh, barrierMesh, signMesh, buildMs: performanceSafeNow() - t0 };
    return this.worldGL;
  }

  carGeoms(def) {
    if (this._carGeomCache.has(def.id)) return this._carGeomCache.get(def.id);
    const gl = this.gl;
    const d = def.dims;
    const g = new Geom();
    const paintWhite = [1, 1, 1];
    const trim = [0.05, 0.05, 0.05];
    const bodyY = 0.24;
    g.box(0, bodyY + d.bodyHeight / 2, 0, d.width, d.bodyHeight, d.length, paintWhite, 0);
    // hood/deck shaping: slightly lower nose box
    g.box(0, bodyY + d.bodyHeight * 0.72, d.length / 2 - 0.32, d.width * 0.94, d.bodyHeight * 0.55, 0.65, paintWhite, 0);
    // bumpers / trim
    g.box(0, bodyY + 0.10, d.length / 2 + 0.04, d.width * 0.98, 0.24, 0.14, trim, 2);
    g.box(0, bodyY + 0.10, -d.length / 2 - 0.04, d.width * 0.98, 0.24, 0.14, trim, 2);
    g.box(0, bodyY + d.bodyHeight * 0.30, d.length / 2 + 0.02, d.width * 0.7, 0.16, 0.08, trim, 2); // grille
    // cabin glass frustum + roof
    const cabinBaseY = bodyY + d.bodyHeight * 0.78;
    g.frustum(0, cabinBaseY, -d.length * 0.04, d.width * 0.84, d.length * 0.46, d.width * 0.72, d.length * 0.30, d.cabinHeight, -0.18, [0.5, 0.55, 0.6], 1);
    g.box(0, cabinBaseY + d.cabinHeight + 0.03, -d.length * 0.04 - 0.18, d.width * 0.74, 0.07, d.length * 0.32, paintWhite, 0);
    // spoiler for some
    if (['corvette-c8', 'challenger-hellcat', 'gr-supra'].includes(def.id)) {
      g.box(0, bodyY + d.bodyHeight + 0.28, -d.length / 2 + 0.22, d.width * 0.9, 0.07, 0.34, trim, 2);
      g.box(-d.width * 0.3, bodyY + d.bodyHeight + 0.13, -d.length / 2 + 0.25, 0.08, 0.3, 0.1, trim, 2);
      g.box(d.width * 0.3, bodyY + d.bodyHeight + 0.13, -d.length / 2 + 0.25, 0.08, 0.3, 0.1, trim, 2);
    }
    // lights
    g.box(-d.width * 0.30, bodyY + d.bodyHeight * 0.62, d.length / 2 + 0.03, 0.42, 0.13, 0.07, [1, 0.97, 0.88], 5);
    g.box(d.width * 0.30, bodyY + d.bodyHeight * 0.62, d.length / 2 + 0.03, 0.42, 0.13, 0.07, [1, 0.97, 0.88], 5);
    g.box(0, bodyY + d.bodyHeight * 0.66, -d.length / 2 - 0.03, d.width * 0.82, 0.13, 0.07, [0.8, 0.05, 0.05], 6);
    // mirrors
    g.box(-d.width / 2 - 0.07, cabinBaseY + d.cabinHeight * 0.55, d.length * 0.16, 0.14, 0.1, 0.08, paintWhite, 0);
    g.box(d.width / 2 + 0.07, cabinBaseY + d.cabinHeight * 0.55, d.length * 0.16, 0.14, 0.1, 0.08, paintWhite, 0);
    const bodyMesh = this._uploadGeom(g);
    // wheels
    const wg = new Geom();
    wg.wheel(def.wheelRadius, 0.26, [0.05, 0.05, 0.05], [0.55, 0.56, 0.58]);
    const wheelMesh = this._uploadGeom(wg);
    const out = { bodyMesh, wheelMesh };
    this._carGeomCache.set(def.id, out);
    return out;
  }

  resize(w, h) {
    this.gl.viewport(0, 0, w, h);
    this.width = w; this.height = h;
    this.aspect = w / Math.max(1, h);
  }

  _drawMesh(mesh, prog, model, extra = {}) {
    const gl = this.gl;
    this.stats.drawCalls++;
    this.stats.triangles += (mesh.indexed ? mesh.count : mesh.count) / 3 * (mesh.instances && prog.instanced ? mesh.instances : 1);
    gl.bindVertexArray(mesh.vao);
    gl.uniformMatrix4fv(prog.uniforms.uModel, false, model);
    gl.uniformMatrix4fv(prog.uniforms.uNormalMat, false, mat4Normal(model));
    if (extra.uniforms) for (const [k, kind, v] of extra.uniforms) U(gl, prog, k, kind, v);
    if (mesh.indexed) {
      if (mesh.instances && prog.instanced) gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, mesh.instances);
      else gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    } else {
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }
    gl.bindVertexArray(null);
  }

  // frame: {world, propsGL, cars:[{x,y,z,heading,pitch,roll,def,paint(hex),brake,headlight,police,wheelAngle,steerAngle}],
  //         camera:{eye,target,fov}, sunDir, sunColor, skyAmb, gndAmb, zenith, horizon, fogColor, fogDensity,
  //         night, wet, raining, time, cloudCover, shadow:{on,size,strength}, vegetationScale, trafficScale}
  render(frame) {
    const gl = this.gl;
    const W = this.worldGL;
    if (!W) return;
    this.stats.drawCalls = 0; this.stats.triangles = 0;
    const cam = frame.camera;
    const view = mat4LookAt(cam.eye, cam.target, [0, 1, 0]);
    const proj = mat4Perspective(cam.fov, this.aspect || 1.6, 0.3, 7000);
    const viewProj = mat4Multiply(proj, view);
    const sunDir = frame.sunDir;
    const focus = frame.focus || cam.target;
    // shadow camera
    const shadowOn = frame.shadow && frame.shadow.on;
    let shadowVP = mat4Identity();
    if (shadowOn) {
      const eye = [focus[0] + sunDir[0] * 260, focus[1] + sunDir[1] * 260, focus[2] + sunDir[2] * 260];
      const lv = mat4LookAt(eye, focus, [0, 1, 0]);
      const ext = 130;
      const lo = mat4Ortho(-ext, ext, -ext, ext, 10, 620);
      shadowVP = mat4Multiply(lo, lv);
    }
    this._shadowVP = shadowVP;

    // --- shadow pass ---
    if (shadowOn) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.colorMask(false, false, false, false);
      const I = mat4Identity();
      const P = this.progShadow, Pi = this.progShadowInst;
      U(gl, P.prog ? P : P, 'uModel', 'm4', I);
      // manually set uniforms (helper used program wrapper)
      const setShadow = (pr, model) => {
        gl.useProgram(pr.prog);
        U(gl, pr, 'uModel', 'm4', model);
        U(gl, pr, 'uShadowVP', 'm4', shadowVP);
      };
      // props cast
      setShadow(Pi, I);
      for (const m of [W.treeMesh, W.rockMesh, W.lightMesh, W.barrierMesh, W.signMesh, W.bldMesh]) {
        gl.bindVertexArray(m.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.instances);
      }
      setShadow(P, I);
      for (const car of frame.cars || []) {
        const { bodyMesh, wheelMesh } = this.carGeoms(car.def);
        const cm = this._carMatrix(car);
        gl.uniformMatrix4fv(P.uniforms.uModel, false, cm);
        gl.bindVertexArray(bodyMesh.vao);
        gl.drawElements(gl.TRIANGLES, bodyMesh.count, gl.UNSIGNED_INT, 0);
        for (const wm of this._wheelMatrices(car, cm)) {
          gl.uniformMatrix4fv(P.uniforms.uModel, false, wm);
          gl.bindVertexArray(wheelMesh.vao);
          gl.drawElements(gl.TRIANGLES, wheelMesh.count, gl.UNSIGNED_INT, 0);
        }
      }
      gl.colorMask(true, true, true, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width || gl.drawingBufferWidth, this.height || gl.drawingBufferHeight);
    }

    // --- main pass ---
    gl.clearColor(frame.fogColor[0], frame.fogColor[1], frame.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // sky
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.progSky.prog);
    U(gl, this.progSky, 'uViewProj', 'm4', viewProj);
    U(gl, this.progSky, 'uModel', 'm4', mat4Compose(cam.eye[0], cam.eye[1], cam.eye[2], 0, 0, 0, 3900, 3900, 3900));
    U(gl, this.progSky, 'uSunDir', '3f', sunDir);
    U(gl, this.progSky, 'uSunColor', '3f', frame.sunColor);
    U(gl, this.progSky, 'uZenith', '3f', frame.zenith);
    U(gl, this.progSky, 'uHorizon', '3f', frame.horizon);
    U(gl, this.progSky, 'uNight', 'f', frame.night);
    U(gl, this.progSky, 'uTime', 'f', frame.time);
    U(gl, this.progSky, 'uCloudCover', 'f', frame.cloudCover);
    U(gl, this.progSky, 'uWetSky', 'f', frame.wet);
    this.stats.drawCalls++;
    gl.bindVertexArray(this.skyMesh.vao);
    gl.drawElements(gl.TRIANGLES, this.skyMesh.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);

    const P = this.progStd, Pi = this.progStdInst;
    P.instanced = false; Pi.instanced = true;
    const setStd = (pr) => {
      gl.useProgram(pr.prog);
      U(gl, pr, 'uViewProj', 'm4', viewProj);
      U(gl, pr, 'uShadowVP', 'm4', shadowVP);
      U(gl, pr, 'uSunDir', '3f', sunDir);
      U(gl, pr, 'uSunColor', '3f', frame.sunColor);
      U(gl, pr, 'uSkyAmb', '3f', frame.skyAmb);
      U(gl, pr, 'uGndAmb', '3f', frame.gndAmb);
      U(gl, pr, 'uCamPos', '3f', cam.eye);
      U(gl, pr, 'uFogColor', '3f', frame.fogColor);
      U(gl, pr, 'uFogDensity', 'f', frame.fogDensity);
      U(gl, pr, 'uWet', 'f', frame.wet);
      U(gl, pr, 'uNight', 'f', frame.night);
      U(gl, pr, 'uTime', 'f', frame.time);
      U(gl, pr, 'uShadowOn', 'f', shadowOn ? 1 : 0);
      U(gl, pr, 'uPaint', '3f', [0.5, 0.5, 0.5]);
      U(gl, pr, 'uBrake', 'f', 0);
      U(gl, pr, 'uHeadlightOn', 'f', 0);
      U(gl, pr, 'uPolice', 'f', 0);
      U(gl, pr, 'uSpotOn', 'f', frame.spotlight && frame.spotlight.on ? 1 : 0);
      if (frame.spotlight) {
        U(gl, pr, 'uSpotPos', '3f', frame.spotlight.pos);
        U(gl, pr, 'uSpotDir', '3f', frame.spotlight.dir);
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      U(gl, pr, 'uShadowMap', '1i', 1);
    };
    const I = mat4Identity();
    const common = (pr, model, extraUniforms) => {
      U(gl, pr, 'uModel', 'm4', model);
      U(gl, pr, 'uNormalMat', 'm4', mat4Normal(model));
      if (extraUniforms) for (const [k, kind, v] of extraUniforms) U(gl, pr, k, kind, v);
    };
    const draw = (mesh, inst) => {
      const pr = inst ? Pi : P;
      this.stats.drawCalls++;
      this.stats.triangles += (mesh.count / 3) * (inst ? mesh.instances : 1);
      gl.bindVertexArray(mesh.vao);
      if (mesh.indexed) {
        if (inst) gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, mesh.instances);
        else gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
      } else gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      gl.bindVertexArray(null);
    };

    setStd(P);
    common(P, I);
    draw(W.terrainMesh, false);
    draw(W.roadMesh, false);

    setStd(Pi);
    common(Pi, I);
    // vegetation density slicing: instance count limited at draw via separate call would need count param;
    // meshes store full count; density controlled by scaling instances at build time per quality (rebuild not needed:
    // we draw all placed props; quality vegetationScale selects a prefix by temporarily clamping via drawElementsInstanced count override)
    const drawInstancedLimited = (mesh, limit) => {
      this.stats.drawCalls++;
      const n = Math.max(0, Math.min(mesh.instances, Math.floor(mesh.instances * limit)));
      this.stats.triangles += (mesh.count / 3) * n;
      gl.bindVertexArray(mesh.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, n);
      gl.bindVertexArray(null);
    };
    drawInstancedLimited(W.treeMesh, frame.vegetationScale ?? 1);
    drawInstancedLimited(W.rockMesh, frame.vegetationScale ?? 1);
    for (const bm of W.bldMeshes || []) if (bm) draw(bm, true);
    draw(W.lightMesh, true);
    draw(W.barrierMesh, true);
    draw(W.signMesh, true);

    // cars
    setStd(P);
    for (const car of frame.cars || []) {
      const { bodyMesh, wheelMesh } = this.carGeoms(car.def);
      const paintLin = toLinear(hexToRgb(car.paint || '#888888'));
      common(P, this._carMatrix(car), [
        ['uPaint', '3f', paintLin],
        ['uBrake', 'f', car.brakeLight ? 1 : 0],
        ['uHeadlightOn', 'f', car.headlight ? 1 : 0],
        ['uPolice', 'f', car.police ? 1 : 0],
      ]);
      draw(bodyMesh, false);
      if (car.police) {
        const lb = this._lightbarMesh();
        const lbm = mat4Multiply(this._carMatrix(car), mat4Compose(0, car.def.dims.bodyHeight + car.def.dims.cabinHeight + 0.42, -car.def.dims.length * 0.04, 0, 0, 0));
        common(P, lbm, [['uPolice', 'f', car.siren ? 1 : 0], ['uPaint', '3f', paintLin]]);
        draw(lb, false);
      }
      for (const wm of this._wheelMatrices(car, this._carMatrix(car))) {
        common(P, wm, [['uPaint', '3f', paintLin], ['uBrake', 'f', 0], ['uHeadlightOn', 'f', 0], ['uPolice', 'f', 0]]);
        draw(wheelMesh, false);
      }
    }

    // rain
    if (frame.raining) {
      gl.useProgram(this.rainProg.prog);
      U(gl, this.rainProg, 'uViewProj', 'm4', viewProj);
      U(gl, this.rainProg, 'uCamPos', '3f', cam.eye);
      U(gl, this.rainProg, 'uTime', 'f', frame.time);
      U(gl, this.rainProg, 'uIntensity', 'f', 0.85);
      this.stats.drawCalls++;
      gl.bindVertexArray(this.rainMesh.vao);
      gl.drawArrays(gl.LINES, 0, this.rainMesh.count);
      gl.bindVertexArray(null);
    }
  }

  _lightbarMesh() {
    if (this._lbMesh) return this._lbMesh;
    const g = new Geom();
    g.box(0, 0, 0, 1.15, 0.16, 0.34, [0.2, 0.2, 0.2], 14);
    this._lbMesh = this._uploadGeom(g);
    return this._lbMesh;
  }

  _carMatrix(car) {
    // pitch: physics pitch>0 nose-up; Rx positive is nose-down (see math3d), so negate.
    return mat4Compose(car.x, car.y, car.z, car.heading || 0, -(car.pitch || 0), -(car.roll || 0));
  }

  _wheelMatrices(car, carMat) {
    const def = car.def;
    const a = def.wheelbase * (1 - def.frontWeightShare);
    const b = def.wheelbase * def.frontWeightShare;
    const pos = [
      [-def.track / 2, a], [def.track / 2, a], [-def.track / 2, -b], [def.track / 2, -b],
    ];
    return pos.map(([lx, lz], i) => {
      const steer = i < 2 ? (car.steerAngle || 0) : 0;
      const spin = car.wheelAngle ? (Array.isArray(car.wheelAngle) ? car.wheelAngle[i] : car.wheelAngle) : 0;
      const local = mat4Multiply(
        mat4Compose(lx, def.wheelRadius, lz, 0, 0, 0),
        mat4Multiply(mat4Compose(0, 0, 0, steer, 0, 0), mat4Compose(0, 0, 0, 0, spin, 0))
      );
      return mat4Multiply(carMat, local);
    });
  }
}

function performanceSafeNow() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

// Building tint lookup used by main if needed (color attribute already white; tint via instance color unsupported —
// buildings share one geometry tint; per-building variation comes from window-hash + fog. Kept for future.)
export function buildingTint(i) {
  const c = [[0.62, 0.55, 0.47], [0.52, 0.48, 0.50], [0.66, 0.58, 0.50], [0.48, 0.52, 0.58], [0.58, 0.50, 0.44]];
  return c[i % c.length];
}

export { clamp };
