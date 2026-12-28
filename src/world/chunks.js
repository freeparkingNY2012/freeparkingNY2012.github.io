/**
 * Deterministic chunk streaming manager with predictive lookahead and explicit
 * cache regeneration. The optional onLoad context contains the seed and chunk
 * bounds so a pure factory can reproduce the same data after a cache clear.
 */

export const CHUNK_LENGTH = 120; // meters along Z

export function createChunkManager({ ahead = 4, behind = 2, onLoad, onUnload, seed = 'drive-america' } = {}) {
  const active = new Map();

  function chunkIndexForZ(z) {
    return Math.floor(z / CHUNK_LENGTH);
  }

  function contextFor(index) {
    return {
      seed,
      chunkIndex: index,
      start: index * CHUNK_LENGTH,
      end: (index + 1) * CHUNK_LENGTH,
    };
  }

  function load(index) {
    const context = contextFor(index);
    const handle = onLoad ? onLoad(index, context.start, context.end, context) : index;
    active.set(index, handle);
    return handle;
  }

  function update(playerZ, headingForward = -1) {
    const current = chunkIndexForZ(playerZ);
    const minIdx = headingForward < 0 ? current - ahead : current - behind;
    const maxIdx = headingForward < 0 ? current + behind : current + ahead;

    for (let i = minIdx; i <= maxIdx; i++) {
      if (!active.has(i)) load(i);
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

  /** Drop one cached handle and rebuild it from the same seed/bounds context. */
  function regenerate(index) {
    if (!Number.isInteger(index)) throw new Error('chunk index must be an integer');
    if (active.has(index)) {
      const previous = active.get(index);
      active.delete(index);
      if (onUnload) onUnload(index, previous);
    }
    // Loading a missing index is intentional: it makes regeneration useful
    // after clearCache() as well as for an actively streamed chunk.
    return load(index);
  }

  /** Regenerate a snapshot of the currently active chunk set. */
  function regenerateAll() {
    return [...active.keys()].map((index) => regenerate(index));
  }

  function clearCache() {
    clear();
  }

  return {
    update, clear, clearCache, regenerate, regenerateAll,
    active, chunkIndexForZ,
  };
}
