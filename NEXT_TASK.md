# Drive America — Next Task (exact, claimable cold)

## 9.1.1.1 — Real-browser smoke pass (boot → 2 min drive, zero console errors)
- **Requirements:** UX-001, SYS-004, SYS-009 · **Phase:** 9 validation
- **Objective:** Prove the shipped single HTML actually plays in a real
  browser (the sandbox has none — this was honestly deferred, not faked).
- **Scope:** Serve `index.html` (preview server or GitHub Pages after merge).
  Boot → Enter → Free Drive. Drive ≥2 min with WASD. Open devtools console.
- **Non-goals:** fixing gameplay balance; device tests (9.1.1.5 separate).
- **Dependencies:** v0.1.0 build merged; any browser with WebGL2.
- **Expected files:** evidence notes → CURRENT_STATE.md + RELEASE_NOTES.md;
  fixes only via new atomic tasks if defects found.
- **Acceptance:** (1) game reaches driving HUD; (2) car accelerates/steers/
  brakes; (3) console free of errors (warnings listed honestly);
  (4) results recorded verbatim (browser + version + renderer string from
  boot screen) in CURRENT_STATE.md; quality-gate checkbox updated.
- **Validation:** this procedure itself; record `renderer.info` FPS from the
  perf overlay (Settings → Show performance overlay) for 30 s highway driving.
- **Risk/rollback:** none (read-only pass); defects become child tasks, never
  silently patched inside this task.
- **Claim:** write agent id + date-free claim line here and on the GitHub
  issue before starting (AGENT_PROTOCOL §3).

### Follow-on queue (in order)
9.1.1.2 chunk-crossing districts → 9.1.1.3 feature sweep → 9.1.1.4 police loop
→ 9.1.1.6 save/pause → 9.1.1.7 perf correlation → 9.1.1.8 low-tier sanity →
9.2.1.1 Pages live check → 9.2.1.2 record + gate update → then Phase 6 routing
(6.1.2.1) as the next feature leaf.

## Still-valid items carried over from the parallel branch (PR #66)
- #28 framerate-independence soak test (add to combined suite)
- #25 WebGPU probe · #45 WebHID FFB research · #38 manufacturer-spec validation
- #33 graph routing (same as #8 above) · browser pass #1 remains first priority
