// DRIVE AMERICA — tests/run.mjs
// Minimal test runner. Runs all *.test.mjs in this directory and reports pass/fail.
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.test.mjs'));

let total = 0, passed = 0, failed = 0;
const failures = [];

for (const file of files) {
  process.stdout.write('RUN ' + file + ' ... ');
  const mod = await import('./' + file);
  const tests = mod.tests || [];
  for (const [name, fn] of tests) {
    total++;
    try {
      await fn();
      passed++;
    } catch (e) {
      failed++;
      failures.push(file + ' :: ' + name + ' — ' + (e && e.message ? e.message : e));
    }
  }
  process.stdout.write('ok\n');
}

console.log('\n--- DRIVE AMERICA test suite ---');
for (const f of failures) console.log('FAIL  ' + f);
console.log('\n' + passed + '/' + total + ' tests passed' + (failed ? ', ' + failed + ' failed' : '.'));
if (failed) process.exit(1);
