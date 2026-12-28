#!/usr/bin/env node
// Extracts every individual requirement/technique bullet from SPEC.md and
// assigns a stable requirement ID. Output: requirements/registry.json.
//
// Usage:
//   node tools/requirements/extract.js           # regenerate registry.json
//   node tools/requirements/extract.js --check   # fail if registry is stale
//
// ID scheme: PREFIX-<section>-<NNN>, where <section> is the SPEC section
// number (e.g. 5.2) and NNN is the 1-based ordinal within that section.
// Stability rule: existing IDs are never renumbered. New bullets appended to a
// section receive the next free ordinal. The --check mode enforces that every
// ID already in the registry still exists in SPEC.md with identical text.
// Changed text is flagged as a drift and must be reviewed by a human/agent.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SPEC = path.join(ROOT, 'SPEC.md');
const OUT = path.join(ROOT, 'requirements', 'registry.json');
// Maps requirement IDs to task IDs and status. Hand-maintained; see
// requirements/mapping.json. Entries absent here are 'Proposed' / unmapped.
const MAPPING = path.join(ROOT, 'requirements', 'mapping.json');
const TRACE = path.join(ROOT, 'REQUIREMENT_TRACEABILITY.md');

// Top-level section -> ID prefix (scheme from SPEC.md section 17).
const PREFIX_BY_TOP = {
  1: 'SYS', 2: 'SYS', 3: 'WRL', 4: 'VEH', 5: 'VIS', 6: 'PHY', 7: 'OPT',
  8: 'INP', 9: 'UX', 10: 'PHY', 11: 'PERF', 12: 'AUD', 13: 'SYS',
  14: 'PERF', 15: 'SYS', 16: 'SYS', 17: 'SYS', 18: 'SYS', 19: 'SYS',
};

function parse(specText) {
  const lines = specText.split(/\r?\n/);
  const items = [];
  let section = null; // e.g. "5.2"
  let top = null;
  const counters = {};
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = line.match(/^(#{2,3})\s+(\d+)(?:\.(\d+))?[.\s]/);
    if (h) {
      top = parseInt(h[2], 10);
      section = h[3] ? `${h[2]}.${h[3]}` : `${h[2]}`;
      continue;
    }
    if (section === null) continue;
    const bullet = line.match(/^(?:-|\d+\.)\s+(.*\S)\s*$/);
    if (!bullet) continue;
    // Skip bullets that are not requirement entries (sub-bullets are not used
    // in SPEC.md, but guard against indented lines anyway).
    if (/^\s/.test(line)) continue;
    const text = bullet[1].replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const prefix = PREFIX_BY_TOP[top] || 'SYS';
    counters[section] = (counters[section] || 0) + 1;
    const n = String(counters[section]).padStart(3, '0');
    items.push({
      id: `${prefix}-${section}-${n}`,
      section,
      specLine: i + 1,
      text,
    });
  }
  return items;
}

function main() {
  const check = process.argv.includes('--check');
  const items = parse(fs.readFileSync(SPEC, 'utf8'));
  const ids = new Set();
  for (const it of items) {
    if (ids.has(it.id)) throw new Error(`Duplicate ID generated: ${it.id}`);
    ids.add(it.id);
  }

  const registry = {
    source: 'SPEC.md',
    generator: 'tools/requirements/extract.js',
    count: items.length,
    requirements: items.map((it) => ({
      id: it.id,
      section: it.section,
      text: it.text,
      status: 'Proposed',
    })),
  };

  if (check) {
    if (!fs.existsSync(OUT)) {
      console.error('registry.json missing; run without --check first.');
      process.exit(1);
    }
    const old = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    const newById = new Map(items.map((it) => [it.id, it.text]));
    const problems = [];
    for (const r of old.requirements) {
      if (!newById.has(r.id)) problems.push(`removed: ${r.id}`);
      else if (newById.get(r.id) !== r.text) problems.push(`text changed: ${r.id}`);
    }
    if (problems.length) {
      console.error('Requirement registry drift:\n  ' + problems.join('\n  '));
      process.exit(1);
    }
    console.log(`OK: ${items.length} requirements in SPEC.md; registry consistent.`);
    return;
  }

  // Preserve status values from any existing registry entry.
  if (fs.existsSync(OUT)) {
    const old = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    const st = new Map(old.requirements.map((r) => [r.id, r.status]));
    for (const r of registry.requirements) if (st.has(r.id)) r.status = st.get(r.id);
  }
  const mapping = fs.existsSync(MAPPING) ? JSON.parse(fs.readFileSync(MAPPING, 'utf8')) : {};
  for (const r of registry.requirements) {
    const m = mapping[r.id];
    if (m) { r.status = m.status || r.status; r.task = m.task || null; r.evidence = m.evidence || null; }
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(registry, null, 2) + '\n');
  writeTraceability(registry.requirements);
  console.log(`Wrote ${items.length} requirements to requirements/registry.json and REQUIREMENT_TRACEABILITY.md`);
}

function writeTraceability(reqs) {
  const counts = {};
  for (const r of reqs) counts[r.status] = (counts[r.status] || 0) + 1;
  const esc = (t) => String(t).replace(/\|/g, '\\|');
  const out = [];
  out.push('# Requirement Traceability');
  out.push('');
  out.push('GENERATED by `tools/requirements/extract.js` from `SPEC.md` and `requirements/mapping.json`. Do not edit by hand; edit the mapping file and regenerate.');
  out.push('');
  out.push(`Total requirements: **${reqs.length}**. Status counts: ` +
    Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ') + '.');
  out.push('');
  out.push('Status vocabulary (SPEC.md section 19): Proposed, Researched, Prototyped, Implemented, Validated, Deferred, Platform-limited, Rejected with documented rationale.');
  out.push('');
  out.push('| ID | SPEC § | Requirement | Status | Task | Evidence |');
  out.push('|---|---|---|---|---|---|');
  for (const r of reqs) {
    out.push(`| ${r.id} | ${r.section} | ${esc(r.text)} | ${r.status} | ${r.task || '—'} | ${esc(r.evidence || '—')} |`);
  }
  out.push('');
  fs.writeFileSync(TRACE, out.join('\n'));
}

main();
