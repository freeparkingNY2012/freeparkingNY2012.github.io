// DRIVE AMERICA — tests/determinism.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['PRNG: same seed string yields identical sequence', () => {
    const a = DA.prng.createPRNG('seed-1');
    const b = DA.prng.createPRNG('seed-1');
    for (let i = 0; i < 100; i++) {
      if (a.next() !== b.next()) throw new Error('sequence diverged at ' + i);
    }
  }],
  ['PRNG: different seed strings yield different sequences', () => {
    const a = DA.prng.createPRNG('seed-1');
    const b = DA.prng.createPRNG('seed-2');
    let same = 0;
    for (let i = 0; i < 100; i++) if (a.next() === b.next()) same++;
    if (same > 5) throw new Error('seeds too similar: ' + same + ' matches');
  }],
  ['hashSeed: deterministic and bounded to uint32', () => {
    const h1 = DA.prng.hashSeed('hello');
    const h2 = DA.prng.hashSeed('hello');
    if (h1 !== h2) throw new Error('hash not deterministic');
    if (h1 < 0 || h1 > 0xffffffff) throw new Error('hash out of uint32 range');
  }],
  ['World: same seed produces byte-identical road count & node count', () => {
    const a = DA.network.generate(DA.prng.createPRNG('world-a'), { half: 800, spacing: 300 });
    const b = DA.network.generate(DA.prng.createPRNG('world-a'), { half: 800, spacing: 300 });
    if (a.roads.length !== b.roads.length) throw new Error('road count differs');
    if (a.nodes.length !== b.nodes.length) throw new Error('node count differs');
    // spot-check a coordinate
    const p0a = a.roads[0].points[0], p0b = b.roads[0].points[0];
    if (p0a[0] !== p0b[0] || p0a[2] !== p0b[2]) throw new Error('road geometry differs');
  }],
];
