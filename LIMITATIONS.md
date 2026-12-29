## Project status: DISCONTINUED (2026-12-29)
Owner decision (DECISIONS.md ADR-010). Everything below is permanently
verification-owed: no browser/device pass ever completed for either build.
The DA engine render fix (PR #377) is unconfirmed. All open issues were
closed as not planned. Nothing in this repository claims end-to-end
playability.

# LIMITATIONS.md — honest registry of deferred, platform-limited, and rejected items

Task 8.2.3.1 · Requirements SYS-0008, TST-0001 · maintained per task.
This registry aggregates the deferred/limited/rejected rows of
REQUIREMENT_TRACEABILITY.md and REQUIREMENT_TRACEABILITY_FULL.md plus
current platform constraints. Nothing here is a silent drop: every item
links to its issue or traceability row. Cross-check rule: the two
traceability files must not mark a requirement Implemented while it
appears here as open without the gap being stated in the Implemented
note.

Statuses: **DEFERRED** (scheduled later, issue exists) ·
**PLATFORM** (blocked by platform/host, not by us) ·
**REJECTED** (considered, not adopted — rationale given) ·
**DEBT** (shipped but known-shallow; honest label) ·
**VERIFICATION-OWED** (code exists; browser/device pass never done).

## Verification owed (nothing below has a completed browser/device pass)

- **VERIFICATION-OWED #1/#7** — Full real-browser boot + drive pass of the
  shipped game (visuals, console errors, HUD, menus, chunk crossing, frame
  rate, five quality tiers). The live Pages URL (DEPLOYMENT.md) has only a
  markup fetch recorded, never a driven session. Nothing claims it works.
- **VERIFICATION-OWED #4** — Gamepad hardware pass (stick calibration
  persistence, deadzone/expo feel, A-button handbrake, RB/LB shifting) and
  the new Rebind capture flow end-to-end; touch-pedal pass on a real mobile
  browser.
- **VERIFICATION-OWED #8** — Measured frame-time/FPS per quality tier and
  the auto-quality controller's adaptation in a real browser (the
  benchmark renders the live scene; no numbers exist for "typical" hardware).
- **VERIFICATION-OWED #14** — Mobile-layout HUD/gauge sanity check.
- **VERIFICATION-OWED #1/#14** — In-browser traffic/signal/junction
  behaviour observation (yield, stop-line holds, lane changes).

## Deferred with issues/rows

- **DEFERRED 5.5.1.1 / 5.5.2.1 / 5.5.3.1 (#12 = #42)** — Post-processing
  chain (bloom/SMAA/TAA), environment reflections/probes, volumetrics.
  Policy: prototype-first, measured before adopting; ACES only today.
  (PIPELINE note: #345 contains a *probe* for post-fx tiers; no chain
  renders in shipped builds.)
- **DEFERRED 5.5.x / VIS-007** — SSAO/GI. Not started.
- **DEFERRED 7.2.1.2 (#40) — rest** — Procedural body variants for the new
  ADR-005 roster entries; shipped garage has the half-ton pickup only.
- **DEFERRED 7.3.1.x (#13, per-device profiles)** — Key remapping v1
  shipped for keyboard on the active device; per-device calibration
  profiles (keyboard vs gamepad snapshots) not implemented here. NOTE:
  open PR #345 contains a per-device profiles increment — if it lands,
  update this entry and its row.
- **DEFERRED 7.2.2.1 (#13, wheels/pedals/shifters)** — Beyond rumble +
  pad-button mapping: no WebHID racing-wheel adapter in this branch.
- **DEFERRED #12 (bloom)** — Highest-priority visual deferral.
- **DEFERRED 4.x (#36)** — Police outcome depth (PIT, roadblocks,
  pursuit tactics, bust variants). v1 is chase-and-restart.
- **DEFERRED 8.2.2.x** — Garage collection/unlocks; lifetime progress is
  banked but there is no meta-progression.
- **DEFERRED #38 remainder** — Only the 2020 C8 carries manufacturer-sourced
  data (conf 0.9). All other vehicles are labelled 0.35 archetypes;
  gearbox/brake/aero figures are not factory-verified anywhere.
- **DEFERRED OPT-007 / 10.1.x** — Shader/texture streaming budgets;
  profiling overlay exists (renderer.info) but budgets are unmeasured
  (see OPT-007 row; #8 owes the measurements).
- **DEFERRED #25** — WebGPU renderer: capability probe only (ADR-009).
  WebGL2 remains the baseline. No WebGPU game path exists.
- **DEFERRED bridges/tunnels** — Interchanges are at-grade v1
  (WRL-003, 2.2.3.1); bridge structures deferred.
- **DEFERRED signs** — Road signs are poles/lamps/markings only (WRL-007);
  no legible sign text assets.
- **DEFERRED per-axle grip model** — Load transfer is tracked per corner
  (#102) but grip remains axle-level by design; per-tyre grip circle model
  is a research item, not scheduled.
- **DEFERRED spec-confidence upgrades** — 7.1.2.1 owns manufacturer sourcing;
  roster expansion (#40) must not raise confidence without cited sources.
- **DEFERRED lane-change collisions** — Overtake v1 has no lateral
  collision arbitration with adjacent vehicles; suppressed at low speed/
  hard turn/route end; browser proof owed.

## Platform-limited (documented, not fixable in-repo)

- **PLATFORM #45 / ADR-008** — Force feedback: browser Gamepad API exposes
  vibration actuators only. No torque FFB in any browser today; we ship
  rumble and label it "not steering feel". WebHID FFB is Chrome/Edge-only
  and unreliable for belt-drive wheels.
- **PLATFORM (Pages)** — GitHub Pages serves the artifact; no server means
  no authoritative leaderboard, accounts, or cross-device save sync. Saves
  are local only (ADR-006).
- **DA ENGINE (2026-12-29, live at / side-by-side)** — A hand-authored
  single-file WebGL2 game ("DA engine") was deployed live to Pages on
  2026-12-29 via direct `deploy: publish …` commits with no in-repo sources,
  no tests, and no browser gameplay pass; CI was red throughout those windows
  (56551c8..dadfb04, 560c1ef, 26cb053). PR #368 (84d745a) briefly restored
  the built three.js artifact (verify + CI green; headless-Chromium gameplay
  reported, not repeated here), but the deploy loop re-published the DA
  engine each time. Side-by-side resolution: `/` = a static chooser menu,
  `/da-engine.html` = DA engine (hand-maintained, gated on self-containment
  + parse only), `/3d.html` = the built three.js artifact (`cmp`-enforced
  against a fresh build). The maintainer is playtesting both; the product
  decision is tracked in #369. Treat all DA
  engine builds as unverified; no release was ever cut from them.

## Rejected (considered and not adopted — with rationale)

- **REJECTED Godot/native shells (ADR-001)** — Godot Web export requires
  WASM; the project forbids WASM (SYS requirement). Native/Electron
  wrappers rejected: Pages is the distribution target.
- **REJECTED custom WebGL2 engine (ADR-002)** — three.js inline wins on
  maintenance/verification; a custom renderer already failed once in a
  parallel experiment.
- **REJECTED multiplayer/networked play** — No server exists on Pages;
  sync would violate SYS-0004/0003. Out of scope for the whole roadmap.
- **REJECTED real-spec car models with claimed manufacturer figures** —
  SPEC §4.1 / ADR-005: archetypes with confidence labels only; only the
  C8 carries sourced data, with sources cited in-source.
- **REJECTED torque FFB emulation** — Faking steering feel via latency-
  clamped actuator buzz was rejected; rumble is labelled for what it is.

## Debt acknowledged

- **DEBT** — Two vehicle/data cores exist (`src/*.js` shipped;
  `src/js/*.js` retained pure library for the future consolidation) —
  both tested in CI; migration is future work (ADR-005/DECISIONS.md).
  The ADR-005 roster is not wired into the shipped garage.
- **DEBT** — `REQUIREMENT_TRACEABILITY_FULL.md` is a generated legacy
  inventory (1,700+ rows); the curated `REQUIREMENT_TRACEABILITY.md`
  takes precedence on conflicts. Rows may lag features by one increment.
- **DEBT** — Build stamp shows `0.2.11-rc.1` while main carries post-rc.1
  content (deliberate pending PR #345's v0.2.24 version line; see
  DEPLOYMENT.md caveat).
- **DEBT (incident, 2026-12-28)** — `main` was force-pushed to commit
  `bd212d7` ("restore playable top-down driving build"), discarding the
  three.js line from the branch tip and publishing release `v0.1.4 —
  Playable release (artifact shipped)` marked **Latest** with no assets.
  Recovery in this PR: the three.js tree was restored from
  `arena/4c62d6b1-…` (== pre-incident main content) via a normal merge;
  the 2D build is preserved as `fallback-2d.html`. Tag `v0.1.4` points at
  `bd212d7` and the v0.1.4 release is marked Latest — left untouched
  pending maintainer call (retag / edit release / mark prerelease).
  History is not rewritten; the restore is a merge, not a reset.
- **DEBT** — PR #345 (v0.2.11–v0.2.23, another session's branch) duplicates
  the key-remap work merged in #344 and likely conflicts on merge; it is
  untracked here by design — flagged to the maintainer.

_Last updated 2026-12-28 (8.2.3.1)._
