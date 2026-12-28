/**
 * Deterministic chunk streaming manager with predictive load/unload around player.
 * Requirements: SPEC §3.2 (Chunk generation & streaming), §7.13 (World optimization)
 * Pure DOM-free module.
 */

export class ChunkManager {
  constructor({ chunkSizeM = 80, loadRadiusChunks = 3, unloadRadiusChunks = 5, generator = null } = {}) {
    this.chunkSizeM = Math.max(10, chunkSizeM);
    this.loadRadiusChunks = Math.max(1, loadRadiusChunks);
    this.unloadRadiusChunks = Math.max(this.loadRadiusChunks + 1, unloadRadiusChunks);
    this.generator = generator || ((cx, cz) => ({ cx, cz, key: `${cx},${cz}` }));
    this.loaded = new Map();
    this.loads = 0;
    this.unloads = 0;
  }

  worldToChunk(x, z) {
    return {
      cx: Math.floor(x / this.chunkSizeM),
      cz: Math.floor(z / this.chunkSizeM),
    };
  }

  update(playerX, playerZ, velX = 0, velZ = 0) {
    // Predict position slightly ahead so chunks load before player arrives.
    const predX = playerX + velX * 1.5;
    const predZ = playerZ + velZ * 1.5;
    const { cx: centerX, cz: centerZ } = this.worldToChunk(predX, predZ);

    for (let dz = -this.loadRadiusChunks; dz <= this.loadRadiusChunks; dz++) {
      for (let dx = -this.loadRadiusChunks; dx <= this.loadRadiusChunks; dx++) {
        const cx = centerX + dx;
        const cz = centerZ + dz;
        const key = `${cx},${cz}`;
        if (!this.loaded.has(key)) {
          this.loaded.set(key, this.generator(cx, cz));
          this.loads++;
        }
      }
    }

    for (const [key, chunk] of this.loaded.entries()) {
      const dist = Math.max(Math.abs(chunk.cx - centerX), Math.abs(chunk.cz - centerZ));
      if (dist > this.unloadRadiusChunks) {
        this.loaded.delete(key);
        this.unloads++;
      }
    }

    return this.getStats();
  }

  getStats() {
    return {
      loadedCount: this.loaded.size,
      loads: this.loads,
      unloads: this.unloads,
    };
  }
}
