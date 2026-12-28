import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const limitations = readFileSync(new URL('../LIMITATIONS.md', import.meta.url), 'utf8');
const traceability = readFileSync(new URL('../REQUIREMENT_TRACEABILITY.md', import.meta.url), 'utf8');
const deferred = limitations.split('## Validation evidence still owed')[0];
const requiredIds = [
  'SYS-007', 'SYS-008', 'SAV-001', 'WRL-003', 'WRL-007', 'WRL-011',
  'VEH-001', 'VEH-003', 'VEH-009', 'PHY-009', 'PHY-012', 'VIS-007',
  'VIS-008', 'OPT-007', 'INP-004', 'INP-005',
];

test('limitations registry covers every deferred/platform-limited ID with rationale', () => {
  const rows = [...deferred.matchAll(/^\| ([A-Z]+-\d{3}) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)];
  assert.equal(rows.length, requiredIds.length, 'registry table has one row per tracked limitation');
  for (const id of requiredIds) {
    const row = rows.find(match => match[1] === id);
    assert.ok(row, `${id} has a registry row`);
    assert.ok(row[3].trim().length > 30, `${id} has a substantive rationale`);
    assert.ok(row[4].trim().length > 10, `${id} has revisit evidence/reference`);
    assert.ok(traceability.includes(id), `${id} exists in traceability`);
  }
});

test('limitations registry and validation-owed section stay linked to traceability', () => {
  assert.ok(traceability.includes('LIMITATIONS.md'), 'traceability references the registry');
  for (const id of ['SYS-004', 'AUD-003', 'INP-002', 'INP-003', 'INP-006', 'VEH-001', 'WRL-012', 'WRL-013', 'WRL-003']) {
    assert.ok(limitations.includes(id), `${id} validation evidence is labelled`);
  }
  assert.match(limitations, /do not substitute/i, 'parallel-line boundary is explicit');
  assert.match(limitations, /actually observed/i, 'manual evidence is not fabricated');
});
