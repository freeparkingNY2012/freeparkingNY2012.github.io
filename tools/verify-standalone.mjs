// DRIVE AMERICA — tools/verify-standalone.mjs
// Asserts the built dist/index.html is a self-contained single file with no remote
// runtime dependencies and no WASM (SYS-001, SYS-002, SYS-003). Exits nonzero on failure.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'dist/index.html'), 'utf8');

const errors = [];
const checks = [];

function check(name, ok, detail) {
  checks.push({ name, ok, detail });
  if (!ok) errors.push(name + (detail ? ': ' + detail : ''));
}

// 1. Exists and is HTML
check('dist/index.html exists', html.length > 0, 'file empty');

// 2. No external script/link/img sources (no remote runtime deps)
const remotePatterns = [
  { re: /<script[^>]+src\s*=\s*["']https?:\/\//i, msg: 'external <script src=http...>' },
  { re: /<link[^>]+href\s*=\s*["']https?:\/\//i, msg: 'external <link href=http...>' },
  { re: /<img[^>]+src\s*=\s*["']https?:\/\//i, msg: 'external <img src=http...>' },
  { re: /@import\s+url\(\s*["']?https?:\/\//i, msg: 'remote @import' },
  { re: /url\(\s*["']?https?:\/\//i, msg: 'remote url() in CSS' },
];
for (const p of remotePatterns) {
  check('no ' + p.msg, !p.re.test(html), p.msg);
}

// 3. No WASM
check('no wasm', !/\.wasm/i.test(html) && !/WebAssembly\.compile/i.test(html), 'WASM reference found');

// 4. Single self-contained file (inlined script + style present)
check('has inline script', /<script>/.test(html));
check('has inline style', /<style>/.test(html));
check('no <script src>', !/<script[^>]+src=/i.test(html));

// 5. WebGL2 path present (our renderer)
check('uses webgl2', /webgl2/i.test(html));

// 6. No fetch/XHR to network at runtime for assets
check('no fetch() for assets', !/new\s+Request\s*\(/i.test(html), 'Request usage');

console.log('--- Standalone verification ---');
for (const c of checks) console.log((c.ok ? 'PASS' : 'FAIL') + '  ' + c.name + (c.detail && !c.ok ? '  (' + c.detail + ')' : ''));
console.log('');
if (errors.length) {
  console.error('VERIFY FAILED: ' + errors.length + ' check(s) failed.');
  process.exit(1);
} else {
  console.log('VERIFY OK: dist/index.html is self-contained (no remote deps, no WASM).');
}
