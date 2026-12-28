# Drive America — Next Task (exact, claimable cold)

Base: v0.1.12 (condition + clouds + spatial audio + wheel adapters +
saved benchmark profiles + remappable driving keys).

## 8.1.2.1 — UI presets (sim/visual quick presets in settings)
- **Requirements:** UX-001/UX-002 · **Phase:** 8 UX, saves, performance
- **Objective:** offer one-click presets in settings (e.g. Cruise,
  Simulation, Low-spec) that apply coherent bundles of existing
  settings without introducing new modes or unshipped features.
- **Exact scope:**
  1. Pure helper in `src/save.js`: `SETTING_PRESETS` and
     `applyPreset(settings, presetId)` returning a sanitised settings
     copy (assists, simProfile, quality, trafficDensity, weather).
  2. Settings UI buttons in `index.template.html` wired in `src/main.js`
     to `applyPreset` → `syncSettingsUI()` → `save()`.
  3. Unit tests covering every preset and unknown-preset safety.
- **Non-goals:** cloud sync, custom user-saved presets, new render tiers.
- **Expected files:** `src/save.js`, `src/main.js`,
  `index.template.html`, `tests/save.test.mjs`, docs.
- **Acceptance:** helper tests pass; combined `npm test` passes;
  build + standalone gate pass. Visual check owed under #1/#5.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 8.1.2.1
#10 suspension travel remainder (4.2.2.1, claimed) · #11/#32 interchanges
(claimed) · #12 post-processing probe · #25 WebGPU probe · #38
manufacturer-spec validation · per-device profiles (7.3 backlog).
Reconcile duplicates (#19-#95, #243+ generated).
