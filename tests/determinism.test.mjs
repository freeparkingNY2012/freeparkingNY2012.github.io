// DRIVE AMERICA — tests/determinism.test.mjs
import { DA } from './_setup.mjs';

const COORDS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [4, 0], [0, 4], [-4, 0], [0, -4]];

export const tests = [
  ['Determinism: world regenerates identically from a seed', () => {
    const result = DA.determinism.verifyDeterminism('determ', COORDS);
    if (!result.deterministic) throw new Error('world not deterministic');
  }],
  ['Determinism: chunk fingerprint is stable', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'determ2', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const fp = DA.determinism.chunkFingerprint(ch);
    const fp2 = DA.determinism.chunkFingerprint(DA.chunks.generateChunk(0, 0, { size: 500, seed: 'determ2' }));
    if (fp !== fp2) throw new Error('chunk fingerprint not stable across generation');
  }],
  ['Determinism: different seeds produce different worlds', () => {
    const a = DA.determinism.worldFingerprint('seed-alpha', COORDS);
    const b = DA.determinism.worldFingerprint('seed-beta', COORDS);
    if (a === b) throw new Error('different seeds produced identical worlds');
  }],
  ['Determinism: fingerprint covers roads, heights, props, intersections', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'determ3', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const fp = DA.determinism.chunkFingerprint(ch);
    // fingerprint should include road ids, heightfield data, prop types, intersections
    if (!fp.includes('seed')) throw new Error('fingerprint missing seed');
    if (!fp.includes('hf')) throw new Error('fingerprint missing heightfield');
    if (!fp.includes('ix')) throw new Error('fingerprint missing intersections');
    if (!fp.includes('p')) throw new Error('fingerprint missing props');
  }],
  ['Determinism: regeneration across a fresh manager matches', () => {
    const coords = [[2, 2], [-2, -2], [3, 0]];
    const r1 = DA.determinism.verifyDeterminism('fresh', coords);
    const r2 = DA.determinism.verifyDeterminism('fresh', coords);
    if (!(r1.deterministic && r2.deterministic && r1.first === r2.first))
      throw new Error('regeneration across fresh managers diverged');
  }],
  ['Determinism: high-res heightfield still deterministic', () => {
    const coords = [[0, 0], [1, 1]];
    const r = DA.determinism.verifyDeterminism('hires', coords, { heightfieldResolution: 64 });
    if (!r.deterministic) throw new Error('high-res world not deterministic');
  }],
];
