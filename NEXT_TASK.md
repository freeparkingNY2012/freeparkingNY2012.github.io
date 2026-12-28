# DRIVE AMERICA — NEXT TASK

**Immediate next atomic task:** `12.1.1` — Real-browser verification pass of
v0.1.0 (shader compile, FPS on integrated GPU, menu→drive flow, camera modes,
night + rain spot-checks). Record results in `COMPATIBILITY_MATRIX.md`; fix
any defects found before starting new features.

**Why this first:** the build sandbox has no browser/GPU, so WebGL runtime
correctness (shader compilation on real drivers, ANGLE/D3D quirks, actual
frame rates) is the one unverified layer. Everything downstream assumes it.

**Then (dependency order):**
1. `7.2.1` Gamepad input (INP-*) — axes/buttons via Gamepad API, deadzones.
2. `6.2.1` Intersection traffic behavior — turning cars at cross streets.
3. `4.2.6.1` Wet-grip tire tuning — fix rain over-rotation observed in tests.
4. `5.6.2` Shadow-map prototype + measurement vs blob shadows (OPT).
5. `11.4.1` Browser matrix sweep (Chrome/Edge/Firefox/Safari × tiers).

**Claim protocol:** comment on the GitHub Issue to claim (advisory), use
branch `task/<id>-<slug>`, open a PR referencing requirement IDs, update
`REQUIREMENT_TRACEABILITY.md` + this file on completion. See
`AGENT_PROTOCOL.md` and `TASKS.md`.
