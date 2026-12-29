import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const root = process.cwd();
const outDir = path.join(root, 'dist');
const outFile = path.join(outDir, 'drive-america.html');
const cssFile = path.join(root, 'src', 'ui', 'styles.css');

fs.mkdirSync(outDir, { recursive: true });

const result = await esbuild.build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  write: false,
  platform: 'browser',
  logLevel: 'info',
});

const jsCode = result.outputFiles[0].text;
const cssCode = fs.existsSync(cssFile) ? fs.readFileSync(cssFile, 'utf8') : '';

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <title>Drive America</title>
  <style>${cssCode}</style>
</head>
<body>
  <div id="app"></div>
  <script>${jsCode.replaceAll('</script>', '<\\/script>')}</script>
</body>
</html>
`;

fs.writeFileSync(outFile, html, 'utf8');
const bytes = Buffer.byteLength(html, 'utf8');
console.log(`Built ${path.relative(root, outFile)} (${(bytes / 1024).toFixed(1)} KB)`);
