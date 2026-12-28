// Reproducible size measurement for Issue #27.
// Builds (unless --no-build) and measures the actual single-file artifact;
// no renderer or shipped source is changed by this tool.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function extractInlineScript(html) {
  const start = html.indexOf('<script>');
  const end = html.lastIndexOf('</script>');
  if (start < 0 || end < start) throw new Error('expected one inline <script> block');
  return html.slice(start + '<script>'.length, end);
}

export function measureArtifact(html) {
  const htmlBuffer = Buffer.from(html, 'utf8');
  const script = extractInlineScript(html);
  const scriptBuffer = Buffer.from(script, 'utf8');
  return {
    htmlBytes: htmlBuffer.length,
    htmlGzipBytes: gzipSync(htmlBuffer, { level: 9 }).length,
    inlineJsBytes: scriptBuffer.length,
    inlineJsGzipBytes: gzipSync(scriptBuffer, { level: 9 }).length,
  };
}

export async function main(argv = process.argv.slice(2)) {
  if (!argv.includes('--no-build')) {
    execFileSync(process.execPath, [resolve(root, 'tools/build.mjs')], { cwd: root, stdio: 'inherit' });
  }
  const artifactPath = resolve(root, 'dist/drive-america.html');
  const pagesPath = resolve(root, 'index.html');
  const html = readFileSync(artifactPath, 'utf8');
  const pagesHtml = readFileSync(pagesPath, 'utf8');
  if (pagesHtml !== html) throw new Error('index.html differs from dist/drive-america.html');
  const report = {
    artifact: 'dist/drive-america.html',
    pagesArtifactMatches: true,
    ...measureArtifact(html),
  };
  if (argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Artifact: ${report.artifact} (index.html matches)`);
    console.log(`HTML: ${report.htmlBytes} bytes (${(report.htmlBytes / 1024).toFixed(1)} KiB); gzip ${report.htmlGzipBytes} bytes`);
    console.log(`Inline JS: ${report.inlineJsBytes} bytes (${(report.inlineJsBytes / 1024).toFixed(1)} KiB); gzip ${report.inlineJsGzipBytes} bytes`);
  }
  return report;
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) await main();
