import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const result = await build({
  entryPoints: [path.join(rootDir, 'src/main.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  write: false,
  legalComments: 'none',
  logLevel: 'warning',
});

if (!result.outputFiles?.length) throw new Error('esbuild produced no output');
let bundledJs = result.outputFiles[0].text;
// Prevent an inline script from being terminated by a string in the bundle.
bundledJs = bundledJs.split('</script').join('<\\/script');

const css = fs.readFileSync(path.join(rootDir, 'src/ui/styles.css'), 'utf8');
const template = fs.readFileSync(path.join(rootDir, 'index.template.html'), 'utf8');
if (!template.includes('/*__CSS__*/') || !template.includes('/*__BUNDLE__*/')) {
  throw new Error('index.template.html is missing a build placeholder');
}
const html = template
  .replace('/*__CSS__*/', () => css)
  .replace('/*__BUNDLE__*/', () => bundledJs);

const distDir = path.join(rootDir, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const distPath = path.join(distDir, 'drive-america.html');
const indexPath = path.join(rootDir, 'index.html');
fs.writeFileSync(distPath, html, 'utf8');
fs.writeFileSync(indexPath, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built standalone artifact: dist/drive-america.html and index.html (${kb} KB)`);
