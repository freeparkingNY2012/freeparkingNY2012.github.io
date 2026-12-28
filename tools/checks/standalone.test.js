#!/usr/bin/env node
// Self-tests for standalone.js: confirms the checker rejects bad fixtures.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const CHECK = path.join(__dirname, 'standalone.js');
const cases = {
  good: '<html><style>body{}</style><script>var x=1;</script></html>',
  extScript: '<html><style>a{}</style><script src="https://cdn.example/x.js"></script><script>1</script></html>',
  wasm: '<html><style>a{}</style><script>WebAssembly.instantiate(b)</script></html>',
  cssImport: '<html><style>@import url(x.css);</style><script>1</script></html>',
  fetch: '<html><style>a{}</style><script>fetch("/api")</script></html>',
};
const expectPass = new Set(['good']);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'standalone-'));
let bad = 0;
for (const [name, body] of Object.entries(cases)) {
  const f = path.join(dir, name + '.html');
  fs.writeFileSync(f, body);
  let ok = true;
  try { execFileSync(process.execPath, [CHECK, f], { stdio: 'pipe' }); } catch (e) { ok = false; }
  const want = expectPass.has(name);
  if (ok !== want) { bad++; console.error(`FAIL self-test '${name}': expected ${want ? 'pass' : 'fail'}`); }
  else console.log(`ok  self-test '${name}' (${want ? 'pass' : 'fail'} as expected)`);
}
if (bad) process.exit(1);
console.log('PASS standalone checker self-tests.');
