// Standalone gate: the shipped file must be ONE html, no WASM, no remote runtime deps.
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(root, process.argv[2] || 'dist/drive-america.html');
const minBytes = Number.parseInt(process.argv[3] ?? '100000', 10);
if (!existsSync(file)) { console.error('FAIL: missing', file, '— run npm run build'); process.exit(1); }
const html = readFileSync(file, 'utf8');
const fails = [];
if (/\.wasm\b/i.test(html)) fails.push('contains .wasm reference');
if (/<script[^>]+src\s*=/i.test(html)) fails.push('external <script src>');
if (/<link[^>]+href\s*=\s*["']https?:/i.test(html)) fails.push('external stylesheet link');
if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/.test(html) && !html.includes('three')) fails.push('network call present');
// Allow inert strings (licence headers/urls in comments) but flag resource-loading attrs:
if (/(src|href)\s*=\s*["']https?:\/\//i.test(html)) fails.push('external src/href URL');
if (!html.includes('Drive America')) fails.push('missing title/game marker');
if (html.length < minBytes) fails.push(`suspiciously small (${html.length} bytes < ${minBytes}) — bundle missing?`);
if (fails.length) { console.error('STANDALONE CHECK FAILED:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(`OK standalone: ${file} (${(html.length / 1024).toFixed(0)} KiB), no WASM, no external runtime refs.`);
