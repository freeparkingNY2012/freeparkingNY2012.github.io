# Drive America — Next Task (exact, claimable cold)

Base: v0.1.10 (condition systems + clouds + spatial audio + wheel adapters).

## 8.3.2.1 — Saved benchmark profiles (PERF-002)
- **Requirements:** PERF-002 · **Phase:** 8 UX, saves, performance
- **Objective:** real-render benchmark results persist per quality tier in
  the versioned save, so the settings screen can show measured history
  and the recommendation logic is unit-tested pure code.
- **Exact scope:**
  1. Pure helpers in a new `src/perf.js`: `sanitizeBenchmarkProfiles(raw)`
     (bounded ms/fps/calls, valid tier keys only, null-safe),
     `recordBenchmarkProfile(profiles, entry)` (immutable update, last
     result per tier), `recommendQuality(entry, targetFps)` (extracted
     from the current inline benchmark recommendation rule).
  2. `src/save.js`: `benchmarkProfiles` setting sanitised through
     migration (defaults = no profiles recorded).
  3. `src/main.js`: `runBenchmark` records its real measurement into
     settings + `save()`, and the benchmark output line appends the
     saved per-tier history (tier: ms/fps) when present. No fabricated
     numbers: profiles only ever contain measured entries.
- **Non-goals:** cross-device sync, cloud leaderboards, auto-applying
  profiles on other machines, changing quality tiers or the auto-FPS
  stepper behaviour.
- **Dependencies:** live-render benchmark (8.3.1.1, shipped), versioned
  save migration (shipped).
- **Expected files:** `src/perf.js`, `src/save.js`, `src/main.js`,
  `tests/perf.test.mjs`, docs.
- **Acceptance:** helper tests pass (sanitise bounds/nulls, immutable
  recording per tier, recommendation thresholds incl. boundary fps);
  combined `npm test` passes; build + standalone gate pass. On-device
  FPS correlation remains owed under #6/#8 (9.1.1.7/9.1.1.8).
- **Claim:** comment on the GitHub issue for this leaf with this session
  branch before starting (AGENT_PROTOCOL §3); swap `status:ready` ->
  `status:claimed`. Do not duplicate the cockpit mesh work in flight
  under #9 (VEH-003/3.2.2.1).

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 8.3.2.1
#10 suspension travel remainder (4.2.2.1, claimed) · #11/#32 interchanges
(claimed) · #12 post-processing probe · #25 WebGPU probe · #38
manufacturer-spec validation · key remapping + per-device profiles
(7.3 backlog) · 8.1.2.1 UI presets. Reconcile duplicates (#19-#95, #243+).
