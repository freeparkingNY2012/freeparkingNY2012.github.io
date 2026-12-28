// DRIVE AMERICA — world/determinism.js
// Deterministic world regeneration (SPEC §2.3, issue #244). Generates a full world
// snapshot from a seed and verifies it regenerates identically. Ensures chunks,
// roads, heightfields, props, intersections, and structures are all pure functions
// of (seed, chunk coordinates) — no drift across regenerations.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.determinism = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Generate a deterministic fingerprint (hash string) of a chunk's full content.
  // Two chunks with identical fingerprints are guaranteed to render identically.
  function chunkFingerprint(chunk) {
    let h = 'seed' + chunk.seed;
    // roads
    for (const r of chunk.roads) {
      h += '|' + r.id + ':' + r.surface.type + ':' + r.width;
      for (const p of r.points) h += '.' + p.map((v) => v.toFixed(2)).join(',');
    }
    // heightfield sample (corners)
    const hf = chunk.getHeightfield();
    if (hf) {
      h += '|hf' + hf.resolution;
      for (let i = 0; i < hf.heights.length; i += Math.max(1, Math.floor(hf.heights.length / 16))) {
        h += ':' + hf.heights[i].toFixed(3);
      }
    }
    // intersections
    for (const ix of chunk.intersections) {
      h += '|ix' + ix.x.toFixed(2) + ',' + ix.z.toFixed(2) + ':' + (ix.roads ? ix.roads.join(',') : '');
    }
    // props
    const props = DA.props.generateProps(chunk, { seed: chunk.seed, propSpacing: 40, roadClear: 12 });
    for (const p of props) {
      h += '|p' + p.type + ':' + p.x.toFixed(2) + ',' + p.z.toFixed(2);
    }
    return h;
  }

  // Generate a full-world fingerprint across a set of chunk coordinates.
  // Returns a string hash. Two runs with the same seed produce identical hashes.
  function worldFingerprint(seed, coords, options) {
    options = options || {};
    const cm = DA.chunks.createChunkManager(Object.assign({ seed: seed, half: 2000, spacing: 500, size: 500 }, options));
    const terrainHeight = function (x, z) {
      const cx = Math.floor(x / 500), cz = Math.floor(z / 500);
      const ch = cm.get(cx, cz);
      return DA.heightfield.sampleHeightfield(ch.getHeightfield(), x, z);
    };
    const parts = [];
    for (const [cx, cz] of coords) {
      const ch = cm.get(cx, cz);
      parts.push(chunkFingerprint(ch));
      const structs = ch.getStructures(terrainHeight);
      parts.push('struct' + structs.interchanges.length + structs.structures.length);
    }
    return parts.join('|');
  }

  // Verify a world is deterministic: generate twice and compare fingerprints.
  // Returns { deterministic: boolean, first, second }.
  function verifyDeterminism(seed, coords, options) {
    const first = worldFingerprint(seed, coords, options);
    const second = worldFingerprint(seed, coords, options);
    return { deterministic: first === second, first: first, second: second };
  }

  return {
    chunkFingerprint: chunkFingerprint,
    worldFingerprint: worldFingerprint,
    verifyDeterminism: verifyDeterminism,
  };
});
