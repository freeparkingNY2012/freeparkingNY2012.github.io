import fs from 'node:fs';

const target = process.argv[2] || 'dist/drive-america.html';
if (!fs.existsSync(target)) {
  console.error(`FAIL: ${target} does not exist`);
  process.exit(1);
}

const html = fs.readFileSync(target, 'utf8');
const errors = [];

const checks = [
  { name: 'No .wasm references', re: /\.wasm\b|application\/wasm|WebAssembly\.instantiate/i },
  { name: 'No external <script src=...>', re: /<script[^>]+src\s*=/i },
  { name: 'No external <link rel="stylesheet" href=...>', re: /<link[^>]+rel=["']stylesheet["'][^>]*href=/i },
  { name: 'No remote font imports', re: /fonts\.googleapis\.com|fonts\.gstatic\.com/i },
];

for (const c of checks) {
  if (c.re.test(html)) errors.push(c.name);
}

if (errors.length) {
  console.error('Standalone check FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`PASS: ${target} (${kb} KB) — single file, no WASM, no external runtime deps`);
