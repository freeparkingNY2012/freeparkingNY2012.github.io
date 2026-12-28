#!/usr/bin/env node
// Verifies dist/drive-america.html is a standalone, non-WASM artifact.
// Fails on: external script/link/img/iframe/media sources, CSS @import,
// remote URLs in src/href/url() attributes, WebAssembly usage, .wasm refs,
// and missing inline script/style.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const FILE = process.argv[2] || path.join(ROOT, 'dist', 'drive-america.html');

const html = fs.readFileSync(FILE, 'utf8');
const failures = [];
const rule = (name, re) => { if (re.test(html)) failures.push(name); };

rule('external <script src=...>', /<script[^>]*\ssrc\s*=/i);
rule('external <link> stylesheet/preload', /<link[^>]*\shref\s*=/i);
rule('<img>/<iframe>/<video>/<audio>/<source> with src', /<(img|iframe|video|audio|source|embed|object)[^>]*\ssrc\s*=/i);
rule('CSS @import', /@import\s/i);
rule('remote URL in attribute or url()', /(?:src|href|action|data|poster)\s*=\s*["']?\s*(?:https?:)?\/\//i);
rule('remote URL in url()', /url\(\s*["']?\s*(?:https?:)?\/\//i);
rule('WebAssembly API usage', /WebAssembly|\.wasm\b|instantiateStreaming|application\/wasm/);
rule('fetch/XHR/WebSocket/EventSource', /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/);
rule('importScripts / dynamic import()', /\bimportScripts\s*\(|\bimport\s*\(/);

if (!/<script>[\s\S]*\S[\s\S]*<\/script>/.test(html)) failures.push('no inline script payload');
if (!/<style>[\s\S]*\S[\s\S]*<\/style>/.test(html)) failures.push('no inline style payload');

if (failures.length) {
  console.error(`FAIL standalone check (${path.relative(ROOT, FILE)}):\n  - ` + failures.join('\n  - '));
  process.exit(1);
}
console.log(`PASS standalone check: ${path.relative(ROOT, FILE)} is self-contained and contains no WASM.`);
