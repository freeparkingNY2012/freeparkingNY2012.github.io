// DRIVE AMERICA — tests/save.test.mjs
import { DA } from './_setup.mjs';

function mockBackend() {
  const store = {};
  return {
    store: store,
    get: async (k, fallback) => (k in store ? store[k] : fallback),
    set: async (k, v) => { store[k] = v; return true; },
  };
}

export const tests = [
  ['Save: default state has version and zeroed fields', () => {
    const s = DA.save.defaultState();
    if (s.version !== 1) throw new Error('wrong version');
    if (s.vehicleId !== null) throw new Error('vehicleId should default null');
    if (s.damage !== 0) throw new Error('damage should default 0');
  }],
  ['Save: capture builds a state from a vehicle', () => {
    const fakeVehicle = {
      spec: { id: 'citycar' },
      state: { x: 10, y: 5, z: -20, vx: 3, vz: 4, yaw: 0.5 },
      damage: 0.2,
    };
    const s = DA.save.capture(fakeVehicle, { distance: 100, playTime: 30, seed: 'abc' });
    if (s.vehicleId !== 'citycar') throw new Error('vehicleId not captured');
    if (s.position[0] !== 10 || s.position[2] !== -20) throw new Error('position not captured');
    if (s.distance !== 100 || s.seed !== 'abc') throw new Error('extras not captured');
  }],
  ['Save: serialize/deserialize round-trips', () => {
    const s = DA.save.capture({ spec: { id: 'sportscar' }, state: { x: 1, y: 2, z: 3, vx: 0.1, vz: 0.2, yaw: 1.0 }, damage: 0.3 }, { distance: 50 });
    const json = DA.save.serialize(s);
    const back = DA.save.deserialize(json);
    if (back.vehicleId !== 'sportscar') throw new Error('round-trip lost vehicleId');
    if (Math.abs(back.position[1] - 2) > 1e-9) throw new Error('round-trip lost position');
    if (Math.abs(back.damage - 0.3) > 1e-9) throw new Error('round-trip lost damage');
  }],
  ['Save: deserialize rejects corrupt JSON', () => {
    const s = DA.save.deserialize('{not json');
    if (s.version !== 1) throw new Error('corrupt JSON should fall back to default');
  }],
  ['Save: normalize clamps damage to [0, 1]', () => {
    const s = DA.save.normalize({ damage: 5, position: [0, 0, 0], velocity: [0, 0] });
    if (s.damage !== 1) throw new Error('damage should be clamped to 1: ' + s.damage);
    const neg = DA.save.normalize({ damage: -2, position: [0, 0, 0], velocity: [0, 0] });
    if (neg.damage !== 0) throw new Error('damage should be clamped to 0');
  }],
  ['Save: normalize rejects invalid vectors', () => {
    const s = DA.save.normalize({ position: [1, 2], velocity: 'fast' });
    if (!(s.position.length === 3)) throw new Error('invalid position should fall back');
    if (!(Array.isArray(s.velocity) && s.velocity.length === 2)) throw new Error('invalid velocity should fall back');
  }],
  ['Save: save and load round-trip through a mock backend', async () => {
    const backend = mockBackend();
    const s = DA.save.capture({ spec: { id: 'citycar' }, state: { x: 9, y: 1, z: 8, vx: 2, vz: 3, yaw: 0.7 }, damage: 0.1 }, { distance: 75 });
    const ok = await DA.save.save(s, backend);
    if (!ok) throw new Error('save returned false');
    const loaded = await DA.save.load(backend);
    if (loaded.vehicleId !== 'citycar') throw new Error('load lost vehicleId');
    if (Math.abs(loaded.position[0] - 9) > 1e-9) throw new Error('load lost position');
  }],
  ['Save: load with empty backend returns default', async () => {
    const backend = mockBackend();
    const loaded = await DA.save.load(backend);
    if (loaded.vehicleId !== null) throw new Error('empty backend should return default');
  }],
  ['Save: save without a backend returns false', async () => {
    const ok = await DA.save.save(DA.save.defaultState(), null);
    if (ok) throw new Error('save without backend should return false');
  }],
  ['Save: applyTo restores vehicle state', () => {
    const state = { position: [5, 2, 5], velocity: [1, 2], yaw: 0.3, damage: 0.4, vehicleId: 'citycar' };
    const vehicle = { state: { x: 0, y: 0, z: 0, vx: 0, vz: 0, yaw: 0 }, damage: 0 };
    DA.save.applyTo(vehicle, state);
    if (vehicle.state.x !== 5 || vehicle.state.z !== 5) throw new Error('position not restored');
    if (Math.abs(vehicle.state.yaw - 0.3) > 1e-9) throw new Error('yaw not restored');
    if (Math.abs(vehicle.damage - 0.4) > 1e-9) throw new Error('damage not restored');
  }],
];
