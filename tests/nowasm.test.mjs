/* Fails if any shipped artifact uses WebAssembly. */
import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const lower = html.toLowerCase();
let failures = 0;
const check = (name, bad) => {
  const found = lower.includes(bad.toLowerCase());
  console.log(`${found ? 'FAIL' : 'PASS'}  ${name}`);
  if (found) failures++;
};

check('no WebAssembly global', 'webassembly');
check('no .wasm references', '.wasm');
check('no wasm mime', 'application/wasm');
check('no emscripten runtime', 'emscripten');
check('no wasm module imports', 'wasm-module');
check('no go/rust wasm artifacts', '_wasm');

if (existsSync(new URL('../Drive America.wasm', import.meta.url))) {
  console.log('FAIL  stray .wasm file in repo root'); failures++;
} else {
  console.log('PASS  no stray .wasm in repo root');
}
process.exit(failures ? 1 : 0);
