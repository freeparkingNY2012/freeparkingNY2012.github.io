/**
 * Cockpit shell + dashboard instruments for the hood camera (task 3.2.2.1).
 *
 * One coherent shell scaled per vehicle (documented limitation — per-vehicle
 * bespoke cabins are out of scope). All meshes are procedural (no external
 * assets). Needles are driven per frame by main.js from mapCockpitInstruments
 * (src/cockpit.js) — never decorative constants.
 *
 * Geometry contract for callers:
 *   buildCockpit(spec) -> THREE.Group with userData {
 *     speedNeedle, rpmNeedle, wheel, dash
 *   }
 * The group's origin coincides with the car's local origin (sync via the
 * player mesh). Visibility is controlled by the camera mode in main.js.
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
  const dialMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d10, roughness: 0.35, metalness: 0.2,
    emissive: 0x39424f, emissiveIntensity: 0.55, // dim cold backlight
  });
  const dialFaceMat = new THREE.MeshStandardMaterial({
    color: 0x111318, roughness: 0.25, metalness: 0.1,
    emissive: 0x8fb4d8, emissiveIntensity: 0.16, // faint cool glow readable in day/night
  });
  const redDialMat = new THREE.MeshStandardMaterial({
    color: 0x140b0b, roughness: 0.3, metalness: 0.1,
    emissive: 0xd94a3a, emissiveIntensity: 0.32, // redline arc tint
  });
  const needleMat = new THREE.MeshStandardMaterial({
    color: 0xff5a3c, emissive: 0xff2e1a, emissiveIntensity: 1.35, roughness: 0.4,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.6, metalness: 0.15 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.35, metalness: 0.7 });

  const dashY = 0.34 + bodyH * 0.86;          // sits just above beltline, below glass
  const dashZ = L * 0.205;                    // front edge of cabin, facing the driver
  const dashW = W * 0.84;

  // ---- Dashboard slab ----------------------------------------------------
  const dash = new THREE.Mesh(new THREE.BoxGeometry(dashW, 0.085, 0.34), dashMat);
  dash.position.set(0, dashY, dashZ);
  group.add(dash);
  // Top pad (softer silhouette under the windshield)
  const pad = new THREE.Mesh(new THREE.BoxGeometry(dashW * 0.96, 0.05, 0.22), trimMat);
  pad.position.set(0, dashY + 0.065, dashZ + 0.02);
  group.add(pad);
  // Glovebox seam hint (driver side gets the cluster instead)
  const glove = new THREE.Mesh(new THREE.BoxGeometry(dashW * 0.30, 0.045, 0.02), trimMat);
  glove.position.set(dashW * 0.24, dashY - 0.02, dashZ + 0.175);
  group.add(glove);

  // ---- Gauge pods ---------------------------------------------------------
  // Gauges face the driver: cylinder axis along Z, tilted back slightly.
  const podR = Math.min(0.085, W * 0.051);
  const podTilt = -0.16;
  const podY = dashY + 0.065;
  const podZ = dashZ + 0.145;

  function makePod(cx, faceMat) {
    const pod = new THREE.Group();
    pod.position.set(cx, podY, podZ);
    pod.rotation.x = podTilt;

    const housing = new THREE.Mesh(new THREE.CylinderGeometry(podR, podR * 0.92, 0.05, 24), dialMat);
    housing.rotation.x = Math.PI / 2;
    pod.add(housing);

    const face = new THREE.Mesh(new THREE.CylinderGeometry(podR * 0.86, podR * 0.86, 0.012, 24), faceMat);
    face.rotation.x = Math.PI / 2;
    face.position.z = 0.026;
    pod.add(face);
    return pod;
  }

  function makeNeedle(len) {
    // Needle geometry translated so rotation pivots at the gauge center.
    const geo = new THREE.BoxGeometry(0.008, len, 0.006);
    geo.translate(0, len * 0.38, 0);
    const mesh = new THREE.Mesh(geo, needleMat);
    mesh.position.z = 0.036;
    return mesh;
  }

  // Tachometer (right of cluster center) and speedometer (left) — US layout
  // mirrors RPM right; diameter differs slightly for variety.
  const speedPod = makePod(-dashW * 0.18, dialFaceMat);
  const rpmPod = makePod(dashW * 0.18, dialFaceMat);
  // Redline arc (thin red rim wedge) on the tach to imply the red zone
  const redArc = new THREE.Mesh(new THREE.TorusGeometry(podR * 0.72, 0.008, 6, 18, Math.PI * 0.42), redDialMat);
  redArc.position.z = 0.033;
  redArc.rotation.z = Math.PI * 0.79;
  rpmPod.add(redArc);

  const speedNeedle = makeNeedle(podR * 0.74);
  const rpmNeedle = makeNeedle(podR * 0.74);
  speedPod.add(speedNeedle);
  rpmPod.add(rpmNeedle);

  // Center caps
  for (const pod of [speedPod, rpmPod]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 12), trimMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.038;
    pod.add(cap);
  }

  group.add(speedPod, rpmPod);

  // ---- Steering wheel ------------------------------------------------------
  const wheel = new THREE.Group();
  const wheelX = -dashW * 0.18; // driver side (left-hand drive)
  const wheelY = dashY + 0.10;
  const wheelZ = dashZ + 0.34;
  wheel.position.set(wheelX, wheelY, wheelZ);
  // Column angle: wheel plane tilted toward driver
  wheel.rotation.x = -0.42;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.021, 10, 28), wheelMat);
  wheel.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 14), rimMat);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  // Three spokes
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.135, 0.014), rimMat);
    const ang = (i / 3) * Math.PI * 2 - Math.PI / 2;
    spoke.position.set(Math.cos(ang) * 0.082, Math.sin(ang) * 0.082, 0);
    spoke.rotation.z = ang - Math.PI / 2;
    wheel.add(spoke);
  }
  // Column stalk back toward dash
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.32, 8), dashMat);
  stalk.rotation.x = Math.PI / 2 - 0.42;
  stalk.position.set(0, -0.05, -0.17);
  wheel.add(stalk);

  group.add(wheel);

  group.userData = { speedNeedle, rpmNeedle, wheel, dash };
  return group;
}
