// DRIVE AMERICA — tests/terrainnoise.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['TerrainNoise: value noise is deterministic for a seed', () => {
    const prng = DA.prng.createPRNG('tn1');
    const n1 = DA.terrainnoise.makeValueNoise(prng, 128);
    const prng2 = DA.prng.createPRNG('tn1');
    const n2 = DA.terrainnoise.makeValueNoise(prng2, 128);
    for (let i = 0; i < 10; i++) {
      const v1 = n1(i * 3.7, i * 2.1);
      const v2 = n2(i * 3.7, i * 2.1);
      if (v1 !== v2) throw new Error('value noise not deterministic at sample ' + i);
    }
  }],
  ['TerrainNoise: value noise output is bounded [-1, 1]', () => {
    const prng = DA.prng.createPRNG('tn2');
    const n = DA.terrainnoise.makeValueNoise(prng, 128);
    for (let i = 0; i < 100; i++) {
      const v = n(i * 13.3, i * 7.9);
      if (v < -1.01 || v > 1.01) throw new Error('value noise out of bounds: ' + v);
    }
  }],
  ['TerrainNoise: fBm is continuous (adjacent samples close)', () => {
    const prng = DA.prng.createPRNG('tn3');
    const noise = DA.terrainnoise.makeValueNoise(prng, 128);
    const fbm = DA.terrainnoise.makeFbm(noise, { octaves: 5, baseFreq: 0.01 });
    const a = fbm(100.0, 100.0);
    const b = fbm(100.05, 100.0);
    if (Math.abs(a - b) > 0.5) throw new Error('fBm not continuous: jump ' + Math.abs(a - b));
  }],
  ['TerrainNoise: ridged noise stays in [0, 1]', () => {
    const prng = DA.prng.createPRNG('tn4');
    const noise = DA.terrainnoise.makeValueNoise(prng, 128);
    const ridged = DA.terrainnoise.makeRidged(noise);
    for (let i = 0; i < 100; i++) {
      const v = ridged(i * 5.1, i * 2.7);
      if (v < -0.01 || v > 1.01) throw new Error('ridged out of bounds: ' + v);
    }
  }],
  ['TerrainNoise: terrain height is seam-consistent (pure position function)', () => {
    const th = DA.terrainnoise.makeTerrainHeight('tn5');
    // Sample the same point many times — must be identical.
    let first = th(1234.5, 6789.5);
    for (let i = 0; i < 5; i++) {
      if (th(1234.5, 6789.5) !== first) throw new Error('terrain height not a pure function of position');
    }
  }],
  ['TerrainNoise: terrain height is seam-consistent across chunk boundaries', () => {
    const th = DA.terrainnoise.makeTerrainHeight('tn6');
    // A point at a chunk boundary (x=500) sampled from either side must match.
    const fromLeft = th(499.999, 250);
    const atBoundary = th(500, 250);
    const fromRight = th(500.001, 250);
    if (!(Math.abs(fromLeft - atBoundary) < 0.5 && Math.abs(atBoundary - fromRight) < 0.5))
      throw new Error('terrain height discontinuous at chunk boundary');
  }],
  ['TerrainNoise: different seeds produce different heightfields', () => {
    const a = DA.terrainnoise.makeTerrainHeight('seed-one');
    const b = DA.terrainnoise.makeTerrainHeight('seed-two');
    let diffs = 0;
    for (let i = 0; i < 20; i++) {
      if (a(i * 17.3, i * 11.1) !== b(i * 17.3, i * 11.1)) diffs++;
    }
    if (diffs < 10) throw new Error('different seeds produced similar terrain');
  }],
  ['TerrainNoise: heightfield uses terrain noise seam-consistently', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'tn7', half: 2000, spacing: 500 });
    // Adjacent chunks must agree at their shared boundary (x = 500 between chunks 0 and 1).
    const ch0 = cm.get(0, 0).getHeightfield();
    const ch1 = cm.get(1, 0).getHeightfield();
    // The last column of chunk 0 (x=500) and first column of chunk 1 (x=500) should match.
    const h0 = ch0.heights[(ch0.resolution - 1) * ch0.resolution + 5];
    const h1 = ch1.heights[5 * ch1.resolution + 0];
    if (Math.abs(h0 - h1) > 0.5) throw new Error('heightfield seam mismatch: ' + h0 + ' vs ' + h1);
  }],
];
