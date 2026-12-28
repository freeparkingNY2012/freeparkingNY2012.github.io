import { DA } from './load.mjs';

let failures = 0;
const ok = (name, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failures++;
};

// 1) PRNG determinism across fresh instances
const seqA = [], seqB = [];
const rngA = DA.PRNG.rngFromSeed('drive-america-seed');
const rngB = DA.PRNG.rngFromSeed('drive-america-seed');
for (let i = 0; i < 1000; i++) { seqA.push(rngA()); seqB.push(rngB()); }
ok('PRNG sequence identical for identical seeds', seqA.every((v, i) => v === seqB[i]));

// 2) fbm2D deterministic and bounded
const f1 = DA.PRNG.fbm2D(12.34, -56.78, 12345, 4);
const f2 = DA.PRNG.fbm2D(12.34, -56.78, 12345, 4);
ok('fbm2D deterministic', f1 === f2 && f1 >= -1 && f1 <= 1);

// 3) World determinism: terrain + roads agree for two independent constructions
const t1 = DA.makeTerrain('test-seed-42'), t2 = DA.makeTerrain('test-seed-42');
let heightsMatch = true;
for (let i = 0; i < 200; i++) {
  const x = (i * 137.3) - 5000, z = (i * 91.7) + 3333;
  if (t1.height(x, z) !== t2.height(x, z)) { heightsMatch = false; break; }
}
ok('terrain heights deterministic', heightsMatch);

const r1 = DA.makeRoads('test-seed-42'), r2 = DA.makeRoads('test-seed-42');
ok('road nearest() deterministic', JSON.stringify(r1.nearest(123, -456)) === JSON.stringify(r2.nearest(123, -456)));
ok('segmentsNear deterministic', JSON.stringify(r1.segmentsNear(0, 0, 400)) === JSON.stringify(r2.segmentsNear(0, 0, 400)));

// 4) World representation is finite and sane
const t = DA.makeTerrain('americano');
let finite = true;
for (let i = 0; i < 100; i++) {
  const h = t.height(i * 37 - 1800, i * 53 + 900);
  if (!Number.isFinite(h)) { finite = false; break; }
}
ok('terrain heights finite', finite);

// 5) Road network guarantees an arterial grid exists everywhere (connectivity backbone)
const roads = DA.makeRoads('connectivity-check');
const segs = roads.segmentsNear(0, 0, 800);
ok('road network enumerates segments', segs.length > 20);
const arterial = segs.filter(s => s.type === 'arterial' || s.type === 'highway');
ok('arterial/highway backbone present', arterial.length > 0);

process.exit(failures ? 1 : 0);
