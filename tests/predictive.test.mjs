// DRIVE AMERICA — tests/predictive.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Predictive: no velocity keeps symmetric diamond load', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'pred', half: 2000, spacing: 500, loadRadius: 2 });
    cm.update(250, 250);
    const active = cm.activeChunks();
    if (active.length !== 13) throw new Error('expected 13 chunks without velocity, got ' + active.length);
  }],
  ['Predictive: velocity ahead loads chunks in the travel direction', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'pred', half: 2000, spacing: 500, loadRadius: 1 });
    // Vehicle at chunk (0,0) traveling +x at high speed -> chunks ahead in +x loaded.
    cm.update(250, 250, 30, 0);
    const active = cm.activeChunks();
    const keys = active.map((c) => c.cx + ',' + c.cz);
    // With loadRadius 1 and a +x lead, chunk (2,0) (two ahead in +x) should be loaded.
    if (!keys.some((k) => k === '2,0')) throw new Error('did not predictively load chunk ahead in +x: ' + keys.join(' '));
  }],
  ['Predictive: velocity in -z loads chunks behind in -z', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'pred', half: 2000, spacing: 500, loadRadius: 1 });
    cm.update(250, 250, 0, -30);
    const active = cm.activeChunks();
    const keys = active.map((c) => c.cx + ',' + c.cz);
    if (!keys.some((k) => k === '0,-2')) throw new Error('did not predictively load chunk ahead in -z: ' + keys.join(' '));
  }],
  ['Predictive: diagonal velocity loads in both axes', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'pred', half: 2000, spacing: 500, loadRadius: 1 });
    cm.update(250, 250, 30, 30);
    const active = cm.activeChunks();
    const keys = active.map((c) => c.cx + ',' + c.cz);
    // Ahead in +x and +z simultaneously
    if (!keys.some((k) => k === '2,0' || k === '0,2' || k === '2,2' || k === '1,2' || k === '2,1'))
      throw new Error('did not predictively load diagonal ahead chunks: ' + keys.join(' '));
  }],
  ['Predictive: active count stays bounded with high speed', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'pred', half: 2000, spacing: 500, loadRadius: 2 });
    cm.update(250, 250, 200, 0); // very high speed, lead capped at 3
    const active = cm.activeChunks();
    // loadRadius 2 diamond = 13, plus lead extends but diamond keeps it bounded.
    if (active.length > 30) throw new Error('active count not bounded with high speed: ' + active.length);
  }],
  ['Predictive: update is deterministic for same position+velocity', () => {
    const a = DA.chunks.createChunkManager({ size: 500, seed: 'pred', half: 2000, spacing: 500, loadRadius: 1 });
    const b = DA.chunks.createChunkManager({ size: 500, seed: 'pred', half: 2000, spacing: 500, loadRadius: 1 });
    a.update(250, 250, 30, 0);
    b.update(250, 250, 30, 0);
    const ka = a.activeChunks().map((c) => c.cx + ',' + c.cz).sort();
    const kb = b.activeChunks().map((c) => c.cx + ',' + c.cz).sort();
    if (ka.join('|') !== kb.join('|')) throw new Error('predictive loading not deterministic');
  }],
];
