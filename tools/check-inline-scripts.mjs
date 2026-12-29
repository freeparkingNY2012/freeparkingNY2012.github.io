// Inline-script syntax gate: parse every <script> block that carries no `src`
// in the given HTML file with vm.Script (compile-only, never executed).
// Exits 1 with the offending script index on the first syntax error.
// Limits (by design): this proves the file parses, NOT that it runs. No DOM,
// WebGL2, audio, gameplay, or network behavior is exercised.
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(root, process.argv[2] || 'index.html');
if (!existsSync(file)) { console.error('FAIL: missing', file); process.exit(1); }
const html = readFileSync(file, 'utf8');

const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let match, index = 0;
const scripts = [];
while ((match = re.exec(html)) !== null) {
  index += 1;
  const attrs = match[1];
  if (/\bsrc\s*=/.test(attrs)) continue; // inline only; external refs are the standalone gate's job
  if (/type\s*=\s*["']?(application\/json|application\/ld\+json|importmap|text\/template)/i.test(attrs)) continue; // data, not JS
  if (/type\s*=\s*["']?module/i.test(attrs)) {
    // Not parseable as a classic script; report rather than silently pass.
    console.error(`FAIL: script #${index} in ${file} is type=module; this gate only parses classic scripts.`);
    process.exit(1);
  }
  scripts.push({ index, code: match[2] });
}
if (scripts.length === 0) {
  console.error(`FAIL: no inline <script> blocks found in ${file}`);
  process.exit(1);
}
for (const { index, code } of scripts) {
  try {
    // Compile only — the script body never runs.
    new vm.Script(code, { filename: `${file}#inline-${index}`, displayErrors: true });
  } catch (error) {
    console.error(`FAIL: inline <script> #${index} in ${file} does not parse:\n  ${error.message}`);
    process.exit(1);
  }
}
console.log(`OK inline scripts: ${file} (${scripts.length} inline script block(s) parse as classic JS; compile-only, not executed).`);
