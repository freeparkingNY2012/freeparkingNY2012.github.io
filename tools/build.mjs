// Build the single-file deliverable: esbuild bundle (three inline) injected
// into index.template.html -> dist/drive-america.html.
// NOTE: root ./index.html is NOT generated here. It is the hand-authored
// single-file game (see CURRENT_STATE.md); build/verify must not overwrite it.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const result = await build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true, format: 'iife', platform: 'browser',
  target: ['es2020'], minify: true, write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
});
if (!result.outputFiles?.length) throw new Error('esbuild produced no output');
let js = result.outputFiles[0].text;
// Safety: a "</script>" sequence inside the bundle would break the inline tag.
js = js.split('</script>').join('<\\/script>');
const template = readFileSync(resolve(root, 'index.template.html'), 'utf8');
if (!template.includes('/*__BUNDLE__*/')) throw new Error('template missing bundle placeholder');
const html = template.replace('/*__BUNDLE__*/', () => js);
mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(resolve(root, 'dist/drive-america.html'), html);
console.log(`built dist/drive-america.html (${(html.length / 1024).toFixed(0)} KiB, gzip-uncompressed; no WASM, no external refs)`);
console.log('bundle js bytes:', result.outputFiles[0].text.length);
