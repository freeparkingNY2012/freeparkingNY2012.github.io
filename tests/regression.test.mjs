// DRIVE AMERICA — tests/regression.test.mjs
// STATIC validator for the full-regression gate.
//
// IMPORTANT: this test must NOT invoke `node tools/regression.mjs` as a
// subprocess. The gate itself runs the full test suite (tests/run.mjs), so
// invoking the gate from a test would recurse infinitely (gate → tests → gate
// → tests → ...) and spawn a fork bomb. Instead we read the gate's source and
// assert that it defines the expected five-stage structure, commands, exit
// codes, and summary strings. The gate's actual pass/fail behavior is verified
// by running it directly: `node tools/regression.mjs`.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gatePath = join(root, 'tools', 'regression.mjs');
const src = readFileSync(gatePath, 'utf8');

export const tests = [
  ['Regression: gate file exists and is non-trivial', () => {
    if (!src || src.length < 200) throw new Error('regression gate source is missing or too small');
    if (!/regression/i.test(src)) throw new Error('gate source does not look like the regression gate');
  }],
  ['Regression: gate declares all five stages', () => {
    for (const stage of ['Build', 'Unit tests', 'Standalone verification', 'Module coverage', 'Determinism']) {
      if (!src.includes(stage)) throw new Error('gate source missing stage: ' + stage);
    }
  }],
  ['Regression: gate wires build, test, and verify commands', () => {
    if (!/tools\/build\.mjs/.test(src)) throw new Error('gate does not reference the build script');
    if (!/tests\/run\.mjs/.test(src)) throw new Error('gate does not reference the test runner');
    if (!/verify-standalone\.mjs/.test(src)) throw new Error('gate does not reference standalone verification');
  }],
  ['Regression: gate exits non-zero on failure and zero on success', () => {
    if (!/process\.exit\(1\)/.test(src)) throw new Error('gate does not exit(1) on failure');
    if (!/process\.exit\(0\)/.test(src)) throw new Error('gate does not exit(0) on success');
  }],
  ['Regression: gate prints a pass/fail summary', () => {
    if (!/REGRESSION GATE PASSED/.test(src)) throw new Error('gate does not print REGRESSION GATE PASSED');
    if (!/REGRESSION GATE FAILED/.test(src)) throw new Error('gate does not print REGRESSION GATE FAILED');
  }],
];
