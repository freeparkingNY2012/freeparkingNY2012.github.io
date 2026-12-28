import { DA } from './load.mjs';

let failures = 0;
const ok = (name, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failures++;
};

const spec = DA.VEHICLES[1]; // Meridian Terra (daily sedan)
const mk = () => { const v = DA.makeVehicle(spec.id); v.assists = DA.ASSISTS.assisted; return v; };

// 1) Stationary stability: zero input from rest stays at rest
{
  const v = mk();
  for (let i = 0; i < 600; i++) v.step(1 / 120, { throttle: 0, brake: 0, steer: 0, handbrake: false }, { onRoad: true, type: 'arterial' });
  ok('stationary car remains stationary', Math.abs(v.vx) < 1e-6 && Math.abs(v.vy) < 1e-6 && Math.abs(v.yawRate) < 1e-6);
}

// 2) Braking from 30 m/s reduces speed monotonically
{
  const v = mk();
  v.vx = 30;
  let prev = 30, monotonic = true;
  for (let i = 0; i < 600; i++) {
    v.step(1 / 120, { throttle: 0, brake: 1, steer: 0, handbrake: false }, { onRoad: true, type: 'arterial' });
    const s = Math.sqrt(v.vx * v.vx + v.vy * v.vy);
    if (s > 1.0 && prev > 1.0 && s > prev + 1e-9) monotonic = false;
    prev = s;
  }
  ok('braking is monotonic deceleration', monotonic);
  ok('braking brings car near stop', prev < 2);
}

// 3) Full throttle accelerates forward
{
  const v = mk();
  for (let i = 0; i < 120 * 8; i++) v.step(1 / 120, { throttle: 1, brake: 0, steer: 0, handbrake: false }, { onRoad: true, type: 'arterial' });
  const s = Math.sqrt(v.vx * v.vx + v.vy * v.vy);
  ok('full throttle accelerates (>20 m/s in 8s)', s > 20);
  ok('rpm within limits at speed', v.rpm > 0 && v.rpm <= spec.redline + 1);
  ok('gear advanced beyond 1', v.gear >= 2);
}

// 4) Grip limit: lateral acceleration stays bounded near µ*g
{
  const v = mk();
  v.vx = 22;
  let maxG = 0;
  for (let i = 0; i < 120 * 6; i++) {
    v.step(1 / 120, { throttle: 0.25, brake: 0, steer: 0.9, handbrake: false }, { onRoad: true, type: 'arterial' });
    maxG = Math.max(maxG, Math.abs(v.gLat));
  }
  ok('lateral accel bounded by grip (<=1.35g)', maxG <= 1.35);
  ok('state remains finite under hard cornering',
     Number.isFinite(v.vx) && Number.isFinite(v.vy) && Number.isFinite(v.yaw) && Number.isFinite(v.yawRate));
}

// 5) Fixed-step convergence: 1/120 vs 1/240 agree closely over 1 s
{
  const a = mk(); a.vx = 18;
  for (let i = 0; i < 120; i++) a.step(1 / 120, { throttle: 0.6, brake: 0, steer: 0.4, handbrake: false }, { onRoad: true, type: 'arterial' });
  const b = mk(); b.vx = 18;
  for (let i = 0; i < 240; i++) b.step(1 / 240, { throttle: 0.6, brake: 0, steer: 0.4, handbrake: false }, { onRoad: true, type: 'arterial' });
  const dPos = Math.hypot(a.x - b.x, a.z - b.z);
  ok('fixed-step convergence (<0.35 m over 1s)', dPos < 0.35);
}

// 6) Stress: full lock + full throttle for 3 s never produces NaN
{
  const v = mk();
  for (let i = 0; i < 360; i++) v.step(1 / 120, { throttle: 1, brake: 0, steer: 1, handbrake: false }, { onRoad: true, type: 'local' });
  ok('stress scenario stays finite',
     Number.isFinite(v.x) && Number.isFinite(v.z) && Number.isFinite(v.vx) && Number.isFinite(v.vy) && Number.isFinite(v.yaw));
}

// 7) Off-road reduces grip vs asphalt
{
  const road = mk(); road.vx = 18;
  const dirt = mk(); dirt.vx = 18;
  let roadG = 0, dirtG = 0;
  for (let i = 0; i < 360; i++) {
    road.step(1 / 120, { throttle: 0.2, brake: 0, steer: 0.8, handbrake: false }, { onRoad: true, type: 'arterial' });
    dirt.step(1 / 120, { throttle: 0.2, brake: 0, steer: 0.8, handbrake: false }, { onRoad: false, type: 'dirt' });
    roadG = Math.max(roadG, Math.abs(road.gLat));
    dirtG = Math.max(dirtG, Math.abs(dirt.gLat));
  }
  ok('asphalt grip exceeds dirt grip', roadG > dirtG);
}

process.exit(failures ? 1 : 0);
