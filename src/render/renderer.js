// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Three.js WebGL2 renderer wrapper (ADR-002).
 * Handles scene, lighting, fog, quality tiers, and chase/hood/cockpit cameras.
 */

import * as THREE from 'three';

const QUALITY_TIERS = {
  low: { pixelRatio: 0.85, shadows: false, fogFar: 260 },
  medium: { pixelRatio: 1.0, shadows: true, fogFar: 380 },
  high: { pixelRatio: Math.min(window?.devicePixelRatio || 1, 2), shadows: true, fogFar: 500 },
};

export function createRenderer(container, initialQuality = 'medium') {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8bb8e8);
  const fog = new THREE.Fog(0x9ec4ea, 60, 380);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.2, 650);

  // Lighting: bright American afternoon sun + hemisphere fill
  const hemi = new THREE.HemisphereLight(0xdceeff, 0x5c6e46, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4dc, 1.85);
  sun.position.set(80, 120, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  const s = 70;
  sun.shadow.camera.left = -s;
  sun.shadow.camera.right = s;
  sun.shadow.camera.top = s;
  sun.shadow.camera.bottom = -s;
  scene.add(sun);
  scene.add(sun.target);

  const TIME_PRESETS = {
    day: { sky: 0x8bb8e8, fog: 0x9ec4ea, fogNear: 60, fogFarScale: 1.0, hemiSky: 0xdceeff, hemiGround: 0x5c6e46, hemiInt: 0.9, sunColor: 0xfff4dc, sunInt: 1.85, exposure: 1.08 },
    sunset: { sky: 0xf08c5b, fog: 0xd9825b, fogNear: 45, fogFarScale: 0.85, hemiSky: 0xffc799, hemiGround: 0x45352d, hemiInt: 0.72, sunColor: 0xffae66, sunInt: 1.55, exposure: 1.02 },
    night: { sky: 0x0b132b, fog: 0x111a33, fogNear: 20, fogFarScale: 0.45, hemiSky: 0x3b4e7a, hemiGround: 0x111827, hemiInt: 0.35, sunColor: 0x9bb8ff, sunInt: 0.42, exposure: 0.88 },
    fog: { sky: 0xb8c4cf, fog: 0xb8c4cf, fogNear: 18, fogFarScale: 0.32, hemiSky: 0xd1d5db, hemiGround: 0x6b7280, hemiInt: 0.85, sunColor: 0xe5e7eb, sunInt: 0.9, exposure: 0.95 },
  };
  let currentQuality = initialQuality;
  let currentTime = 'day';

  function applyAtmosphere() {
    const t = QUALITY_TIERS[currentQuality] || QUALITY_TIERS.medium;
    const p = TIME_PRESETS[currentTime] || TIME_PRESETS.day;
    scene.background.setHex(p.sky);
    fog.color.setHex(p.fog);
    fog.near = p.fogNear;
    fog.far = Math.round(t.fogFar * p.fogFarScale);
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemiInt;
    sun.color.setHex(p.sunColor);
    sun.intensity = p.sunInt;
    renderer.toneMappingExposure = p.exposure;
  }

  function setTimeOfDay(name) {
    currentTime = name in TIME_PRESETS ? name : 'day';
    applyAtmosphere();
  }

  function setQuality(tierName) {
    currentQuality = tierName in QUALITY_TIERS ? tierName : 'medium';
    const t = QUALITY_TIERS[currentQuality];
    renderer.setPixelRatio(t.pixelRatio);
    renderer.shadowMap.enabled = t.shadows;
    sun.castShadow = t.shadows;
    applyAtmosphere();
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  setQuality(initialQuality);
  resize();

  const camTarget = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();

  function updateCamera(vehicleState, mode = 'chase', dt = 0.016) {
    const sinY = Math.sin(vehicleState.yaw);
    const cosY = Math.cos(vehicleState.yaw);

    if (mode === 'hood') {
      camera.position.set(
        vehicleState.x - sinY * 1.15,
        vehicleState.y + 1.18,
        vehicleState.z - cosY * 1.15
      );
      camTarget.set(
        vehicleState.x - sinY * 25,
        vehicleState.y + 1.0,
        vehicleState.z - cosY * 25
      );
      camera.lookAt(camTarget);
    } else if (mode === 'cockpit') {
      camera.position.set(
        vehicleState.x - sinY * 0.15,
        vehicleState.y + 1.28,
        vehicleState.z - cosY * 0.15
      );
      camTarget.set(
        vehicleState.x - sinY * 30,
        vehicleState.y + 1.15,
        vehicleState.z - cosY * 30
      );
      camera.lookAt(camTarget);
    } else {
      // Smooth chase camera
      const dist = 7.4 + Math.min(2.2, Math.abs(vehicleState.speed) * 0.04);
      desiredPos.set(
        vehicleState.x + sinY * dist,
        vehicleState.y + 3.05,
        vehicleState.z + cosY * dist
      );
      camera.position.lerp(desiredPos, Math.min(1, dt * 8));
      camTarget.set(
        vehicleState.x - sinY * 9,
        vehicleState.y + 1.15,
        vehicleState.z - cosY * 9
      );
      camera.lookAt(camTarget);
    }

    // Keep shadow frustum centered near vehicle
    sun.position.set(vehicleState.x + 55, vehicleState.y + 85, vehicleState.z + 40);
    sun.target.position.set(vehicleState.x, vehicleState.y, vehicleState.z - 15);
    sun.target.updateMatrixWorld();
  }

  function render() {
    renderer.render(scene, camera);
  }

  function destroy() {
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return { renderer, scene, camera, setQuality, setTimeOfDay, resize, updateCamera, render, destroy };
}
