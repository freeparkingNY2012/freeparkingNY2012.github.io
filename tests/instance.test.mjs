// DRIVE AMERICA — tests/instance.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Instance: unit road segment is a valid quad', () => {
    const seg = DA.instance.unitRoadSegment();
    if (seg.positions.length !== 12) throw new Error('wrong vertex count');
    if (seg.indices.length !== 6) throw new Error('wrong index count');
    if (seg.vertexCount !== 4) throw new Error('wrong vertexCount');
  }],
  ['Instance: segment transform places segment at the given midpoint', () => {
    // segment from (0,0) to (10,0): midpoint (5,0), forward +x
    const t = DA.instance.segmentTransform(5, 0, 10, 0, 2, 10);
    // translation column is the last column (indices 12, 13, 14)
    if (Math.abs(t[12] - 5) > 1e-6) throw new Error('translate x wrong: ' + t[12]);
    if (Math.abs(t[14] - 0) > 1e-6) throw new Error('translate z wrong: ' + t[14]);
  }],
  ['Instance: segment transform scales width and length', () => {
    // unit segment scaled: halfWidth 2 -> full width 4 (sx=4), length 5 (sz column)
    const t = DA.instance.segmentTransform(0, 0, 0, 5, 2, 5);
    // col0 x = right axis scaled. forward is +z here, right = +x, so col0 = (4, 0, 0, 0)
    if (Math.abs(t[0] - 4) > 1e-6) throw new Error('scale x wrong: ' + t[0]);
    // col2 z = forward scaled = 5
    if (Math.abs(t[10] - 5) > 1e-6) throw new Error('scale z wrong: ' + t[10]);
  }],
  ['Instance: segment transform is deterministic', () => {
    const a = DA.instance.segmentTransform(10, 20, 3, 4, 2, 5);
    const b = DA.instance.segmentTransform(10, 20, 3, 4, 2, 5);
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) throw new Error('transform not deterministic at ' + i);
    }
  }],
  ['Instance: buildRoadInstances produces one instance per segment', () => {
    const roads = [
      { id: 0, points: [[0, 0, 0], [10, 0, 0], [20, 0, 0]], width: 4, color: 0x3a3f47 },
      { id: 1, points: [[0, 0, 0], [5, 0, 5]], width: 3, color: 0x4a4a55 },
    ];
    const inst = DA.instance.buildRoadInstances(roads);
    // 2 segments from road 0 + 1 from road 1 = 3 instances
    if (inst.count !== 3) throw new Error('wrong instance count: ' + inst.count);
    if (inst.transforms.length !== 3 * 16) throw new Error('wrong transforms length');
    if (inst.colors.length !== 3 * 4) throw new Error('wrong colors length');
  }],
  ['Instance: buildRoadInstances colors are normalized [0,1]', () => {
    const roads = [{ id: 0, points: [[0, 0, 0], [5, 0, 0]], width: 4, color: 0xffffff }];
    const inst = DA.instance.buildRoadInstances(roads);
    for (const c of inst.colors) {
      if (c < 0 || c > 1) throw new Error('color out of [0,1]: ' + c);
    }
  }],
  ['Instance: buildRoadInstances is deterministic', () => {
    const roads = [{ id: 0, points: [[0, 0, 0], [10, 0, 0], [20, 0, 0]], width: 4, color: 0x333333 }];
    const a = DA.instance.buildRoadInstances(roads);
    const b = DA.instance.buildRoadInstances(roads);
    if (a.count !== b.count) throw new Error('count differs');
    for (let i = 0; i < a.transforms.length; i++) {
      if (a.transforms[i] !== b.transforms[i]) throw new Error('transform differs at ' + i);
    }
  }],
  ['Instance: hexToRgb converts correctly', () => {
    const c = DA.instance.hexToRgb(0xff0000);
    if (Math.abs(c[0] - 1) > 1e-6 || Math.abs(c[1] - 0) > 1e-6 || Math.abs(c[2] - 0) > 1e-6)
      throw new Error('red conversion wrong: ' + c.join(','));
  }],
];
