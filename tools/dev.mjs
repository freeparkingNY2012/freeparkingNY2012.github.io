// Dev/static server: builds once, then serves the repo root on 0.0.0.0:8080
// so the single-file game at /index.html can be previewed. No deps.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
try { execFileSync('node', [resolve(root, 'tools/build.mjs')], { stdio: 'inherit' }); }
catch (e) { console.error('build failed, serving stale files:', e.message); }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8' };
const DENY = ['node_modules', '.git'];
const server = createServer((req, res) => {
  try {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (urlPath === '/') urlPath = '/index.html';
    const parts = urlPath.split('/').filter(Boolean);
    if (parts.some(p => DENY.includes(p))) { res.writeHead(403); return res.end('forbidden'); }
    const file = join(root, urlPath);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(readFileSync(file));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
server.listen(8080, '0.0.0.0', () => console.log('Drive America dev server: http://0.0.0.0:8080/ (serves repo root: index.html = hand-authored game; three.js build at /dist/drive-america.html)'));
