/*
 * Drive America — deterministic road network (Task 3.1 / 3.3).
 * Infinite grid of local streets + wider arterials every 4th line, plus one
 * scenic divided highway following a noise curve. Edges exist via hash; the
 * network is guaranteed connected through arterials.
 *
 * This is an analytic representation: no stored graph — every query derives
 * from the seed, so regeneration is exact (WRL-3.2.18).
 * Requirement IDs: WRL-3.2.02..06, WRL-3.2.19, SYS-16.02, SYS-16.03.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  var G = 190;            // local grid spacing (m)
  var ARTERIAL_EVERY = 4; // every 4th line is an arterial
  var LOCAL_HALF = 4.6;   // half-width (m), two lanes
  var ART_HALF = 6.8;
  var HWY_HALF = 9.5;     // divided highway, two lanes each way + shoulders
  var HWY_FREQ = 0.00058;
  var HWY_AMP = 105;

  function hashN(i, j, seed) {
    return DA.PRNG.hash2(i | 0, j | 0, seed | 0);
  }

  function makeRoads(seed) {
    var sBase = (typeof seed === 'string') ? DA.PRNG.hashStr(seed) : (seed >>> 0);
    var hwySeed = (sBase ^ 0x77aa) >>> 0;

    function highwayCenterZ(x) {
      return DA.PRNG.valueNoise2D(x * HWY_FREQ, 7.3, hwySeed) * HWY_AMP
           + DA.PRNG.valueNoise2D(x * HWY_FREQ * 2.7 + 13.1, 3.9, hwySeed ^ 551) * HWY_AMP * 0.28;
    }
    function highwaySlope(x) {
      var e = 6;
      return (highwayCenterZ(x + e) - highwayCenterZ(x - e)) / (2 * e);
    }

    function lineType(index) {
      return (Math.round(index) % ARTERIAL_EVERY === 0) ? 'arterial' : 'local';
    }
    function halfWidthOf(type) { return type === 'arterial' ? ART_HALF : LOCAL_HALF; }

    // Does vertical line k cover segment between z cell j and j+1?
    function vExists(k, j) {
      if (lineType(k) === 'arterial') return true;
      return hashN(k, j, sBase ^ 0x31) > 0.16;
    }
    // Does horizontal line j cover segment between x cell k and k+1?
    function hExists(j, k) {
      if (lineType(j) === 'arterial') return true;
      return hashN(k, j, sBase ^ 0x47) > 0.16;
    }

    // Distance point->segment (2D).
    function pSeg(px, pz, ax, az, bx, bz) {
      var abx = bx - ax, abz = bz - az;
      var t = ((px - ax) * abx + (pz - az) * abz) / (abx * abx + abz * abz || 1e-9);
      t = Math.max(0, Math.min(1, t));
      var dx = px - (ax + abx * t), dz = pz - (az + abz * t);
      return Math.sqrt(dx * dx + dz * dz);
    }

    // Nearest road info. Returns { dist, type, halfWidth, onRoad }.
    function nearest(x, z) {
      var best = Infinity, bestType = null, bestHW = 0;

      // Vertical grid lines near x (within probe range).
      var probe = 12;
      var k0 = Math.floor((x - probe) / G), k1 = Math.floor((x + probe) / G);
      for (var k = k0; k <= k1; k++) {
        var lineX = k * G;
        if (Math.abs(x - lineX) > LOCAL_HALF + probe) continue;
        var j0 = Math.floor(z / G) - 1, j1 = Math.floor(z / G) + 1;
        for (var j = j0; j <= j1; j++) {
          if (!vExists(k, j)) continue;
          var d = pSeg(x, z, lineX, j * G, lineX, (j + 1) * G);
          var hw = halfWidthOf(lineType(k));
          if (d < best) { best = d; bestType = lineType(k); bestHW = hw; }
        }
      }

      // Horizontal grid lines near z.
      var j0h = Math.floor((z - probe) / G), j1h = Math.floor((z + probe) / G);
      for (var jj = j0h; jj <= j1h; jj++) {
        var lineZ = jj * G;
        if (Math.abs(z - lineZ) > LOCAL_HALF + probe) continue;
        var i0 = Math.floor(x / G) - 1, i1 = Math.floor(x / G) + 1;
        for (var ii = i0; ii <= i1; ii++) {
          if (!hExists(jj, ii)) continue;
          var d2 = pSeg(x, z, ii * G, lineZ, (ii + 1) * G, lineZ);
          var hw2 = halfWidthOf(lineType(jj));
          if (d2 < best) { best = d2; bestType = lineType(jj); bestHW = hw2; }
        }
      }

      // Scenic highway (approx distance via local tangent).
      var cz = highwayCenterZ(x);
      var slope = highwaySlope(x);
      var dzh = Math.abs(z - cz) / Math.sqrt(1 + slope * slope);
      if (dzh < best) { best = dzh; bestType = 'highway'; bestHW = HWY_HALF; }

      return {
        dist: best,
        type: bestType,
        halfWidth: bestHW,
        onRoad: best !== Infinity && best <= bestHW,
        inHighway: bestType === 'highway'
      };
    }

    // Enumerate road segments intersecting a circle (for chunk mesh building).
    function segmentsNear(cx, cz, radius) {
      var out = [];
      var k0 = Math.floor((cx - radius) / G) - 1, k1 = Math.floor((cx + radius) / G) + 1;
      var j0 = Math.floor((cz - radius) / G) - 1, j1 = Math.floor((cz + radius) / G) + 1;
      var i, j;
      for (i = k0; i <= k1; i++) {
        for (j = j0; j <= j1; j++) {
          if (!vExists(i, j)) continue;
          var seg = { ax: i * G, az: j * G, bx: i * G, bz: (j + 1) * G,
                      type: lineType(i), halfWidth: halfWidthOf(lineType(i)) };
          if (segIntersectsCircle(seg, cx, cz, radius)) out.push(seg);
        }
      }
      for (j = j0; j <= j1; j++) {
        for (i = k0; i <= k1; i++) {
          if (!hExists(j, i)) continue;
          var seg2 = { ax: i * G, az: j * G, bx: (i + 1) * G, bz: j * G,
                       type: lineType(j), halfWidth: halfWidthOf(lineType(j)) };
          if (segIntersectsCircle(seg2, cx, cz, radius)) out.push(seg2);
        }
      }
      // Highway polyline sampled every ~18 m across the range.
      var step = 18;
      var hx0 = cx - radius - step, hx1 = cx + radius + step;
      var prevZ = highwayCenterZ(hx0);
      for (var hx = hx0 + step; hx <= hx1; hx += step) {
        var hzc = highwayCenterZ(hx);
        var hseg = { ax: hx - step, az: prevZ, bx: hx, bz: hzc,
                     type: 'highway', halfWidth: HWY_HALF };
        if (segIntersectsCircle(hseg, cx, cz, radius)) out.push(hseg);
        prevZ = hzc;
      }
      return out;
    }

    function segIntersectsCircle(seg, cx, cz, r) {
      // Cheap AABB expand; segment lengths are short enough.
      return pSeg(cx, cz, seg.ax, seg.az, seg.bx, seg.bz) <= r + Math.max(seg.halfWidth, 1);
    }

    // Buildings: deterministic per cell. Returns list for a radius.
    // Only near arterial intersections (town centers) + scattered rural.
    function buildingsNear(cx, cz, radius) {
      var out = [];
      var k0 = Math.floor((cx - radius) / G) - 1, k1 = Math.floor((cx + radius) / G) + 1;
      var j0 = Math.floor((cz - radius) / G) - 1, j1 = Math.floor((cz + radius) / G) + 1;
      for (var i = k0; i <= k1; i++) {
        for (var j = j0; j <= j1; j++) {
          var cxCell = i * G + G * 0.5, czCell = j * G + G * 0.5;
          if (Math.abs(cxCell - cx) > radius || Math.abs(czCell - cz) > radius) continue;
          var h = hashN(i, j, sBase ^ 0x5d);
          var nearArterial = (Math.abs(i % ARTERIAL_EVERY) === 1) || (Math.abs(j % ARTERIAL_EVERY) === 1)
                             || (i % ARTERIAL_EVERY === 0) || (j % ARTERIAL_EVERY === 0);
          var prob = nearArterial ? 0.42 : 0.08;
          if (h < prob) {
            var rng = DA.PRNG.rngFromSeed((sBase ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0);
            var hgt = 4 + rng() * (nearArterial ? 22 : 8);
            out.push({ x: cxCell + (rng() - 0.5) * 60, z: czCell + (rng() - 0.5) * 60,
                       w: 8 + rng() * 10, d: 8 + rng() * 10, h: hgt, rng: rng() });
          }
        }
      }
      return out;
    }

    // Trees: scattered on open land, never on roads.
    function treesNear(cx, cz, radius, density) {
      density = density == null ? 1 : density;
      var out = [];
      var step = Math.max(9, 16 / Math.max(0.15, density));
      var k0 = Math.floor((cx - radius) / step), k1 = Math.floor((cx + radius) / step);
      var j0 = Math.floor((cz - radius) / step), j1 = Math.floor((cz + radius) / step);
      for (var i = k0; i <= k1; i++) {
        for (var j = j0; j <= j1; j++) {
          var h = hashN(i * 733, j * 389, sBase ^ 0x6b);
          if (h > 0.55) continue;
          var tx = i * step + (hashN(i, j, sBase ^ 0x1f) - 0.5) * step * 0.9;
          var tz = j * step + (hashN(j, i, sBase ^ 0x23) - 0.5) * step * 0.9;
          if (Math.hypot(tx - cx, tz - cz) > radius) continue;
          var rd = nearest(tx, tz);
          if (rd.dist < rd.halfWidth + 2.5) continue; // keep clear of roads
          out.push({ x: tx, z: tz, s: 0.6 + hashN(i, j, sBase ^ 0x2d) * 1.15 });
        }
      }
      return out;
    }

    return {
      nearest: nearest,
      segmentsNear: segmentsNear,
      buildingsNear: buildingsNear,
      treesNear: treesNear,
      highwayCenterZ: highwayCenterZ,
      GRID: G,
      seed: seed
    };
  }

  DA.makeRoads = makeRoads;
})();
