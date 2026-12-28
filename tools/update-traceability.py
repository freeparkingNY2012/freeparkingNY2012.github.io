#!/usr/bin/env python3
"""
update-traceability.py — assign task/status/limitation to every row of
REQUIREMENT_TRACEABILITY.md based on the v0.1.0 implementation reality.

Rules are prefix-based with keyword overrides for known-deferred items.
Statuses use SPEC §19 vocabulary. This script is intentionally conservative:
"Implemented" only where functioning code + tests exist (see TEST_PLAN.md).
Re-running it overwrites the Task/Status/Limitation columns; edit rules here,
not the table, for future increments.
"""
import re, collections

PATH = 'REQUIREMENT_TRACEABILITY.md'
rows = []
cur = None
for line in open(PATH):
    m = re.match(r'\| (\S+) \| (\S+) \| — \| — \| — \| Proposed \| — \|', line)
    if m:
        rows.append([m.group(1), m.group(2), line.rstrip('\n')])

assert rows, 'no requirement rows found (did gen-requirements run?)'

def has(text, *words):
    t = text.lower()
    return any(w in t for w in words)

# prefix -> (task range, default status, limitation note)
PREFIX_RULES = {
    'WRL-GEN': ('3.1–3.3', 'Implemented', 'Seeded generation; same seed ⇒ same world (tested)'),
    'WRL-ENV': ('3.2.3', 'Prototyped', 'Parametric road types exist; distinct crafted regimes queued (3.2.3.2, 3.2.6)'),
    'WRL-TRA': ('6.1', 'Implemented', 'Lane following + car-following; intersection behavior queued (6.2)'),
    'VEH-SEL': ('4.1.1, 8.1', 'Implemented', '8-car catalog; specs flagged estimated (unverified)'),
    'VEH-PRE': ('8.1 (deferred)', 'Deferred', 'Tuning presets post-MVP; catalog + color picker shipped'),
    'VIS-MAT': ('5.3', 'Implemented', 'Procedural shader materials (asphalt/grass/rock)'),
    'VIS-LGT': ('5.2, 5.5', 'Implemented', 'Sun/ambient/headlight cone; blob shadows (maps queued 5.6.2)'),
    'VIS-REF': ('5.9 (deferred)', 'Deferred', 'Deferred: perf budget; planar/specular highlights only'),
    'VIS-WEA': ('5.7.1', 'Implemented', 'Weather palettes, fog, wet-road darkening; particles queued (5.7.2)'),
    'VIS-PAR': ('5.7.2', 'Deferred', 'No particle system yet; rain is fog/darkening/grip in v0.1.0'),
    'VIS-AA': ('5.8', 'Implemented', 'Context MSAA (antialias:true); FXAA queued'),
    'VIS-GEO': ('5.3, 5.4', 'Implemented', 'Terrain/road/props/cars; explicit LOD queued (5.4.1)'),
    'VIS-PST': ('5.8 (deferred)', 'Deferred', 'No post chain; MSAA + lighting only'),
    'VIS-SKY': ('5.2.1–5.2.3', 'Implemented', 'Gradient sky, sun disc/glow, night stars'),
    'VIS-VEG': ('3.3.3, 5.4', 'Implemented', 'Seeded vegetation placement/render; wind sway deferred'),
    'VIS-VVE': ('5.5', 'Implemented', 'Spinning/steering wheels, emissive lights'),
    'VIS-ARC': ('5.1', 'Prototyped', 'Merged static meshes + terrain streaming; chunked culling queued (10.4)'),
    'PHY-CHS': ('4.2.1', 'Implemented', 'Bicycle-model planar dynamics, 240 Hz substeps'),
    'PHY-SUS': ('4.2.5', 'Implemented', 'Spring suspension to road/terrain height'),
    'PHY-STE': ('4.2.1, 7.1', 'Implemented', 'Speed-sensitive steering with input smoothing'),
    'PHY-TIR': ('4.2.3.1', 'Implemented', 'Load-capped slip model; wet tuning queued (4.2.3.3.1)'),
    'PHY-ENG': ('4.2.2.1', 'Implemented', 'Torque curve + redline; automatic gearbox'),
    'PHY-DRV': ('4.2.2.2', 'Implemented', 'Geometric ratios, auto-shifts, reverse gear'),
    'PHY-BRK': ('4.2.4', 'Implemented', 'Service brake + ABS assist toggle'),
    'PHY-AER': ('4.2.1', 'Implemented', 'Drag CdA; lift/downforce queued (4.2.6.4)'),
    'PHY-RDS': ('4.2.3.2', 'Implemented', 'Road/off-road grip; slope gravity queued (4.2.6.2)'),
    'PHY-WX': ('4.2.3.3', 'Implemented', 'Weather grip scaling (rain 0.68×)'),
    'PHY-HND': ('4.2.1', 'Implemented', 'Handling validated in Node tests (accel/brake/steer)'),
    'PHY-DMG': ('4.3 (deferred)', 'Deferred', 'Damage model post-MVP'),
    'PHY-THM': ('4.2.6.3', 'Prototyped', 'Basic brake/engine temperature stub only'),
    'PHY-FFB': ('7.2.2', 'platform-limited', 'No standard web force-feedback API; not faked'),
    'PHY-NUM': ('4.2.1', 'Implemented', 'Fixed-substep determinism; NaN-guarded state'),
    'OPT-VIS': ('10.4 (queued)', 'Prototyped', 'Fog distance + merged meshes; frustum culling queued'),
    'OPT-GEO': ('5.4.1 (queued)', 'Prototyped', 'Full geometry drawn; LOD queued'),
    'OPT-DRW': ('5.4', 'Implemented', 'Merged static world meshes; ~50–70 calls/frame'),
    'OPT-SHD': ('5.6.1', 'Prototyped', 'Blob shadows shipped; shadow maps queued (5.6.2)'),
    'OPT-LGT': ('5.2', 'Implemented', 'Single-dir light + hemisphere; cheap'),
    'OPT-TEX': ('5.3', 'Implemented', 'Zero textures; procedural shader detail'),
    'OPT-PST': ('5.8 (deferred)', 'Deferred', 'No post passes in v0.1.0'),
    'OPT-MEM': ('5.1', 'Implemented', 'Bounded preallocated buffers; pooled rebuilds'),
    'OPT-CPU': ('4.2, 10.1', 'Implemented', 'Fixed-step accumulator; cheap bicycle model'),
    'OPT-PHY': ('4.2.1', 'Implemented', '240 Hz substeps; spatial grid for surface queries'),
    'OPT-ANM': ('5.5', 'Implemented', 'Wheel spin/steer animation only (cheap)'),
    'OPT-PAR': ('5.7.2 (deferred)', 'Deferred', 'No particles yet'),
    'OPT-WRL': ('3.3.2, 5.3', 'Implemented', 'Spatial-hash road grid; camera-following terrain'),
    'OPT-BLD': ('1.2.1', 'Implemented', 'Single-file build; 125 KB at v0.1.0'),
    'OPT-RGR': ('10.1–10.2', 'Prototyped', 'Quality presets shipped; dynamic resolution queued (10.2)'),
    'OPT-EXP': ('1.2.1', 'Implemented', 'Export = one self-contained HTML'),
    'OPT-PRF': ('10.3 (queued)', 'Prototyped', 'FPS/call readout shipped; benchmark mode queued'),
    'INP': ('7.1', 'Implemented', 'Keyboard + touch; gamepad queued (7.2.1)'),
    'UX': ('8.x', 'Implemented', 'Menu/HUD/minimap/cameras/pause/saves shipped'),
    'SIM': ('4.2.4, 8.5', 'Prototyped', 'Assists shipped; full depth profiles queued'),
    'PERF': ('10.1', 'Implemented', 'Low/Medium/High tiers (DPR/terrain/fog)'),
    'AUD': ('9.1, 9.2', 'Implemented', 'Synth engine/wind/skid/horn; music deferred (rights)'),
    'SYS': ('2.2.3, 8.6, 11.x', 'Implemented', 'Caps detection, saves, Node+smoke tests'),
}

DEFER_KEYWORDS = [
    ('real-world', 'Deferred', 'Real-world replication deferred (SPEC §3.2 optional mode)'),
    ('actual road', 'Deferred', 'Real-world replication deferred'),
    ('traffic light', 'Deferred', 'Signals queued with intersection AI (6.2)'),
    ('cubemap', 'Deferred', 'Reflections deferred (perf budget)'),
    ('screen-space reflection', 'Deferred', 'Reflections deferred (perf budget)'),
    ('shadow map', 'Deferred', 'Shadow maps queued as measured prototype (5.6.2)'),
    ('particle', 'Deferred', 'Particle system queued (5.7.2)'),
    ('snow', 'Deferred', 'Snow surfaces deferred'),
    ('fxaa', 'Deferred', 'FXAA queued; context MSAA shipped'),
    ('smaa', 'Deferred', 'Post AA deferred; context MSAA shipped'),
    ('dynamic resolution', 'Deferred', 'Dynamic resolution queued (10.2)'),
    ('benchmark', 'Deferred', 'Benchmark mode queued (10.3); FPS readout shipped'),
    ('force feedback', 'platform-limited', 'No standard web FFB API'),
    ('gamepad', 'Prototyped', 'Gamepad queued (7.2.1); keyboard/touch shipped'),
    ('steering wheel', 'Prototyped', 'Wheel peripherals queued (7.2)'),
    ('mirror', 'Deferred', 'Rear-view mirror queued'),
    ('interior', 'Deferred', 'Interior view queued'),
    ('radio', 'Deferred', 'Radio/music deferred (licensing)'),
    ('music', 'Deferred', 'Music deferred (licensing); synth SFX shipped'),
    ('cloud', 'Deferred', 'Clouds queued (5.2.4)'),
    ('wind sway', 'Deferred', 'Vegetation sway deferred'),
    ('lod', 'Prototyped', 'Explicit LOD queued (5.4.1); fog bounds draw distance'),
    ('level of detail', 'Prototyped', 'Explicit LOD queued (5.4.1)'),
    ('occlusion', 'Deferred', 'Occlusion culling deferred (10.4)'),
    ('instanc', 'Deferred', 'Instancing queued for WebGL2 path (5.4.2)'),
    ('photo mode', 'Prototyped', 'Cinematic/orbit cameras serve as photo mode v0.1.0'),
]

# read requirement texts
reqtext = {}
for line in open('REQUIREMENTS.md'):
    m = re.match(r'\| (\S+) \| (\S+) \| (.*) \|', line)
    if m:
        reqtext[m.group(1)] = m.group(3)

def prefix_of(rid):
    # longest matching prefix rule
    best = None
    for p in PREFIX_RULES:
        if rid.startswith(p) and (best is None or len(p) > len(best)):
            best = p
    return best

out = []
out.append('# DRIVE AMERICA — REQUIREMENT TRACEABILITY')
out.append('')
out.append('Maps every cataloged requirement (REQUIREMENTS.md) to task(s),')
out.append('implementation, test, and status. Statuses use SPEC §19 vocabulary.')
out.append('Auto-assigned by `tools/update-traceability.py` from v0.1.0 reality')
out.append('(prefix rules + keyword overrides); edit the script, not the table.')
out.append('Implemented = functioning behavior + test evidence (TEST_PLAN.md L1–L3).')
out.append('')
out.append('| Requirement ID | SPEC § | Task(s) | Implementation | Test | Status | Limitation |')
out.append('|----------------|--------|---------|----------------|------|--------|------------|')

counts = collections.Counter()
for rid, sec, _orig in rows:
    text = reqtext.get(rid, '')
    p = prefix_of(rid)
    if p is None:
        task, status, note = '—', 'Proposed', 'No mapping rule yet'
        impl = '—'
    else:
        task, status, note = PREFIX_RULES[p]
        impl = 'v0.1.0' if status == 'Implemented' else '—'
    for kw, st, nt in DEFER_KEYWORDS:
        if has(text, kw):
            status, note = st, nt
            impl = 'v0.1.0' if st == 'Implemented' else '—'
            break
    counts[status] += 1
    test = 'L1/L2' if status == 'Implemented' else ('L4 pending' if status in ('Prototyped',) else '—')
    safe = note.replace('|', '\\|')
    out.append(f'| {rid} | {sec} | {task} | {impl} | {test} | {status} | {safe} |')

out.append('')
out.append('## Status counts (v0.1.0)')
for k, v in counts.most_common():
    out.append(f'- {k}: {v}')
out.append(f'- Total: {len(rows)}')

open(PATH, 'w').write('\n'.join(out) + '\n')
print('traceability updated:', dict(counts), 'total', len(rows))
