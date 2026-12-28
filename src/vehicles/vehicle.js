/*
 * Drive America — vehicles: data + dynamics (Task 4.1..4.7).
 * Pure (no DOM/WebGL) so the physics is Node-testable (SYS-16.04/06).
 *
 * Bicycle model with per-axle friction circles, quasi-static longitudinal load
 * transfer, combined tire forces. Arcade/Assisted/Simulation/Hardcore differ
 * only in assists, never in the underlying model (ADR-0011).
 *
 * Specs are public-knowledge-derived and tagged 'estimated'.
 * Requirement IDs: VEH-4.1.01.., PHY-6.1..PHY-6.8, PHY-6.15.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  var GRAV = 9.81;

  // Public-knowledge style specs (estimated, not verified manufacturer data).
  var VEHICLES = [
    {
      id: 'muscle69', name: 'Vulture 429 GT', class: 'American muscle',
      inspiration: 'Late-60s big-block muscle car', confidence: 'estimated',
      mass: 1735, lf: 1.32, lr: 1.45, h: 0.52, iz: 2680,
      wheelRadius: 0.34, trackF: 1.52, trackR: 1.52,
      enginePos: 'front', drive: 'rwd',
      torque: 610, peakRpm: 4200, redline: 6200, idle: 900,
      gears: [3.03, 1.78, 1.35, 1.00, 0.79, 0.65], finalDrive: 3.25,
      cdA: 0.78, rolling: 0.0135, brakeDecel: 8.6,
      paint: 0x8a1f1f, accent: 0xdadada,
      Cf: 78000, Cr: 72000,
      blurb: 'Big-block torque, live-axle attitude. Slides if you provoke it.'
    },
    {
      id: 'daily', name: 'Meridian Terra 2.5', class: 'Daily driver',
      inspiration: 'Modern midsize family sedan', confidence: 'estimated',
      mass: 1520, lf: 1.18, lr: 1.42, h: 0.55, iz: 2380,
      wheelRadius: 0.315, trackF: 1.56, trackR: 1.56,
      enginePos: 'front', drive: 'fwd',
      torque: 240, peakRpm: 4100, redline: 6500, idle: 850,
      gears: [3.54, 2.05, 1.35, 0.94, 0.70, 0.55, 0.44], finalDrive: 3.29,
      cdA: 0.62, rolling: 0.012, brakeDecel: 8.2,
      paint: 0x2e4a5e, accent: 0xc9ced4,
      Cf: 84000, Cr: 70000,
      blurb: 'The car most Americans actually drive. Honest and predictable.'
    },
    {
      id: 'apex', name: 'Kaiten Apex R', class: 'Japanese supercar',
      inspiration: 'NA high-revving mid-engine supercar', confidence: 'estimated',
      mass: 1510, lf: 1.42, lr: 1.28, h: 0.47, iz: 2350,
      wheelRadius: 0.345, trackF: 1.63, trackR: 1.64,
      enginePos: 'mid', drive: 'rwd',
      torque: 540, peakRpm: 7400, redline: 8900, idle: 1050,
      gears: [3.13, 2.05, 1.55, 1.24, 1.03, 0.88, 0.75, 0.64], finalDrive: 3.44,
      cdA: 0.66, rolling: 0.0125, brakeDecel: 10.4,
      paint: 0xb8730f, accent: 0x1a1a1a,
      Cf: 95000, Cr: 82000,
      blurb: 'Nine thousand rpm of lightness. The benchmark everything else chases.'
    },
    {
      id: 'gwagon', name: 'Kessler Touring S6', class: 'German sports wagon',
      inspiration: 'Turbocharged inline-6 sport wagon', confidence: 'estimated',
      mass: 1785, lf: 1.22, lr: 1.46, h: 0.54, iz: 2820,
      wheelRadius: 0.34, trackF: 1.60, trackR: 1.61,
      enginePos: 'front', drive: 'awd',
      torque: 620, peakRpm: 3900, redline: 6800, idle: 820,
      gears: [4.40, 2.55, 1.64, 1.15, 0.86, 0.69, 0.55, 0.44], finalDrive: 3.52,
      cdA: 0.64, rolling: 0.0125, brakeDecel: 9.3,
      paint: 0x1e3a2f, accent: 0xb9c2cc,
      Cf: 91000, Cr: 80000,
      blurb: 'All-weather, all-road, all-day. The thinking person\'s rocket.'
    },
    {
      id: 'jsports', name: 'Hurdatari S15', class: 'Japanese sports coupe',
      inspiration: 'Lightweight FR sports coupe', confidence: 'estimated',
      mass: 1395, lf: 1.16, lr: 1.36, h: 0.50, iz: 2250,
      wheelRadius: 0.325, trackF: 1.50, trackR: 1.51,
      enginePos: 'front', drive: 'rwd',
      torque: 265, peakRpm: 6500, redline: 8000, idle: 900,
      gears: [3.83, 2.36, 1.69, 1.31, 1.00, 0.79], finalDrive: 3.70,
      cdA: 0.70, rolling: 0.0125, brakeDecel: 9.0,
      paint: 0xdadce0, accent: 0x23303d,
      Cf: 80000, Cr: 68000,
      blurb: 'Twelve hundred kilos of precision. Slides politely when asked.'
    }
  ];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Assist profiles. Affect feel only; same physics core everywhere (ADR-0011).
  var ASSISTS = {
    arcade:   { label: 'Arcade', stability: 0.85, countersteer: 0.75, throttleRamp: 7.5, brakeRamp: 10.5, description: 'Big safety net, effortless fun.' },
    assisted: { label: 'Assisted', stability: 0.5, countersteer: 0.4, throttleRamp: 6.5, brakeRamp: 9.5, description: 'Real feel with driver assistance.' },
    simulation: { label: 'Simulation', stability: 0.0, countersteer: 0.0, throttleRamp: 5.0, brakeRamp: 8.0, description: 'No aids. What you feel is what you get.' },
    hardcore: { label: 'Hardcore', stability: 0.0, countersteer: 0.0, throttleRamp: 7.5, brakeRamp: 11.0, description: 'Raw and relentless. Full throttle response.' }
  };

  function makeVehicle(specId) {
    var spec = null;
    for (var i = 0; i < VEHICLES.length; i++) if (VEHICLES[i].id === specId) spec = VEHICLES[i];
    if (!spec) spec = VEHICLES[0];
    return new Vehicle(spec);
  }

  function Vehicle(spec) {
    this.spec = spec;
    this.reset();
  }

  Vehicle.prototype.reset = function () {
    var s = this.spec;
    // World-frame pose
    this.x = 0; this.z = 0; this.y = 0;
    this.yaw = 0;
    // Body-frame velocity (vx forward, vy lateral +left of driver? +right)
    this.vx = 0; this.vy = 0; this.yawRate = 0;
    this.steer = 0;            // current front road-wheel angle (rad)
    this.throttleSm = 0; this.brakeSm = 0;
    this.wheelRot = 0; this.steerVis = 0;
    this.rpm = s.idle; this.gear = 1;
    this.speed = 0;            // signed magnitude (m/s)
    this.slipF = 0; this.slipR = 0;
    this.gLat = 0; this.gLon = 0;
    this.airborne = false; this.suspComp = 0;
    this.bodyRoll = 0; this.bodyPitch = 0;
    this.odometer = 0; this.offroadTime = 0;
    this.collisionTimer = 0;
    this._brakeHold = 0;
    this.damage = 0;           // 0..100
    this.assists = ASSISTS.assisted;
    // Scenario spawn can override x/z/yaw externally.
  };

  // Automatic: lowest gear whose rpm stays under the redline (never over-rev).
  Vehicle.prototype._bestGear = function (vMag) {
    var s = this.spec;
    var wheelRps = Math.abs(vMag) / (2 * Math.PI * s.wheelRadius);
    for (var g = 1; g <= s.gears.length; g++) {
      var ratio = s.gears[g - 1] * s.finalDrive;
      var rpm = wheelRps * ratio * 60;
      if (rpm <= s.redline * 0.97 || g === s.gears.length) {
        return { gear: g, rpm: Math.max(rpm, s.idle) };
      }
    }
    return { gear: s.gears.length, rpm: s.redline };
  };

  // Engine torque curve: broad flat midrange falling off near redline.
  Vehicle.prototype._engineTorque = function (rpm) {
    var s = this.spec;
    var x = (rpm - s.peakRpm) / (s.redline - s.idle);
    var shape = 1 - 1.15 * x * x;
    var lowEnd = 0.55 + 0.45 * clamp((rpm - s.idle) / (s.peakRpm - s.idle), 0, 1);
    return s.torque * clamp(shape, 0.18, 1.08) * lowEnd;
  };

  Vehicle.prototype.step = function (dt, input, roadInfo) {
    var s = this.spec;
    roadInfo = roadInfo || { onRoad: true, type: 'arterial' };

    // Smooth pedals.
    this.throttleSm += clamp(input.throttle * 1.6 - 0.06 - this.throttleSm, -dt * 4, dt * this.assists.throttleRamp);
    this.throttleSm = clamp(this.throttleSm, 0, 1);
    this.brakeSm += clamp(input.brake * 1.4 - this.brakeSm, -dt * 5, dt * this.assists.brakeRamp);
    this.brakeSm = clamp(this.brakeSm, 0, 1);

    var vMag = Math.sqrt(this.vx * this.vx + this.vy * this.vy);

    // Static hold: at a standstill with brake applied, hold position
    // (real brakes clamp the wheels; without this the brake term would
    // creep the car backward forever).
    if (vMag < 0.25 && this.throttleSm < 0.05) {
      var hold = Math.max(0, 1 - 14 * dt);
      this.vx *= hold; this.vy *= hold;
      this.yawRate *= Math.max(0, 1 - 10 * dt);
      vMag = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    }

    // ---- Steering (speed sensitive, rate limited) ----
    var maxSteer = lerp(0.62, 0.085, clamp(vMag / 52, 0, 1));
    var target = clamp(input.steer, -1, 1) * maxSteer;
    var rate = (Math.abs(target) > Math.abs(this.steer) ? 4.6 : 6.8);
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);

    // ---- Surfaces ----
    var onRoad = roadInfo.onRoad;
    var mu = onRoad ? (roadInfo.type === 'highway' ? 1.02 : 1.05) : 0.72;
    var rrCoef = onRoad ? s.rolling : 0.042;

    // ---- Longitudinal load transfer ----
    // (use current acceleration estimate from previous step via gLon smoothed)
    var L = s.lf + s.lr;
    var Nr = (s.lf / L) * s.mass * GRAV - (s.h / L) * s.mass * this.gLon;
    var Nf = (s.lr / L) * s.mass * GRAV + (s.h / L) * s.mass * this.gLon;
    Nf = clamp(Nf, s.mass * GRAV * 0.28, s.mass * GRAV * 0.78);
    Nr = clamp(Nr, s.mass * GRAV * 0.22, s.mass * GRAV * 0.72);

    // ---- Engine / drivetrain ----
    var gearSel = this._bestGear(vMag);
    this.gear = gearSel.gear; this.rpm = gearSel.rpm;
    var ratio = s.gears[this.gear - 1] * s.finalDrive;
    var torque = this._engineTorque(this.rpm) * this.throttleSm;
    var engineForce = torque * ratio / s.wheelRadius;
    var topForceCap = 1e9;

    // Reverse: engage only after the brake has been held ~0.8 s at standstill.
    var reversing = false;
    if (vMag < 0.4 && this.brakeSm > 0.4 && this.throttleSm < 0.05) {
      this._brakeHold = (this._brakeHold || 0) + dt;
    } else {
      this._brakeHold = 0;
    }
    if (this._brakeHold > 0.8) {
      reversing = true;
      engineForce = torque * ratio / s.wheelRadius;
    }

    // Tire-circle limits per axle.
    var maxFyF = mu * Nf, maxFyR = mu * Nr;

    // ---- Lateral (bicycle) ----
    var eps = 1.0;
    var speedSafe = Math.max(vMag, 2.5);
    this.slipF = this.steer - Math.atan2(this.vy + s.lf * this.yawRate, speedSafe);
    this.slipR = -Math.atan2(this.vy - s.lr * this.yawRate, speedSafe);
    var Fyf = -s.Cf * this.slipF;
    var Fyr = -s.Cr * this.slipR;

    // Stability assist: gentle rear grip boost when the tail steps out.
    var stabilityBoost = 1 + this.assists.stability * 0.35 * clamp(Math.abs(this.slipR) * 3 - 0.35, 0, 1);
    Fyr *= stabilityBoost;

    // Drive force distribution.
    var FxF = 0, FxR = 0;
    if (s.drive === 'fwd') FxF = reversing ? -engineForce : engineForce;
    else if (s.drive === 'rwd') FxR = reversing ? -engineForce : engineForce;
    else { FxF = engineForce * 0.42; FxR = engineForce * 0.58; if (reversing) { FxF = -FxF; FxR = -FxR; } }

    // Braking opposes current motion direction (tanh for smooth zero crossing).
    var brakeForce = this.brakeSm * s.mass * s.brakeDecel;
    var bSign = Math.tanh(this.vx / 0.8);
    FxF -= brakeForce * 0.68 * bSign;
    FxR -= brakeForce * 0.32 * bSign;

    // Friction circle per axle.
    var fF = Math.hypot(FxF, Fyf), fR = Math.hypot(FxR, Fyr);
    if (fF > maxFyF && fF > 1e-6) { var kF = maxFyF / fF; FxF *= kF; Fyf *= kF; }
    if (fR > maxFyR && fR > 1e-6) { var kR = maxFyR / fR; FxR *= kR; Fyr *= kR; }

    // Drag + rolling resistance.
    var drag = 0.5 * 1.225 * (s.cdA) * vMag * vMag * Math.sign(this.vx || 1);
    // Rolling resistance opposes motion; tanh fades it to zero at standstill.
    var rr = rrCoef * s.mass * GRAV * Math.tanh(this.vx / 1.5);

    var ax = (FxF + FxR - Math.sin(this.steer) * Fyf - drag - rr) / s.mass;
    var ay = (Fyf * Math.cos(this.steer) + Fyr) / s.mass;

    // ---- Integrate body-frame velocities ----
    this.vx += (ax + this.vy * this.yawRate) * dt;
    this.vy += (ay - this.vx * this.yawRate) * dt;
    this.yawRate += ((s.lf * Fyf * Math.cos(this.steer) - s.lr * Fyr) / s.iz) * dt;

    // Countersteer assist: damp yaw toward zero when tail slides.
    this.yawRate *= (1 - this.assists.countersteer * 0.25 * clamp(Math.abs(this.slipR) * 2 - 0.2, 0, 1) * dt * 60 * 0.016);

    // Handbrake: lock the rear → strong oversteer tendency.
    if (input.handbrake) {
      this.yawRate *= (1 + 0.9 * dt);
      this.vx -= this.vx * 0.55 * dt;
    }

    this.yaw += this.yawRate * dt;
    vMag = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    this.speed = Math.abs(this.vx) < 0.01 && Math.abs(this.vy) < 0.01 ? 0 : vMag;

    // ---- World position ----
    var fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    var rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    this.x += (fx * this.vx + rx * this.vy) * dt;
    this.z += (fz * this.vx + rz * this.vy) * dt;
    this.wheelRot += (vMag / s.wheelRadius) * dt;
    this.steerVis = this.steer;

    // ---- Telemetry / body ----
    var newGLon = clamp(ax / GRAV, -1.5, 1.5);
    var newGLat = clamp(ay / GRAV, -1.8, 1.8);
    this.gLon = lerp(this.gLon, newGLon, 0.35);
    this.gLat = lerp(this.gLat, newGLat, 0.35);
    this.bodyRoll = lerp(this.bodyRoll, -this.gLat * 0.055, 0.16);
    this.bodyPitch = lerp(this.bodyPitch, this.gLon * 0.038, 0.16);
    this.suspComp = clamp(0.05 + this.gLon * 0.01, -0.02, 0.12);
    if (!onRoad) this.offroadTime += dt;
    this.odometer += vMag * dt;
    this.collisionTimer = Math.max(0, this.collisionTimer - dt);

    // Soft floor: prevent NaN runaway.
    if (!isFinite(this.vx) || !isFinite(this.vy) || !isFinite(this.yaw)) this.reset();
    return this;
  };

  DA.VEHICLES = VEHICLES;
  DA.ASSISTS = ASSISTS;
  DA.makeVehicle = makeVehicle;
  DA.Vehicle = Vehicle;
})();
