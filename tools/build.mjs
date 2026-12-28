#!/usr/bin/env node
// Bundle src/ into ONE self-contained HTML file (MASTER §3.1):
//   dist/drive-america.html  (release artifact)
//   index.html               (identical copy served by GitHub Pages from repo root)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const result = await build({
  entryPoints: [join(root, 'src/js/main.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  legalComments: 'none',
  write: false,
  logLevel: 'warning',
});
const js = result.outputFiles[0].text;
if (js.includes('</script')) {
  throw new Error('Bundled JS contains a closing script tag sequence — refusing to emit broken HTML.');
}

const template = readFileSync(join(root, 'src/template.html'), 'utf8');
const css = readFileSync(join(root, 'src/css/styles.css'), 'utf8');
if (!template.includes('/*__CSS__*/') || !template.includes('/*__JS__*/')) {
  throw new Error('src/template.html is missing the /*__CSS__*/ or /*__JS__*/ placeholder.');
}
const html = template.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/drive-america.html'), html);
writeFileSync(join(root, 'index.html'), html);
console.log(`Built dist/drive-america.html + index.html (${(html.length / 1024).toFixed(1)} KiB, JS ${(js.length / 1024).toFixed(1)} KiB)`);
