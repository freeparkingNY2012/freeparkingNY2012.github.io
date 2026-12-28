// DRIVE AMERICA — tests/physics.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Physics: speed bounded by drag at steady-state throttle', () => {
    const spec = DA.specs.VEHICLES[0];
    const v = DA.physics.createVehicle(spec);
    v.reset(0, 0, 0);
    // hold full throttle for many steps; speed must converge and not explode
    for (let i = 0; i < 6000; i++) v.step({ throttle: 1, brake: 0, steer: 0, dt: DA.physics.DT });
    const sp = v.state.speed;
    if (!(sp > 0)) throw new Error('vehicle did not move');
    if (sp > 120) throw new Error('speed unbounded: ' + sp.toFixed(1));
  }],
  ['Physics: brake decelerates a moving vehicle', () => {
    const spec = DA.specs.VEHICLES[0];
    const v = DA.physics.createVehicle(spec);
    v.reset(0, 0, 0);
    for (let i = 0; i < 300; i++) v.step({ throttle: 1, brake: 0, steer: 0, dt: DA.physics.DT });
    const before = v.state.speed;
    for (let i = 0; i < 300; i++) v.step({ throttle: 0, brake: 1, steer: 0, dt: DA.physics.DT });
    const after = v.state.speed;
    if (after >= before) throw new Error('brake did not reduce speed: ' + before + ' -> ' + after);
  }],
  ['Physics: steering produces yaw change at speed', () => {
    const spec = DA.specs.VEHICLES[0];
    const v = DA.physics.createVehicle(spec);
    v.reset(0, 0, 0);
    // build speed
    for (let i = 0; i < 200; i++) v.step({ throttle: 1, brake: 0, steer: 0, dt: DA.physics.DT });
    const yaw0 = v.state.yaw;
    for (let i = 0; i < 200; i++) v.step({ throttle: 0.4, brake: 0, steer: 1, dt: DA.physics.DT });
    const yaw1 = v.state.yaw;
    if (Math.abs(yaw1 - yaw0) < 0.01) throw new Error('steering did not change yaw');
  }],
  ['Physics: suspension stays within travel limits', () => {
    const spec = DA.specs.VEHICLES[0];
    const v = DA.physics.createVehicle(spec);
    v.reset(0, 0, 0);
    for (let i = 0; i < 4000; i++) {
      v.step({ throttle: (i % 200) < 100 ? 1 : 0, brake: 0, steer: (i % 400) < 200 ? 0.5 : -0.5, dt: DA.physics.DT });
      for (let c = 0; c < 4; c++) {
        if (v.state.susp[c] < -0.001 || v.state.susp[c] > spec.suspensionTravel + 0.001)
          throw new Error('suspension out of range: ' + v.state.susp[c]);
      }
    }
  }],
  ['Physics: lateral acceleration respects grip limit', () => {
    const spec = DA.specs.VEHICLES[0];
    const v = DA.physics.createVehicle(spec);
    v.reset(0, 0, 0);
    for (let i = 0; i < 500; i++) {
      v.step({ throttle: 1, brake: 0, steer: 1, dt: DA.physics.DT });
      const grip = (spec.tireGrip * 9.81) * (v.state.onRoad ? 1 : 0.6);
      if (Math.abs(v.state.lateralAccel) > grip + 0.01)
        throw new Error('lateral accel exceeds grip: ' + v.state.lateralAccel + ' > ' + grip);
    }
  }],
  ['Physics: fixed-step determinism — identical inputs yield identical state', () => {
    const spec = DA.specs.VEHICLES[0];
    const a = DA.physics.createVehicle(spec);
    const b = DA.physics.createVehicle(spec);
    a.reset(0, 0, 0); b.reset(0, 0, 0);
    for (let i = 0; i < 1000; i++) {
      const inp = { throttle: i % 3 / 3, brake: (i % 7) / 7, steer: (i % 5 - 2) / 2, dt: DA.physics.DT };
      a.step(inp); b.step(inp);
    }
    if (a.state.x !== b.state.x || a.state.z !== b.state.z || a.state.yaw !== b.state.yaw || a.state.speed !== b.state.speed)
      throw new Error('fixed-step simulation is not deterministic');
  }],
  ['Physics: accumulator-independent — resuming with gaps yields same total state', () => {
    const spec = DA.specs.VEHICLES[0];
    const a = DA.physics.createVehicle(spec);
    const b = DA.physics.createVehicle(spec);
    a.reset(0, 0, 0); b.reset(0, 0, 0);
    // a: continuous fixed steps
    for (let i = 0; i < 600; i++) a.step({ throttle: 0.7, brake: 0, steer: 0.2, dt: DA.physics.DT });
    // b: same total sim time but run in fewer, larger-gap batches (still fixed dt internally)
    for (let batch = 0; batch < 60; batch++) {
      for (let i = 0; i < 10; i++) b.step({ throttle: 0.7, brake: 0, steer: 0.2, dt: DA.physics.DT });
    }
    if (Math.abs(a.state.speed - b.state.speed) > 1e-9)
      throw new Error('fixed-step totals diverge across batching');
  }],
];
