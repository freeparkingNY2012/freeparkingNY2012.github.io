// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * GPS / Minimap canvas widget drawn directly from roadGraph (single source of truth).
 */

export function drawMinimap(canvas, roadGraph, playerState, trafficCars = []) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.72;
  const scale = 0.55; // pixels per meter

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(0, 0, w, h);

  // Road centerline from single source of truth
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let first = true;
  for (let dz = -220; dz <= 80; dz += 10) {
    const z = playerState.z + dz;
    const r = roadGraph.sample(z);
    const sx = cx + (r.x - playerState.x) * scale;
    const sy = cy + dz * scale;
    if (first) {
      ctx.moveTo(sx, sy);
      first = false;
    } else {
      ctx.lineTo(sx, sy);
    }
  }
  ctx.stroke();

  // Yellow center stripe
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Traffic vehicles
  ctx.fillStyle = '#38bdf8';
  for (const c of trafficCars) {
    const dx = c.x - playerState.x;
    const dz = c.z - playerState.z;
    if (dz < -220 || dz > 80) continue;
    const sx = cx + dx * scale;
    const sy = cy + dz * scale;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player arrow
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-playerState.yaw);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 5);
  ctx.lineTo(-5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
