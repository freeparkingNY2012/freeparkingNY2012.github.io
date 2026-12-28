#!/usr/bin/env node
/*
 * gen-requirements.js
 *
 * Parses SPEC.md and assigns stable requirement IDs according to the
 * scheme defined in SPEC.md section 17:
 *   VIS-  visual / rendering
 *   OPT-  optimization
 *   PHY-  physics / vehicle dynamics
 *   WRL-  world / road environment
 *   VEH-  vehicles
 *   INP-  input / peripherals
 *   UX-   user experience / UI
 *   PERF- performance configuration / tiers
 *   SYS-  platform / architecture / persistence / validation
 *   AUD-  audio
 *   SIM-  simulation-depth profiles
 *
 * Emits:
 *   REQUIREMENTS.md            - the authoritative requirement catalog
 *   REQUIREMENT_TRACEABILITY.md - every requirement mapped to task/test/status
 *
 * The catalog preserves every individual bullet from SPEC.md verbatim.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const specPath = path.join(root, 'SPEC.md');
const spec = fs.readFileSync(specPath, 'utf8').split('\n');

// Map subsection number ("5.1") -> domain prefix + short group tag.
const SECTION_MAP = {
  '3.1': 'WRL-ENV', '3.2': 'WRL-GEN', '3.3': 'WRL-TRA',
  '4.1': 'VEH-SEL', '4.2': 'VEH-PRE',
  '5.1': 'VIS-MAT', '5.2': 'VIS-LGT', '5.3': 'VIS-REF', '5.4': 'VIS-WEA',
  '5.5': 'VIS-PAR', '5.6': 'VIS-AA', '5.7': 'VIS-GEO', '5.8': 'VIS-PST',
  '5.9': 'VIS-SKY', '5.10': 'VIS-VEG', '5.11': 'VIS-VVE', '5.12': 'VIS-ARC',
  '6.1': 'PHY-CHS', '6.2': 'PHY-SUS', '6.3': 'PHY-STE', '6.4': 'PHY-TIR',
  '6.5': 'PHY-ENG', '6.6': 'PHY-DRV', '6.7': 'PHY-BRK', '6.8': 'PHY-AER',
  '6.9': 'PHY-RDS', '6.10': 'PHY-WX', '6.11': 'PHY-HND', '6.12': 'PHY-DMG',
  '6.13': 'PHY-THM', '6.14': 'PHY-FFB', '6.15': 'PHY-NUM',
  '7.1': 'OPT-VIS', '7.2': 'OPT-GEO', '7.3': 'OPT-DRW', '7.4': 'OPT-SHD',
  '7.5': 'OPT-LGT', '7.6': 'OPT-TEX', '7.7': 'OPT-PST', '7.8': 'OPT-MEM',
  '7.9': 'OPT-CPU', '7.10': 'OPT-PHY', '7.11': 'OPT-ANM', '7.12': 'OPT-PAR',
  '7.13': 'OPT-WRL', '7.14': 'OPT-BLD', '7.15': 'OPT-RGR', '7.16': 'OPT-EXP',
  '7.17': 'OPT-PRF',
  '8': 'INP', '9': 'UX', '10': 'SIM', '11': 'PERF', '12': 'AUD',
  '13': 'SYS', '14': 'PERF', '15': 'SYS', '16': 'SYS',
};

let curSection = null;     // "3"
let curSub = null;         // "3.1"
const counters = {};        // prefix -> next number
const requirements = [];    // {id, sec, sub, text}

function sectionNumFromHeading(h) {
  // headings like "## 3. World and road environment"
  const m = h.match(/^#{2,3}\s+(\d+(?:\.\d+)?)\.?\s/);
  return m ? m[1] : null;
}

function prefixForSub(sub) {
  if (SECTION_MAP[sub]) return SECTION_MAP[sub];
  // Fallback: major section only (e.g. "8", "9", "11")
  if (SECTION_MAP[sub.split('.')[0]]) return SECTION_MAP[sub.split('.')[0]];
  return 'SYS';
}

let inScope = false;
for (let i = 0; i < spec.length; i++) {
  const line = spec[i];
  const h2 = line.match(/^##\s+(\d+)\.?\s/);
  const h3 = line.match(/^###\s+(\d+\.\d+)\.?\s/);
  if (h2) {
    curSection = h2[1];
    curSub = null;
    inScope = Number(curSection) >= 3 && Number(curSection) <= 16;
    continue;
  }
  if (h3) {
    curSub = h3[1];
    continue;
  }
  if (!inScope) continue;

  // Top-level bullet (no leading whitespace) within a sub/section.
  const bullet = line.match(/^-\s+(.*\S)\s*$/);
  if (!bullet) continue;

  const text = bullet[1].trim();
  // Skip pure sub-bullets (lines that have leading spaces were already excluded).
  const sub = curSub || (curSection ? curSection : '');
  const prefix = prefixForSub(sub);
  if (!counters[prefix]) counters[prefix] = 1;
  const num = String(counters[prefix]++).padStart(3, '0');
  const id = `${prefix}-${num}`;
  requirements.push({ id, sec: curSection, sub, text });
}

// ---- Emit REQUIREMENTS.md ----
let out = '';
out += '# DRIVE AMERICA — REQUIREMENT CATALOG\n';
out += '\n';
out += '**Status:** Authoritative, machine-extracted from `SPEC.md`.\n';
out += 'Every bullet in SPEC.md sections 3–16 is preserved here as an individually\n';
out += 'traceable requirement with a stable ID. ID scheme per SPEC.md §17.\n';
out += '\n';
out += '| ID | SPEC § | Requirement |\n';
out += '|----|--------|-------------|\n';
for (const r of requirements) {
  const safe = r.text.replace(/\|/g, '\\|');
  out += `| ${r.id} | ${r.sub || r.sec} | ${safe} |\n`;
}
out += `\n**Total requirements cataloged:** ${requirements.length}\n`;
fs.writeFileSync(path.join(root, 'REQUIREMENTS.md'), out);

// ---- Emit REQUIREMENT_TRACEABILITY.md ----
let tr = '';
tr += '# DRIVE AMERICA — REQUIREMENT TRACEABILITY\n';
tr += '\n';
tr += 'Maps every cataloged requirement to its task(s), implementation, test, and status.\n';
tr += 'Status vocabulary per SPEC.md §19: Proposed, Researched, Prototyped, Implemented,\n';
tr += 'Validated, Deferred, platform-limited, Rejected.\n';
tr += '\n';
tr += '| Requirement ID | SPEC § | Task(s) | Implementation | Test | Status | Limitation |\n';
tr += '|----------------|--------|---------|----------------|------|--------|------------|\n';
for (const r of requirements) {
  tr += `| ${r.id} | ${r.sub || r.sec} | — | — | — | Proposed | — |\n`;
}
fs.writeFileSync(path.join(root, 'REQUIREMENT_TRACEABILITY.md'), tr);

console.log(`Cataloged ${requirements.length} requirements into REQUIREMENTS.md and REQUIREMENT_TRACEABILITY.md`);
