#!/usr/bin/env node
// Bundles src/ into one self-contained HTML file: dist/drive-america.html.
// Zero dependencies. Inlines CSS and JS; no external references are emitted.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');
const OUT_DIR = path.join(ROOT, 'dist');
const OUT = path.join(OUT_DIR, 'drive-america.html');

function read(p) { return fs.readFileSync(path.join(SRC, p), 'utf8'); }

function build() {
  const shell = read('shell.html');
  const css = read('style.css');
  const js = read('main.js');
  // Guard: inline payloads must not terminate their containing tags.
  if (/<\/style/i.test(css)) throw new Error('style.css contains </style');
  if (/<\/script/i.test(js)) throw new Error('main.js contains </script');
  let html = shell.replace('/*__STYLE__*/', () => css);
  html = html.replace('/*__SCRIPT__*/', () => js);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log(`Built ${path.relative(ROOT, OUT)} (${Buffer.byteLength(html)} bytes)`);
}

build();
