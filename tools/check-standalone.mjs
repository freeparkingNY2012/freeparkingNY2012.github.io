#!/usr/bin/env node
// Standalone gate (MASTER §3.1/§3.2, SPEC §2): the shipped file must be ONE self-contained
// HTML document with no external runtime dependencies and no WebAssembly.
// Usage: node tools/check-standalone.mjs [file]   (default dist/drive-america.html)
import { readFileSync } from 'node:fs';

const file = process.argv[2] || 'dist/drive-america.html';
const html = readFileSync(file, 'utf8');
const failures = [];
const check = (name, ok) => { if (!ok) failures.push(name); };

check('contains a DOCTYPE/html document', /<!DOCTYPE html>/i.test(html));
check('no external script tags', !/<script[^>]+src\s*=/i.test(html));
check('no external stylesheet links', !/<link[^>]+href\s*=/i.test(html));
check('no http/https URLs anywhere (no network dependencies)', !/https?:\/\//i.test(html));
check('no css url() references', !/url\s*\(/i.test(html));
check('no css @import', !/@import/i.test(html));
check('no fetch/XHR/WebSocket runtime calls', !/\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/.test(html) && !/\bnew\s+(XMLHttpRequest|WebSocket|EventSource)\b/.test(html));
check('no dynamic module imports', !/\bimport\s*\(/.test(html));
check('no wasm references', !/\.wasm\b/i.test(html) && !/WebAssembly\b/.test(html));
check('no external asset directories (img/media/link src to files)', !/<(img|video|audio|source|track)[^>]+src\s*=\s*["'](?![a-z#][^"']*[,)]).+\.(png|jpe?g|gif|webp|mp3|wav|ogg|mp4|woff2?|ttf)/i.test(html));

const scriptBlocks = (html.match(/<script>/g) || []).length;
check('exactly one inline script block', scriptBlocks === 1);

if (failures.length) {
  console.error(`FAIL ${file}: standalone check failed:`);
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log(`PASS ${file}: single self-contained HTML (${(html.length / 1024).toFixed(1)} KiB), no external refs, no WASM, no network calls.`);
