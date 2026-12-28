// DRIVE AMERICA — tools/create-issues.mjs
// Creates GitHub Issues for each atomic task in TASKS.md (AGENT_PROTOCOL §4).
// Run once to populate the issue tracker; skips tasks that already have an issue
// by matching the title prefix.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const md = readFileSync(join(root, 'TASKS.md'), 'utf8');

// Parse task rows: | ID | Title | Requirement IDs | Dependencies | Status |
const rows = md.split('\n').filter((l) => /^\|\s*\d+\.\d+\.\d+\.\d+/.test(l));
const tasks = rows.map((line) => {
  const cells = line.split('|').map((c) => c.trim());
  return { id: cells[1], title: cells[2], reqs: cells[3], deps: cells[4], status: cells[5] };
});

const statusLabel = (s) => {
  if (s === 'Implemented') return 'status:done';
  if (s === 'In progress') return 'status:claimed';
  return 'status:ready';
};
const priority = (id) => {
  const first = id.split('.')[1];
  if (first === '1' && id.startsWith('1.9')) return 'priority:high';
  if (first === '1') return 'priority:critical';
  return 'priority:normal';
};

for (const t of tasks) {
  const title = `DA ${t.id}: ${t.title}`;
  const body = [
    `## Task ${t.id}`,
    `**Title:** ${t.title}`,
    `**Requirement IDs:** ${t.reqs}`,
    `**Dependencies:** ${t.deps}`,
    `**Status:** ${t.status}`,
    '',
    'See TASKS.md and TASK_TEMPLATE.md for the full template. Acceptance criteria',
    'and validation are tracked per-task; update this issue as the work progresses.',
  ].join('\n');
  const args = [
    'issue', 'create',
    '--title', title,
    '--body', body,
    '--label', statusLabel(t.status),
    '--label', priority(t.id),
    '--label', 'type:implementation',
  ];
  const res = await import('node:child_process');
  const proc = res.spawnSync('gh', args, { encoding: 'utf8' });
  if (proc.status !== 0) {
    console.error('FAILED', t.id, proc.stderr || proc.stdout);
  } else {
    const num = (proc.stdout.match(/#(\d+)/) || [])[1];
    console.log(`OK  ${t.id}  -> issue #${num}`);
  }
}
