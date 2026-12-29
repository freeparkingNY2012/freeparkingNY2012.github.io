// Drive America — roadbed earthworks and surface classification (task 2.1.4.1).
// Roads are built on cut-and-fill embankments with an engineered vertical
// profile: elevations are sampled along each segment's centreline, slope-limited
// *along the alignment* so no road exceeds the design grade, then propagated
// outward by nearest-road distance and blended back into the natural heightfield
// across a shoulder taper. Everything outside the road prism keeps its natural
// terrain, which is what makes the world look like land with roads on it rather
// than a flattened plateau. Gives physics and the renderer one authoritative
// ground/surface query. Deterministic, DOM-free.
DA.roadbed = (function () {
  "use strict";

  const SURFACES = ["asphalt", "shoulder", "grass", "dirt", "water"];

  const DEFAULTS = {
    cell: 12,           // grid resolution in metres
    inner: 1.0,         // fully paved fraction of the road half-width
    taper: 26,          // metres of shoulder taper from pavement to terrain
    passes: 96,         // dilation passes for nearest-road propagation
    maxGrade: 0.10,     // design grade limit (rise/run) along the alignment
    gradeIterations: 140,
    waterLevel: 95,     // classifier water line; roads are built above it
    minElevation: 95.6, // causeway/embankment floor so roads never drown
    reach: 320,         // metres beyond which the roadbed does not influence ground
  };

  // Half-width of the paved band per road class, metres.
  const HALF_WIDTH = {
    interstate: 9.5,
    highway: 7.5,
    arterial: 5.5,
    collector: 3.6,
    local: 2.8,
  };

  function create(seed, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const terrain = o.terrain;
    const segments = o.segments || [];
    if (!terrain || !segments.length) {
      return {
        ready: false, cell: o.cell, waterLevel: o.waterLevel,
        heightAt: (x, y) => (terrain ? terrain.heightAt(x, y) : 0),
        surfaceAt: () => "asphalt",
        distanceAt: () => Infinity,
        halfWidthAt: () => 0,
        normalAt: () => [0, 1, 0],
        profileHeightAt: () => 0,
      };
    }
    const cell = o.cell;

    // ---------- bounds ----------
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of segments) {
      if (s.from.x < minX) minX = s.from.x;
      if (s.from.x > maxX) maxX = s.from.x;
      if (s.to.x < minX) minX = s.to.x;
      if (s.to.x > maxX) maxX = s.to.x;
      if (s.from.y < minY) minY = s.from.y;
      if (s.from.y > maxY) maxY = s.from.y;
      if (s.to.y < minY) minY = s.to.y;
      if (s.to.y > maxY) maxY = s.to.y;
    }
    minX = Math.floor(minX / cell) * cell - cell * 2;
    minY = Math.floor(minY / cell) * cell - cell * 2;
    const gw = Math.ceil((maxX - minX) / cell) + 5;
    const gh = Math.ceil((maxY - minY) / cell) + 5;
    const n = gw * gh;

    // ---------- stamp the alignment ----------
    const onRoad = new Uint8Array(n);
    const roadElev = new Float32Array(n);   // raw sampled ground along centres
    const roadHalf = new Float32Array(n);
    for (const s of segments) {
      const halfW = HALF_WIDTH[s.class] || 4;
      const steps = Math.max(1, Math.ceil(s.length / (cell * 0.5)));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wx = s.from.x + (s.to.x - s.from.x) * t;
        const wy = s.from.y + (s.to.y - s.from.y) * t;
        const gx = Math.round((wx - minX) / cell), gy = Math.round((wy - minY) / cell);
        if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) continue;
        const idx = gy * gw + gx;
        const elev = Math.max(terrain.heightAt(wx, wy), o.minElevation);
        if (!isFinite(elev)) continue;
        if (!onRoad[idx] || elev > roadElev[idx]) {
          onRoad[idx] = 1;
          roadElev[idx] = elev;
        }
        if (halfW > roadHalf[idx]) roadHalf[idx] = halfW;
      }
    }

    // ---------- vertical design: limit the grade ALONG the alignment --------
    // Each road cell may differ from a neighbouring road cell by at most
    // maxGrade * distance. This is a 1-DAlong-the-road constraint: it never
    // touches cells that are not on the network, so valleys and hills outside
    // the road prism survive untouched.
    const profile = new Float32Array(roadElev);
    const maxRise = o.maxGrade * cell * 1.5;   // diagonal neighbours are farther apart
    const roadList = [];
    for (let i = 0; i < n; i++) if (onRoad[i]) roadList.push(i);
    for (let iter = 0; iter < o.gradeIterations; iter++) {
      let moved = 0;
      for (let k = 0; k < roadList.length; k++) {
        const idx = roadList[k];
        const x = idx % gw, y = (idx - x) / gw;
        const v = profile[idx];
        let lo = -Infinity, hi = Infinity;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
            const ni = ny * gw + nx;
            if (!onRoad[ni]) continue;
            const step = Math.hypot(dx, dy) * cell * o.maxGrade;
            const nb = profile[ni];
            if (nb - step > lo) lo = nb - step;
            if (nb + step < hi) hi = nb + step;
          }
        }
        if (lo > hi) continue;
        let nv = v;
        if (v < lo) nv = lo; else if (v > hi) nv = hi;
        if (nv !== v) { profile[idx] = nv; moved++; }
      }
      if (!moved) break;
    }

    // ---------- nearest-road dilation (chamfer, 4-neighbour) ----------------
    const dist = new Float32Array(n).fill(Infinity);
    const srcIdx = new Int32Array(n).fill(-1);
    const halfOut = new Float32Array(n);
    for (const i of roadList) { dist[i] = 0; srcIdx[i] = i; halfOut[i] = roadHalf[i] || 3; }
    for (let pass = 0; pass < o.passes; pass++) {
      let changed = false;
      for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
          const idx = y * gw + x;
          const d = dist[idx];
          if (d === Infinity) continue;
          if (x > 0 && d + cell < dist[idx - 1]) { dist[idx - 1] = d + cell; srcIdx[idx - 1] = srcIdx[idx]; halfOut[idx - 1] = halfOut[idx]; changed = true; }
          if (y > 0 && d + cell < dist[idx - gw]) { dist[idx - gw] = d + cell; srcIdx[idx - gw] = srcIdx[idx]; halfOut[idx - gw] = halfOut[idx]; changed = true; }
        }
      }
      for (let y = gh - 1; y >= 0; y--) {
        for (let x = gw - 1; x >= 0; x--) {
          const idx = y * gw + x;
          const d = dist[idx];
          if (d === Infinity) continue;
          if (x < gw - 1 && d + cell < dist[idx + 1]) { dist[idx + 1] = d + cell; srcIdx[idx + 1] = srcIdx[idx]; halfOut[idx + 1] = halfOut[idx]; changed = true; }
          if (y < gh - 1 && d + cell < dist[idx + gw]) { dist[idx + gw] = d + cell; srcIdx[idx + gw] = srcIdx[idx]; halfOut[idx + gw] = halfOut[idx]; changed = true; }
        }
      }
      if (!changed) break;
    }

    // Design elevation field, taken from the grade-limited source cell.
    const REACH = o.reach;
    const fieldElev = new Float32Array(n);
    const distField = new Float32Array(n);
    const valid = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      distField[i] = REACH * 4;
      if (srcIdx[i] >= 0 && isFinite(dist[i]) && dist[i] <= REACH) {
        fieldElev[i] = profile[srcIdx[i]];
        distField[i] = dist[i];
        valid[i] = 1;
      }
    }
    // Nearest-known fill so bilinear sampling never blends a sentinel value
    // (0 elevation / huge distance) across the valid-invalid boundary.
    let frontier = [];
    for (let i = 0; i < n; i++) if (!valid[i]) frontier.push(i);
    for (let pass = 0; pass < 6 && frontier.length; pass++) {
      const next = [];
      for (const i of frontier) {
        const x = i % gw, y = (i - x) / gw;
        let src = -1;
        if (x > 0 && valid[i - 1]) src = i - 1;
        else if (y > 0 && valid[i - gw]) src = i - gw;
        else if (x < gw - 1 && valid[i + 1]) src = i + 1;
        else if (y < gh - 1 && valid[i + gw]) src = i + gw;
        if (src < 0) { next.push(i); continue; }
        fieldElev[i] = fieldElev[src];
        halfOut[i] = halfOut[src];
        distField[i] = distField[src] + cell;
        valid[i] = 1;
      }
      frontier = next;
    }

    const clampIdx = (v, m) => (v < 0 ? 0 : v > m - 1 ? m - 1 : v);
    const util = DA.math.util;

    function sampleField(field, x, y) {
      const fx = (x - minX) / cell, fy = (y - minY) / cell;
      const ix = clampIdx(Math.floor(fx), gw), iy = clampIdx(Math.floor(fy), gh);
      const tx = Math.max(0, Math.min(1, fx - ix)), ty = Math.max(0, Math.min(1, fy - iy));
      const a = field[iy * gw + ix];
      const b = field[iy * gw + Math.min(gw - 1, ix + 1)];
      const c = field[Math.min(gh - 1, iy + 1) * gw + ix];
      const d = field[Math.min(gh - 1, iy + 1) * gw + Math.min(gw - 1, ix + 1)];
      const top = a + (b - a) * tx;
      return top + ((c + (d - c) * tx) - top) * ty;
    }

    function inside(x, y) {
      return x >= minX && y >= minY && x <= minX + gw * cell && y <= minY + gh * cell;
    }

    function distanceAt(x, y) {
      if (!inside(x, y)) return Infinity;
      const gi = clampIdx(Math.round((y - minY) / cell), gh) * gw + clampIdx(Math.round((x - minX) / cell), gw);
      if (!valid[gi]) return Infinity;
      const d = sampleField(distField, x, y);
      return d > REACH ? Infinity : d;
    }

    function halfWidthAt(x, y) {
      if (!inside(x, y)) return 0;
      return Math.max(2, sampleField(halfOut, x, y));
    }

    // 1 inside the pavement, ramping to 0 across the shoulder taper.
    function paveWeight(distance, halfWidth) {
      const inner = halfWidth * o.inner;
      if (distance <= inner) return 1;
      return 1 - util.smoothstep(inner, inner + o.taper, distance);
    }

    function governs(x, y) {
      const d = distanceAt(x, y);
      if (!isFinite(d)) return 0;
      return paveWeight(d, halfWidthAt(x, y));
    }

    // Cut-and-fill ground elevation: the natural heightfield replaced by the
    // road profile wherever the roadbed governs.
    function heightAt(x, y) {
      const natural = terrain.heightAt(x, y);
      const w = governs(x, y);
      if (w <= 0) return natural;
      return natural + (sampleField(fieldElev, x, y) - natural) * w;
    }

    function profileHeightAt(x, y) {
      const d = distanceAt(x, y);
      if (!isFinite(d)) return terrain.heightAt(x, y);
      const w = paveWeight(d, halfWidthAt(x, y));
      if (w <= 0) return terrain.heightAt(x, y);
      const natural = terrain.heightAt(x, y);
      return natural + (sampleField(fieldElev, x, y) - natural) * w;
    }

    function surfaceAt(x, y) {
      const d = distanceAt(x, y);
      const natural = terrain.heightAt(x, y);
      if (!isFinite(d)) return natural < o.waterLevel ? "water" : "grass";
      const halfW = halfWidthAt(x, y);
      if (d <= halfW * o.inner + 0.5) return "asphalt";
      if (d <= halfW + o.taper * 0.55) return "shoulder";
      return natural < o.waterLevel ? "water" : "grass";
    }

    function normalAt(x, y, delta) {
      const dd = delta || 2;
      const hl = heightAt(x - dd, y), hr = heightAt(x + dd, y);
      const hd = heightAt(x, y - dd), hu = heightAt(x, y + dd);
      return DA.math.V3.normalize([hl - hr, 2 * dd, hd - hu]);
    }

    // Worst gradient of the finished roadbed along a step, for the design-grade
    // test and the diagnostics overlay.
    function maxGradient(samples, step) {
      const s = samples || 400, st = step || cell;
      let worst = 0;
      for (let i = 0; i < s; i++) {
        const x = minX + ((i * 37) % (gw * cell));
        const y = minY + ((i * 91) % (gh * cell));
        const d = distanceAt(x, y);
        if (!isFinite(d) || d > halfWidthAt(x, y)) continue;
        const g = Math.abs(heightAt(x + st, y) - heightAt(x - st, y)) / (2 * st);
        if (g > worst) worst = g;
      }
      return worst;
    }

    return {
      ready: true,
      grid: { cell, minX, minY, gw, gh },
      waterLevel: o.waterLevel,
      options: o,
      onRoad, roadCount: roadList.length,
      distanceAt, halfWidthAt, paveWeight, governs, heightAt, surfaceAt, normalAt,
      maxGradient, profileHeightAt, inside,
    };
  }

  return { create, SURFACES, HALF_WIDTH, DEFAULTS };
})();
