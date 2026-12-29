import * as THREE from 'three';
import { mapCockpitInstruments } from './cockpit.js';

function box(parent, material, size, position) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function gaugeTexture(label, redline = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#11151b'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#77818c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
  ctx.save(); ctx.translate(128, 128);
  for (let i = 0; i <= 10; i++) {
    const angle = (-125 + i * 25) * Math.PI / 180;
    const inner = i >= 8 && redline ? 82 : 91;
    ctx.strokeStyle = i >= 8 && redline ? '#ff5353' : '#d7dde5';
    ctx.lineWidth = i % 2 === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(Math.sin(angle) * inner, -Math.cos(angle) * inner);
    ctx.lineTo(Math.sin(angle) * 103, -Math.cos(angle) * 103);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#e8edf2'; ctx.font = 'bold 25px monospace'; ctx.textAlign = 'center';
  ctx.fillText(label, 128, 174);
  ctx.fillStyle = '#8f9aa7'; ctx.font = '15px monospace'; ctx.fillText('DRIVE AMERICA', 128, 199);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGauge(parent, x, y, z, label, redline = false) {
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.17, 32),
    new THREE.MeshBasicMaterial({ map: gaugeTexture(label, redline), side: THREE.DoubleSide }),
  );
  face.position.set(x, y, z);
  face.rotation.y = Math.PI; // face the driver at negative local Z
  parent.add(face);
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z - 0.012);
  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.135, 0.008),
    new THREE.MeshBasicMaterial({ color: redline ? 0xff6b4a : 0xffb020 }),
  );
  needle.position.y = 0.052;
  pivot.add(needle);
  parent.add(pivot);
  return pivot;
}

/** Procedural interior shell and live dashboard, in vehicle-local coordinates. */
export function buildCockpitMesh(spec) {
  const group = new THREE.Group();
  group.name = 'procedural-cockpit';
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x171b21, roughness: 0.88, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x303741, roughness: 0.65, metalness: 0.25 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x252a31, roughness: 0.95 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.72 });

  box(group, dashMat, [1.58, 0.30, 0.34], [0, 0.94, 0.79]);
  box(group, trimMat, [1.48, 0.055, 0.36], [0, 1.105, 0.78]);
  box(group, dashMat, [0.16, 0.42, 0.18], [-0.38, 0.69, 0.48]);
  // Seat backs sit behind the driver camera and make the interior a real shell.
  box(group, seatMat, [0.52, 0.72, 0.18], [-0.38, 0.72, -0.62]);
  box(group, seatMat, [0.52, 0.72, 0.18], [0.38, 0.72, -0.62]);
  // Windshield pillars frame the view without covering the road.
  box(group, trimMat, [0.045, 0.68, 0.055], [-0.79, 1.39, 0.79]);
  box(group, trimMat, [0.045, 0.68, 0.055], [0.79, 1.39, 0.79]);
  box(group, trimMat, [1.62, 0.045, 0.055], [0, 1.72, 0.79]);

  // Local +X is screen-left when looking along +Z (US left-hand drive).
  const speedNeedle = makeGauge(group, 0.30, 1.00, 0.605, 'MPH');
  const rpmNeedle = makeGauge(group, -0.30, 1.00, 0.605, 'RPM', true);

  const gearCanvas = document.createElement('canvas');
  gearCanvas.width = 128; gearCanvas.height = 64;
  const gearTexture = new THREE.CanvasTexture(gearCanvas);
  gearTexture.colorSpace = THREE.SRGBColorSpace;
  const gearFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.11),
    new THREE.MeshBasicMaterial({ map: gearTexture, transparent: true, side: THREE.DoubleSide }),
  );
  gearFace.position.set(0, 1.00, 0.602);
  gearFace.rotation.y = Math.PI;
  group.add(gearFace);

  const brakeLight = box(group,
    new THREE.MeshStandardMaterial({ color: 0x3a0808, emissive: 0xff2020, emissiveIntensity: 0.1 }),
    [0.12, 0.045, 0.018], [0.57, 1.03, 0.60]);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.38, 0.64, 0.22);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 28), wheelMat);
  steeringWheel.add(rim);
  box(steeringWheel, wheelMat, [0.36, 0.030, 0.030], [0, 0, 0]);
  box(steeringWheel, wheelMat, [0.030, 0.34, 0.030], [0, 0, 0]);
  box(steeringWheel, trimMat, [0.15, 0.10, 0.05], [0, 0, 0.015]);
  group.add(steeringWheel);

  group.userData = { speedNeedle, rpmNeedle, steeringWheel, brakeLight, gearCanvas, gearTexture, gearLabel: '' };
  syncCockpitMesh(group, spec, { speed: 0, rpm: spec.idleRpm, gear: 1, steering: 0, brake: 0 });
  return group;
}

/** Update only from real vehicle state; no decorative/fake telemetry. */
export function syncCockpitMesh(group, spec, state) {
  if (!group?.userData) return;
  const instruments = mapCockpitInstruments({
    speedMps: state.speed,
    rpm: state.rpm,
    gear: state.gear,
    redlineRpm: spec.redlineRpm,
    maxRpm: spec.redlineRpm * 1.15,
    brake: state.brake,
  });
  const data = group.userData;
  data.speedNeedle.rotation.z = instruments.speedNeedleRad;
  data.rpmNeedle.rotation.z = instruments.rpmNeedleRad;
  data.steeringWheel.rotation.z = -(Number.isFinite(state.steering) ? state.steering : 0) * 0.65;
  data.brakeLight.material.emissiveIntensity = instruments.brakeOn ? 2.4 : 0.1;
  if (data.gearLabel !== instruments.gear) {
    data.gearLabel = instruments.gear;
    const ctx = data.gearCanvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 64);
    ctx.fillStyle = '#11151b'; ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#77818c'; ctx.strokeRect(2, 2, 124, 60);
    ctx.fillStyle = instruments.redline ? '#ff6b6b' : '#ffb020';
    ctx.font = 'bold 42px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(instruments.gear, 64, 34);
    data.gearTexture.needsUpdate = true;
  }
}
