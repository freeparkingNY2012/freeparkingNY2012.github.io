/**
 * Cockpit shell + dashboard instruments for the hood/first-person camera (task 3.2.2.1).
 *
 * Layout (car forward = +Z, left-hand drive), origin = car local origin:
 *   seat (driver)        z ≈ -0.10   eye camera z ≈ +0.09, y ≈ 1.22
 *   steering wheel       z ≈ +0.34   in front of driver
 *   dash / gauge cluster z ≈ +0.48–0.75, ahead of wheel
 *   glass house          dashed through z ≈ ±0.76
 *
 * One coherent shell scaled per vehicle (documented limitation — per-vehicle
 * bespoke cabins are out of scope). All meshes are procedural (no external
 * assets). Needles are driven per frame by main.js from
 * mapCockpitInstruments (src/cockpit.js) — never decorative constants.
 *
 * Contract for callers:
 *   buildCockpit(spec) -> THREE.Group with userData { speedNeedle, rpmNeedle, wheel, dash, podSpeed, podRpm }
 */

import * as THREE from 'three';

export function buildCockpit(spec) {
  const W = spec.width;
  const L = spec.length;
  const H = spec.height;
  const bodyH = H * 0.52;

  const group = new THREE.Group();
  group.name = 'cockpit';

  // Materials (shared instances, no external textures — procedural only).
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.82, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.45, metalness: 0.55 });
  const podMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d10, roughness: 0.35, metalness: 0.2,
    emissive: 0x39424f, emissiveIntensity: 0.5, // dim cold backlight
  });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0x101318, roughness: 0.3, metalness: 0.1,
    emissive: 0x6f92ad, emissiveIntensity: 0.28, // faint cool glow, readable day and night
  });
  const redDialMat = new THREE.MeshStandardMaterial({
    color: 0x140b0b, roughness: 0.3, metalness: 0.1,
    emissive: 0xd94a3a, emissiveIntensity: 0.45, // redline arc tint
  });
  const needleMat = new THREE.MeshStandardMaterial({
    color: 0xff5a3c, emissive: 0xff2e1a, emissiveIntensity: 1.35, roughness: 0.4,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.6, metalness: 0.15 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.35, metalness: 0.7 });

  // ---- Dashboard slab (ahead of driver, below the glass line) --------------
  const dashY = 0.32 + bodyH * 0.78;         // ≈ 0.87 for a 1.35 m sedan
  const dashZ = L * 0.13;                    // ≈ +0.58 for a 4.45 m car
  const dashW = W * 0.86;
  const dashD = 0.30;

  const dash = new THREE.Mesh(new THREE.BoxGeometry(dashW, 0.075, dashD), dashMat);
  dash.position.set(0, dashY, dashZ);
  group.add(dash);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(dashW * 0.97, 0.045, dashD * 0.72), trimMat);
  pad.position.set(0, dashY + 0.06, dashZ - 0.015);
  group.add(pad);

  // Glovebox seam hint (passenger side)
  const glove = new THREE.Mesh(new THREE.BoxGeometry(dashW * 0.30, 0.04, 0.02), trimMat);
  glove.position.set(dashW * 0.25, dashY - 0.015, dashZ - dashD * 0.5 - 0.005);
  group.add(glove);

  // ---- Gauge pods (face the driver, tilted up toward the eyes) -------------
  const podR = Math.min(0.085, W * 0.048);
  const podY = dashY + 0.115;
  const podZ = dashZ - 0.055;                // driver-side lip of the dash
  const podTilt = 0.20;

  const driverX = -W * 0.18;                 // ≈ -0.33, left seat

  function makePod(cx, faceMaterial) {
    const pod = new THREE.Group();
    pod.position.set(cx, podY, podZ);
    pod.rotation.x = podTilt;

    const housing = new THREE.Mesh(new THREE.CylinderGeometry(podR, podR * 0.94, 0.05, 26), podMat);
    housing.rotation.x = Math.PI / 2;        // axis along Z
    pod.add(housing);

    const face = new THREE.Mesh(new THREE.CylinderGeometry(podR * 0.86, podR * 0.86, 0.012, 26), faceMaterial);
    face.rotation.x = Math.PI / 2;
    face.position.z = -0.026;                // faces -Z (toward driver)
    pod.add(face);
    return pod;
  }

  function makeNeedle(len) {
    // Translated so rotation.z pivots at the gauge center.
    const geo = new THREE.BoxGeometry(0.009, len, 0.006);
    geo.translate(0, len * 0.38, 0);
    const mesh = new THREE.Mesh(geo, needleMat);
    mesh.position.z = -0.036;                // proud of the face, driver side
    return mesh;
  }

  // Cluster sits directly ahead of the driver: speedo left, tach right.
  const speedPod = makePod(driverX - podR * 0.75, faceMat);
  const rpmPod = makePod(driverX + podR * 0.85, faceMat);

  // Redline arc wedge on the tach
  const redArc = new THREE.Mesh(
    new THREE.TorusGeometry(podR * 0.70, 0.0085, 6, 20, Math.PI * 0.40),
    redDialMat
  );
  redArc.position.z = -0.033;
  redArc.rotation.z = Math.PI * 0.80;
  rpmPod.add(redArc);

  const speedNeedle = makeNeedle(podR * 0.74);
  const rpmNeedle = makeNeedle(podR * 0.74);
  speedPod.add(speedNeedle);
  rpmPod.add(rpmNeedle);

  for (const pod of [speedPod, rpmPod]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.016, 12), trimMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = -0.038;
    pod.add(cap);
  }

  group.add(speedPod, rpmPod);

  // ---- Steering wheel --------------------------------------------------------
  const wheel = new THREE.Group();
  wheel.position.set(driverX, dashY + 0.055, dashZ - 0.235);
  wheel.rotation.x = 0.42;                   // top of rim tips toward driver

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.021, 10, 30), wheelMat);
  wheel.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.032, 16), rimMat);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.132, 0.014), rimMat);
    const ang = (i / 3) * Math.PI * 2 - Math.PI / 2;
    spoke.position.set(Math.cos(ang) * 0.082, Math.sin(ang) * 0.082, 0);
    spoke.rotation.z = ang - Math.PI / 2;
    wheel.add(spoke);
  }
  // Direction stalk + column back into the dash
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.021, 0.26, 8), dashMat);
  stalk.rotation.x = Math.PI / 2 - 0.48;
  stalk.position.set(0, 0.035, 0.115);
  wheel.add(stalk);

  group.add(wheel);

  group.userData = { speedNeedle, rpmNeedle, wheel, dash, podSpeed: speedPod, podRpm: rpmPod };
  return group;
}
