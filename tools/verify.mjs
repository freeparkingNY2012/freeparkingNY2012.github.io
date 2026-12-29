// One-command local verification mirroring CI.
//
//   1. Unit tests            (npm test)
//   2. Build the three.js single-file artifact (tools/build.mjs -> dist/)
//   3. Standalone gate on the build          (tools/check-standalone.mjs dist)
//   4. Standalone gate on the Pages artifact (tools/check-standalone.mjs index.html)
//   5. Inline-script syntax  (tools/check-inline-scripts.mjs index.html)
//
// Root ./index.html is NOT generated here and is NOT expected to equal any
// build: it is the hand-authored single-file game served by Pages. Gates 4-5
// check it for self-containment and parseability only — they do not verify
// gameplay. See CURRENT_STATE.md for what is and isn't verified.
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function run(label, command, args) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) fail(`${label}: ${result.error.message}`);
  if (result.status !== 0) fail(`${label} exited with status ${result.status == null ? 'unknown' : result.status}`);
}

function fail(message, code = 1) {
  console.error(`VERIFY FAILED: ${message}`);
  process.exit(code || 1);
}

run('Unit tests', 'npm', ['test']);
run('Build standalone artifact (three.js line -> dist/)', 'npm', ['run', 'build']);
run('Standalone gate — dist/drive-america.html', 'node', ['tools/check-standalone.mjs', 'dist/drive-america.html']);
run('Standalone gate — committed index.html (DA engine)', 'node', ['tools/check-standalone.mjs', 'index.html']);
run('Inline-script syntax gate — committed index.html', 'node', ['tools/check-inline-scripts.mjs', 'index.html']);

console.log('\nVERIFY PASSED: tests, build, and standalone/syntax gates on dist + index.html.');
console.log('Note: index.html is the hand-authored game; gates 4-5 check it is self-contained and parses. No gameplay or browser check was performed by this command.');
