// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Deterministic chunk streaming manager with predictive lookahead.
 */

export const CHUNK_LENGTH = 120; // meters along Z

export function createChunkManager({ ahead = 4, behind = 2, onLoad, onUnload }) {
  const active = new Map();

  function chunkIndexForZ(z) {
    return Math.floor(z / CHUNK_LENGTH);
  }

  function update(playerZ, headingForward = -1) {
    const current = chunkIndexForZ(playerZ);
    const minIdx = headingForward < 0 ? current - ahead : current - behind;
    const maxIdx = headingForward < 0 ? current + behind : current + ahead;

    for (let i = minIdx; i <= maxIdx; i++) {
      if (!active.has(i)) {
        const handle = onLoad ? onLoad(i, i * CHUNK_LENGTH, (i + 1) * CHUNK_LENGTH) : i;
        active.set(i, handle);
      }
    }

    for (const [idx, handle] of active.entries()) {
      if (idx < minIdx || idx > maxIdx) {
        if (onUnload) onUnload(idx, handle);
        active.delete(idx);
      }
    }
  }

  function clear() {
    for (const [idx, handle] of active.entries()) {
      if (onUnload) onUnload(idx, handle);
    }
    active.clear();
  }

  return { update, clear, active, chunkIndexForZ };
}
