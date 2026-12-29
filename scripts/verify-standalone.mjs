// Verifies that the production standalone HTML artifact obeys all hard constraints:
// - Single self-contained HTML file
// - Zero WebAssembly (WASM)
// - Zero external runtime scripts, stylesheets, fonts, or network URLs

import fs from 'node:fs';
import path from 'node:path';

const targets = ['dist/drive-america.html', 'index.html'];
const forbiddenPatterns = [
  { name: 'WASM binary reference', re: /\.wasm\b/i },
  { name: 'WebAssembly API usage', re: /\bWebAssembly\b/ },
  { name: 'External script src', re: /<script[^>]+src\s*=/i },
  { name: 'External stylesheet link', re: /<link[^>]+href\s*=/i },
  { name: 'External HTTP/HTTPS URL', re: /https?:\/\//i },
  { name: 'Network fetch call', re: /\bfetch\s*\(/ },
];

let failed = false;
const contents = [];

for (const rel of targets) {
  const full = path.join(process.cwd(), rel);
  if (!fs.existsSync(full)) {
    console.error(`FAIL: Missing artifact ${rel}`);
    failed = true;
    continue;
  }
  const html = fs.readFileSync(full, 'utf8');
  contents.push(html);
  if (html.length < 5000) {
    console.error(`FAIL: ${rel} unexpectedly small (${html.length} bytes)`);
    failed = true;
  }
  for (const rule of forbiddenPatterns) {
    if (rule.re.test(html)) {
      console.error(`FAIL: ${rel} matched forbidden rule: ${rule.name}`);
      failed = true;
    }
  }
}

if (contents.length === 2 && contents[0] !== contents[1]) {
  console.error('FAIL: dist/drive-america.html and index.html do not match');
  failed = true;
}

if (failed) {
  process.exit(1);
}
console.log('PASS: Standalone HTML verified (zero WASM, zero external dependencies, matching GitHub Pages index.html)');
