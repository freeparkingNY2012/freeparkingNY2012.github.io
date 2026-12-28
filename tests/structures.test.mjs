// DRIVE AMERICA — tests/structures.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Structures: interchanges generated at highway crossings', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'struct', half: 2000, spacing: 500 });
    // Scan edge chunks where the perimeter highway is.
    let all = [];
    for (const [cx, cz] of [[4, 0], [0, 4], [-4, 0], [0, -4]]) {
      const ch = cm.get(cx, cz);
      all = all.concat(ch.getStructures(() => 0).interchanges);
    }
    if (!(all.length > 0)) throw new Error('no interchanges generated at highway crossings');
    for (const ix of all) {
      if (ix.roads.length < 2) throw new Error('interchange references < 2 roads');
      if (!ix.ramps || ix.ramps.length !== 2) throw new Error('interchange missing ramps');
    }
  }],
  ['Structures: interchanges are deterministic', () => {
    const a = DA.chunks.createChunkManager({ size: 500, seed: 'struct2', half: 2000, spacing: 500 });
    const b = DA.chunks.createChunkManager({ size: 500, seed: 'struct2', half: 2000, spacing: 500 });
    const ia = a.get(4, 0).getStructures(() => 0).interchanges;
    const ib = b.get(4, 0).getStructures(() => 0).interchanges;
    if (ia.length !== ib.length) throw new Error('interchange count differs');
    for (let i = 0; i < ia.length; i++) {
      if (ia[i].x !== ib[i].x || ia[i].z !== ib[i].z) throw new Error('interchange differs at ' + i);
    }
  }],
  ['Structures: findCrossing detects highway crossing', () => {
    // two perpendicular highway centerlines
    const ra = { id: 0, points: [[0, 0, 0], [100, 0, 0]], surface: { type: 'highway' } };
    const rb = { id: 1, points: [[50, 0, -50], [50, 0, 50]], surface: { type: 'highway' } };
    const ip = DA.structures.findCrossing(ra, rb);
    if (!ip) throw new Error('no crossing detected');
    if (Math.abs(ip.x - 50) > 1e-6 || Math.abs(ip.z - 0) > 1e-6) throw new Error('wrong crossing point');
  }],
  ['Structures: bridge classified when terrain drops below the road', () => {
    // road stays level while terrain drops away (valley) -> bridge
    const road = { id: 0, points: [[0, 0, 0], [50, 0, 0], [100, 0, 0]], surface: { type: 'arterial' } };
    const terrainHeight = () => -40; // terrain 40m below the road everywhere
    const segs = DA.structures.classifyStructures(road, terrainHeight, { bridgeMinSpan: 30 });
    const bridges = segs.filter((s) => s.type === 'bridge');
    if (!(bridges.length > 0)) throw new Error('no bridge classified over valley');
  }],
  ['Structures: tunnel classified on steep grade', () => {
    // road climbing a steep slope -> tunnel
    const road = { id: 0, points: [[0, 0, 0], [20, 0, 0], [40, 0, 0]], surface: { type: 'arterial' } };
    const terrainHeight = (x, z) => x * 2; // steep slope (grade ~2)
    const segs = DA.structures.classifyStructures(road, terrainHeight, { tunnelMaxGrade: 0.45 });
    const tunnels = segs.filter((s) => s.type === 'tunnel');
    if (!(tunnels.length > 0)) throw new Error('no tunnel classified on steep grade');
  }],
  ['Structures: flat road produces no structures', () => {
    const road = { id: 0, points: [[0, 0, 0], [50, 0, 0], [100, 0, 0]], surface: { type: 'arterial' } };
    const terrainHeight = () => 0; // flat
    const segs = DA.structures.classifyStructures(road, terrainHeight);
    if (!(segs.length === 0)) throw new Error('flat road should produce no structures, got ' + segs.length);
  }],
  ['Structures: chunk structures cache is stable', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'struct3', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const a = ch.getStructures(() => 0);
    const b = ch.getStructures(() => 0);
    if (a !== b) throw new Error('structures not cached (regenerated)');
  }],
];
