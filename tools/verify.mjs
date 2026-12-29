// One-command local verification mirroring CI. The build is allowed to refresh the
// artifacts, but a stale before/after artifact is a failure, not a silent rewrite.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Only index.html is committed (Pages entry point). dist/ is git-ignored build output,
// so it cannot be compared against the committed tree.
const artifactPaths = ['index.html'];
const absolute = (path) => resolve(root, path);

function snapshot() {
  return artifactPaths.map((path) => {
    const file = absolute(path);
    return { path, exists: existsSync(file), content: existsSync(file) ? readFileSync(file) : null };
  });
}

function sameFile(a, b) {
  return a.exists === b.exists && (!a.exists || a.content.equals(b.content));
}

const before = snapshot();
let built = null;

function restoreGeneratedFiles() {
  if (!built) return;
  const current = snapshot();
  for (let i = 0; i < current.length; i += 1) {
    // Do not overwrite a concurrent edit made after our build.
    if (!sameFile(current[i], built[i])) continue;
    const file = absolute(artifactPaths[i]);
    if (before[i].exists) writeFileSync(file, before[i].content);
    else if (current[i].exists) rmSync(file);
  }
}

function fail(message, code = 1) {
  console.error(`VERIFY FAILED: ${message}`);
  restoreGeneratedFiles();
  process.exit(code || 1);
}

function run(label, command, args) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) fail(`${label}: ${result.error.message}`);
  if (result.status !== 0) {
    built = snapshot();
    fail(`${label} exited with status ${result.status == null ? 'unknown' : result.status}`);
  }
}

run('Unit tests', 'npm', ['test']);
run('Build standalone artifact', 'npm', ['run', 'build']);
built = snapshot();
run('Standalone / no-WASM / no-network gate', 'npm', ['run', 'check']);

const stale = artifactPaths.filter((_, index) => !sameFile(before[index], built[index]));
if (stale.length) {
  fail(`artifact changed during fresh build (stale before verification): ${stale.join(', ')}. Review the diff and commit the regenerated artifact.`);
}

console.log('\n==> Committed artifact match');
const diff = spawnSync('git', ['diff', '--exit-code', '--', ...artifactPaths], { cwd: root, stdio: 'inherit' });
if (diff.error) fail(`git diff could not run: ${diff.error.message}`);
if (diff.status !== 0) fail('committed artifact differs from the fresh build; regenerate and commit index.html');

console.log('\nVERIFY PASSED: tests, build, standalone gate, and artifact match.');
