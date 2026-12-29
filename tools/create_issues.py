#!/usr/bin/env python3
"""Create first-wave GitHub Issues for Drive America tasks. Idempotent-ish: prints numbers.
Run: python3 tools/create_issues.py  (writes .tmp-issues/numbers.json)"""
import json, pathlib, subprocess, sys

ROOT = pathlib.Path('.')
OUT = ROOT / '.tmp-issues'
OUT.mkdir(exist_ok=True)

def body(task_id, title, req, objective, scope, non_goals, acceptance, validation, status, extra=''):
    return f"""## Task {task_id} — {title}

**Requirement IDs:** {req}
**Status:** {status} · **Branch:** session task branch `task/{task_id}-<slug>` · **PR:** linked when opened

**Objective:** {objective}

**Scope:**
{scope}

**Non-goals:**
{non_goals}

**Acceptance criteria:**
{acceptance}

**Validation:** {validation}

**Risk & rollback:** Single-task change; revert its commit/PR. Never force-push or rewrite shared history.
{extra}
Template: TASK_TEMPLATE.md · Backlog: TASKS.md
"""

ISSUES = [
 # ---- ready ----
 ("1.2.1.3","WebGPU capability probe prototype (go/no-go)","VIS, OPT, SYS-0007",
  "Detect WebGPU availability/limits in-browser and record a measured go/no-go for a future renderer prototype.",
  "- Feature-detect navigator.gpu, adapter/device limits, canvas format; render one triangle scene behind a flag.\n- Record findings + decision in DECISIONS.md (new ADR) with browser/device context.",
  "- No renderer migration.\n- No claiming WebGPU support from detection alone.",
  "- [ ] Probe page/code reports adapter + limits or cleanly reports unsupported.\n- [ ] ADR added with evidence and fallback statement (WebGL2 remains baseline).",
  "`node tools/check-standalone.mjs` still passes (probe is dev-only or clearly gated); ADR committed.",
  "ready", ["status:ready","type:research","priority:normal"]),
 ("1.2.1.4","Three.js inline-bundle feasibility note","SYS-0007",
  "Record evidence for/against bundling Three.js inline vs the custom WebGL2 renderer (ADR-002 revisit criteria).",
  "- Build a throwaway bundle measurement: size, load cost, feature fit for instancing/shadows/custom shaders.",
  "- No renderer replacement in this task.",
  "- [ ] Note committed (DECISIONS.md appendix or issue comment) with measured numbers and a keep/revisit recommendation.",
  "Manual: bundle size from `npm run build` experiment; numbers quoted in the note.",
  "ready", ["status:ready","type:research","priority:normal"]),
 ("2.3.1.2","Framerate-independence soak test","PHY",
  "Prove identical input scripts give identical physics outcomes regardless of frame chunking (fixed-step accumulator).",
  "- Node test: drive scripted inputs through stepVehicle at 120Hz with different accumulator chunk patterns; compare final states.",
  "- No physics model changes unless the test exposes a real defect (then split a fix task).",
  "- [ ] Test in tests/physics.test.mjs (or new suite) passes: final x/z/u/v/heading equal within float tolerance.",
  "`npm test` green.",
  "ready", ["status:ready","type:test","priority:high"]),
 ("3.6.1.1","Chunk-streaming seam behind sampler API","WRL, OPT",
  "Generate/dispose world chunks (3x3 active area) behind heightAt/surfaceAt so the finite whole-world gen can be replaced by streaming.",
  "- Chunk generators for terrain/roads/props keyed by cell coords; deterministic regeneration per chunk seed.\n- Keep public sampler API unchanged for physics/traffic/renderer consumers.",
  "- No infinite world in this task (finite map supported as one configured extent).\n- No predictive loading (3.6.1.2).",
  "- [ ] surfaceAt/heightAt results identical to whole-world generation inside active chunks (test).\n- [ ] Chunk load/unload is deterministic for same seed+path (test or recorded scenario).",
  "`npm test` green incl. new determinism/parity tests; manual drive across a chunk border without pop-in errors in console.",
  "ready", ["status:ready","type:implementation","priority:critical"]),
 ("3.2.1.6","Interchange-grade highway connectors","WRL",
  "Replace nearest-node highway connectors with ramp-like curved connectors between ring and arterials.",
  "- Curved connector polylines (seeded) + graph edges + road ribbons; keep BFS connectivity test green.",
  "- No grade-separated junction physics beyond surface/contour conformance.",
  "- [ ] Connectors render/drivable (surfaceAt = road along centerlines).\n- [ ] Graph still fully connected (existing test).",
  "`npm test` green; manual drive ring↔arterial transitions.",
  "ready", ["status:ready","type:implementation","priority:normal"]),
 ("6.1.2.1","Graph routing for traffic","WRL",
  "Replace route-loop following with edge-to-edge routing (Dijkstra/A*) over the validated road graph.",
  "- Route planning between graph nodes; agents follow edge polylines with lane offset; loop routes become special cases.",
  "- No intersection right-of-way rules (6.1.2.2).\n- No lane-change AI beyond gap keeping.",
  "- [ ] Agents travel between districts (not only loops) without leaving roads (surfaceAt onRoad along paths in test).\n- [ ] Deterministic given seed (spawn/routing choices seeded).",
  "`npm test` + manual spawn/drive observation; report agent count and any off-road excursions.",
  "ready", ["status:ready","type:implementation","priority:high"]),
 ("6.1.2.2","Intersection right-of-way + traffic lights","WRL",
  "Agents (and guidance for player) respect simple intersection priority and signal phases at town/arterial junctions.",
  "- Signal state machine at selected junctions; stop-line behaviour for traffic; player-facing indication in Casual+ HUDs.",
  "- No pedestrians/crossing traffic simulation beyond vehicles.",
  "- [ ] No two conflicting agents enter the same junction box simultaneously (scenario test or recorded run).",
  "`npm test` + manual observation in town grid.",
  "ready", ["status:ready","type:implementation","priority:normal"]),
 ("6.3.1.2","Police interaction outcomes","WRL, UX",
  "Complete the stop interaction: warning/ticket states, cooldowns, and HUD messaging when pulled over.",
  "- State machine: pursue -> stopped -> outcome -> cooldown; progress/counter persisted in save.",
  "- No on-foot or vehicle seizure.",
  "- [ ] Speeding triggers pursuit; stopping completes an outcome once; driving off re-triggers correctly.",
  "Manual scenario + any unit-testable state transitions under `npm test`.",
  "ready", ["status:ready","type:implementation","priority:normal"]),
 ("7.1.2.1","Manufacturer-source validation for one vehicle","VEH",
  "Raise ONE roster vehicle from confidence=estimated to manufacturer with cited sources.",
  "- Find manufacturer-published spec (mass, dimensions, power/torque, gearing) for one car; update record + ASSET_MANIFEST row + garage display.",
  "- No other vehicles in this task.\n- No copying of manufacturer media/trademarks.",
  "- [ ] Cited source recorded; fields changed only where source supports them; confidence raised only for sourced fields/entry as documented.",
  "`npm test` (vehicles schema) green; source URL in vehicle record.",
  "ready", ["status:ready","type:research","priority:high"]),
 ("7.2.1.2","Roster expansion (trucks, classics, more classes)","VEH",
  "Add vehicles across missing classes using the 7.1 schema with estimated-confidence labeling.",
  "- New entries (e.g. full-size pickup, classic muscle, wagon/SUV) + procedural body variants.",
  "- No spec-confidence upgrades (7.1.2.1 owns that).",
  "- [ ] Each new entry passes schema tests and drives (physics smoke in tests).",
  "`npm test` green.",
  "ready", ["status:ready","type:implementation","priority:normal"]),
 ("5.11.1.1","FXAA/TAA evaluation spike","VIS, OPT",
  "Measure aliasing vs cost for FXAA (and TAA feasibility) at current render scales; record a decision.",
  "- Prototype FXAA pass behind a setting on a branch; measure frame-time delta + screenshot pair.",
  "- No shipping default change without benchmark evidence in DECISIONS.md.",
  "- [ ] Decision recorded with measured ms impact and visual notes; chosen path implemented or deferred with rationale.",
  "`npm run build` + benchmark numbers from Performance Setup quoted in ADR.",
  "ready", ["status:ready","type:research","priority:normal"]),
 ("10.1.1.3","Interior/exterior acoustic switch","AUD",
  "Switch engine/wind mixing+filtering between cockpit/hood and chase cameras.",
  "- audio.js update path considers camera mode (main already passes interior flag for cockpit/hood — extend to smooth transitions).",
  "- No spatialization (10.1.1.4).",
  "- [ ] Audible difference between cockpit and chase; no clicks/pops on switch (manual listen + no console errors).",
  "Manual in-browser check recorded on the PR.",
  "ready", ["status:ready","type:implementation","priority:normal"]),
 ("12.1.1.1","WebHID torque force-feedback research","INP, PHY",
  "Survey browser WebHID torque-FFB feasibility honestly (permissions, device class, safety) before any implementation claim.",
  "- Research note: which devices/browsers, permission model, failure modes; prototype only if a safe path exists.",
  "- No shipping FFB claim from rumble. Standard Gamepad vibration stays labeled rumble.",
  "- [ ] Note in DECISIONS.md/COMPATIBILITY_MATRIX with go/no-go and required hardware evidence.",
  "Research deliverable reviewed in PR; no code claim without device evidence.",
  "ready", ["status:ready","type:research","priority:normal"]),
 ("11.1.1.2","Verify build reproducibility locally (npm run verify)","SYS",
  "One-command local verification mirroring CI: test + build + standalone + artifact-match.",
  "- Add tools/verify.mjs + `npm run verify`; document in README/TEST_PLAN.",
  "- No CI changes beyond calling the same script if trivial.",
  "- [ ] `npm run verify` passes on a clean tree and fails loudly when artifact is stale.",
  "`npm run verify` exit 0 on main after merge.",
  "ready", ["status:ready","type:test","priority:normal"]),
 # ---- done (v0.1.0) ----
 ("1.1.1.1","Bootstrap: docs, 1,669 requirement IDs, backlog, ADR-001/002","SYS",
  "Establish the full documentation set and traceability from SPEC.md before gameplay work.",
  "- REQUIREMENT_TRACEABILITY.md (1,669 rows via tools/gen_traceability.py), TASKS.md hierarchy, ARCHITECTURE/DECISIONS/ROADMAP/COMPATIBILITY/ASSET/TEST/QUALITY docs, protocol labels verified.",
  "- No gameplay code (later tasks).",
  "- [x] Docs committed; generator reproduces the matrix.\n- [x] Godot disqualified for browser runtime on WASM grounds (ADR-001); custom WebGL2 chosen (ADR-002).",
  "Delivered in v0.1.0 (see release PR). Generator rerun produces identical IDs.",
  "done", ["status:done","type:documentation","priority:critical"]),
 ("2.1.1.1","Core foundation: RNG/noise, math, saves, input, audio, packaging, CI","SYS, INP, AUD, SAV",
  "Deterministic core services every later system depends on.",
  "- Seeded RNG+noise, Vec3/Mat4, versioned localStorage saves with migration, keyboard/gamepad/touch input (rumble labeled honestly), procedural WebAudio, esbuild single-file build + standalone checker + CI.",
  "- No world/physics/gameplay (Phase 3/4 tasks).",
  "- [x] npm test covers RNG determinism + save migration/corruption fallback.\n- [x] Built artifact passes standalone gate.",
  "Delivered in v0.1.0. `npm test` 31/31 at release.",
  "done", ["status:done","type:implementation","priority:critical"]),
 ("3.1.1.1","Procedural world v1: terrain, road graph, surfaces, props","WRL, VIS",
  "Seeded 2.6km world: highway ring, arterial/town grids, rural curves, shared surface lookup, instanced props.",
  "- Terrain heightfield, ribbon roads + intersection discs, BFS-validated graph, surfaceAt single source of truth, trees/buildings/lights/barriers/signs.",
  "- Chunk streaming (3.6.1.1) and full graph routing (6.1.2.1) explicitly deferred.",
  "- [x] Graph fully connected (BFS test).\n- [x] Deterministic regeneration + surface-consistency tests.",
  "Delivered in v0.1.0. `npm test` green.",
  "done", ["status:done","type:implementation","priority:critical"]),
 ("4.1.1.1","Vehicle physics v1: loads, powertrain, tires, suspension, assists","PHY, SIM",
  "Fixed-step 120Hz bicycle-model simulation with per-wheel loads and coherent assists.",
  "- Mass/CoG/inertia init, static+dynamic load transfer, torque curves/gears (AT+MT hooks, EV single-speed), Pacejka-inspired combined-slip tires, suspension deflection, aero, ABS/TC/ESC, thermal/wear state vars, Arcade/Assisted/Simulation/Hardcore profiles.",
  "- No multi-body chassis flex; thermal model simplified (tracked).",
  "- [x] Invariant tests: axle loads, parked stability, acceleration, braking, yaw, double-run determinism, wet<dry grip.",
  "Delivered in v0.1.0. tests/physics.test.mjs green.",
  "done", ["status:done","type:implementation","priority:critical"]),
 ("5.1.1.1","Renderer v1, game flow/HUD presets, benchmark + quality system","VIS, UX, PERF",
  "Custom WebGL2 renderer and the full game shell for the first playable increment.",
  "- Terrain/road materials, sky/sun/fog/time-of-day, instanced props, vehicle meshes+lights, shadow map, rain/wetness, headlight spotlights, cameras; boot/menu/garage/world/pause/settings; 6 HUD presets; measured benchmark + quality presets + adaptive resolution.",
  "- No WebGPU/HDR pipeline/TAA (research tasks own those decisions).",
  "- [x] Single-file build + standalone PASS.\n- [x] Benchmark reports measured frame times only (GPU time disclosed as not exposed).",
  "Delivered in v0.1.0. Browser-run evidence pending first human run (recorded honestly in RELEASE_NOTES).",
  "done", ["status:done","type:implementation","priority:high"]),
]

results = {}
for task_id, title, req, objective, scope, non_goals, acceptance, validation, status, labels in ISSUES:
    full_title = f"[{task_id}] {title}"
    b = body(task_id, title, req, objective, scope, non_goals, acceptance, validation, status)
    slug = task_id.replace('.', '-') + '-' + ''.join(c if c.isalnum() else '-' for c in title.lower()).strip('-')[:40]
    body_file = OUT / f"{slug}.md"
    body_file.write_text(b, encoding='utf-8')
    cmd = ['gh', 'issue', 'create', '--title', full_title, '--body-file', str(body_file)]
    for lab in labels:
        cmd += ['--label', lab]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        print(f"FAIL {task_id}: {proc.stderr.strip()}", file=sys.stderr)
        continue
    url = proc.stdout.strip()
    num = url.rstrip('/').split('/')[-1]
    results[task_id] = int(num)
    print(f"{task_id} -> #{num} {url}")

(OUT / 'numbers.json').write_text(json.dumps(results, indent=2), encoding='utf-8')
print(f"created {len(results)}/{len(ISSUES)} issues")
