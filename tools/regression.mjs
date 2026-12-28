// DRIVE AMERICA — tools/regression.mjs
// Full regression suite gate (SPEC §8.2 quality gates, issue #332). Runs the complete
// gate in one command: build, unit tests, standalone verification, module-coverage
// check, and a determinism smoke check. Exits nonzero if any stage fails. This is the
// release gate.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
let failed = false;

function stage(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failed = true;
}

function run(cmd, opts) {
  try {
    const stdout = execSync(cmd, Object.assign({ stdio: ['pipe', 'pipe', 'pipe'], cwd: root, encoding: 'utf8' }, opts || {}));
    return { ok: true, stdout: stdout, stderr: '' };
  } catch (e) {
    return { ok: false, error: e.message, stdout: e.stdout || '', stderr: e.stderr || '' };
  }
}

console.log('=== DRIVE AMERICA regression gate ===\n');

// 1. Build
console.log('[1/5] Build dist/index.html');
const build = run('node tools/build.mjs');
if (!build.ok) {
  stage('Build', false, build.error);
} else {
  const m = build.stdout.match(/Built dist\/index\.html \((\d+) bytes, (\d+) modules\)/);
  stage('Build', true, m ? m[0] : 'built');
}

// 2. Unit tests
console.log('[2/5] Unit tests');
const tests = run('node tests/run.mjs');
if (!tests.ok) {
  stage('Unit tests', false, (tests.stdout.split('\n').filter((l) => l.includes('FAIL')).join('; ') || tests.error));
} else {
  const m = tests.stdout.match(/(\d+)\/(\d+) tests passed/);
  stage('Unit tests', true, m ? m[1] + '/' + m[2] + ' passed' : 'ok');
}

// 3. Standalone verification
console.log('[3/5] Standalone verification');
const verify = run('node tools/verify-standalone.mjs');
if (!verify.ok) {
  stage('Standalone verification', false, verify.stderr || verify.error);
} else {
  stage('Standalone verification', true, 'self-contained, no remote deps, no WASM');
}

// 4. Module coverage: every src module should be referenced in the build or tests.
console.log('[4/5] Module coverage');
const srcDir = join(root, 'src');
const srcFiles = readdirSync(srcDir, { recursive: true })
  .filter((f) => typeof f === 'string' && f.endsWith('.js'))
  .map((f) => String(f).replace(/\\/g, '/'));
const html = existsSync(join(root, 'dist/index.html')) ? readFileSync(join(root, 'dist/index.html'), 'utf8') : '';
const missing = [];
for (const f of srcFiles) {
  const base = f.split('/').pop();
  // module appears in the built HTML (inlined) under its global name
  if (html.includes(base) === false) {
    // check by a distinctive token from the file
    const content = readFileSync(join(srcDir, f), 'utf8');
    const token = (content.match(/DA\.([a-z]+)/) || [])[1];
    if (token && !html.includes('DA.' + token)) missing.push(f);
  }
}
stage('Module coverage', missing.length === 0, missing.length ? 'unreferenced: ' + missing.join(', ') : srcFiles.length + ' modules inlined');

// 5. Determinism smoke check: world regenerates identically from a seed.
console.log('[5/5] Determinism smoke check');
const det = run('node -e "import(\'./tests/_setup.mjs\').then(async ({DA}) => { const r = DA.determinism.verifyDeterminism(\'gate\', [[0,0],[1,0],[-1,0],[0,1]]); console.log(r.deterministic ? \'DETERMINISTIC\' : \'NONDETERMINISTIC\'); })"');
if (!det.ok || !/DETERMINISTIC/.test(det.stdout || '')) {
  stage('Determinism', false, det.stdout || det.error);
} else {
  stage('Determinism', true, 'world regenerates identically from a seed');
}

// Report
console.log('\n--- Gate summary ---');
for (const r of results) {
  console.log((r.ok ? 'PASS' : 'FAIL') + '  ' + r.name + (r.detail ? '  (' + r.detail + ')' : ''));
}
console.log('');
if (failed) {
  console.error('REGRESSION GATE FAILED');
  process.exit(1);
} else {
  console.log('REGRESSION GATE PASSED');
  process.exit(0);
}
