# DRIVE AMERICA — NEXT TASK

- **Task ID:** `7.2.1.1`
- **Title:** Add dynamic weather system (rain streaks, wetness grip multiplier, puddles)
- **Requirement IDs:** `VIS-050`, `PHY-050`
- **Status:** `status:ready`
- **Objective:** Introduce deterministic weather state (`clear`, `overcast`, `rain`) that modulates road surface friction in `src/world/road-network.js` / `src/sim/vehicle.js` and renders rain/fog adjustments in `src/render/renderer.js`.
- **Expected Files:**
  - `src/world/weather.js`
  - `src/sim/vehicle.js`
  - `src/render/renderer.js`
  - `tests/run-tests.mjs`
- **Acceptance Criteria:**
  - Rain lowers asphalt friction measurably compared to dry conditions.
  - Weather state is selectable in Settings/Paused menu and persisted via `src/core/storage.js`.
  - All unit tests, standalone build, and zero-WASM verification pass.
- **Validation Command:** `npm run check`
