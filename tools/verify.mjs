// One-command local verification mirroring CI. The build writes dist/ only;
// Pages serves: index.html (choose-a-build menu), da-engine.html (DA engine,
// hand-authored), 3d.html (committed copy of the build, byte-checked).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Only index.html is checked for build-untouched-ness; dist/ is git-ignored.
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
run('Standalone / no-WASM / no-network gates (dist, index.html menu, da-engine.html, 3d.html)', 'npm', ['run', 'check']);
run('Inline-script syntax gate — chooser index.html', 'node', ['tools/check-inline-scripts.mjs', 'index.html']);
run('Inline-script syntax gate — da-engine.html', 'node', ['tools/check-inline-scripts.mjs', 'da-engine.html']);

const stale = artifactPaths.filter((_, index) => !sameFile(before[index], built[index]));
run('Standalone gate — 3d.html (built artifact, Pages path)', 'node', ['tools/check-standalone.mjs', '3d.html']);

// 3d.html is a committed copy of the built artifact so Pages can serve the
// three.js game at a stable path. It MUST equal a fresh build; if this fails,
// re-copy: cp dist/drive-america.html 3d.html
{
  const builtFile = absolute('dist/drive-america.html');
  const committed = absolute('3d.html');
  if (!existsSync(committed) || !readFileSync(builtFile).equals(readFileSync(committed))) {
    fail('3d.html differs from a fresh build; run: cp dist/drive-america.html 3d.html and commit it');
  }
  console.log('\n==> 3d.html matches fresh build');
}

if (stale.length) {
  fail(`index.html changed during the build (it must not be build output): ${stale.join(', ')}`);
}

console.log('\nVERIFY PASSED: tests, build, standalone gates, inline-script syntax gate.');
console.log('Note: index.html is a chooser menu; da-engine.html is the hand-authored game. Gates prove self-containment and parseability, NOT gameplay.');
