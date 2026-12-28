#!/usr/bin/env node
/**
 * Drive America artifact validator.
 *
 * Verifies the built standalone HTML is self-contained and free of
 * prohibited runtime dependencies (SYS-0001..SYS-0003, SYS-0002):
 *   - no remote references (script src, link href, @import, url(http...),
 *     src="http...", fetch/XHR/dynamic-import to the network)
 *   - no WebAssembly (WebAssembly API, .wasm references)
 *   - the game boot entry is present
 *
 * Usage:
 *   node tools/validate_artifact.js            validate dist/drive-america.html
 *   node tools/validate_artifact.js --self-test verify the validator itself
 *                                             detects injected violations
 */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ARTIFACT = path.join(ROOT, "dist", "drive-america.html");

const PROHIBITED_PATTERNS = [
  { name: "external script tag", re: /<script[^>]+\bsrc\s*=/i },
  { name: "external stylesheet link", re: /<link[^>]+\bhref\s*=/i },
  { name: "css @import", re: /@import/i },
  { name: "css remote url()", re: /url\(\s*["']?https?:\/\//i },
  { name: "remote src attribute", re: /\bsrc\s*=\s*["']https?:\/\//i },
  { name: "remote href attribute", re: /\bhref\s*=\s*["']https?:\/\//i },
  { name: "remote protocol-relative reference", re: /(?:src|href)\s*=\s*["']\/\//i },
  { name: "fetch() network call", re: /\bfetch\s*\(/ },
  { name: "XMLHttpRequest network call", re: /\bXMLHttpRequest\b/ },
  { name: "dynamic import", re: /\bimport\s*\(/ },
  { name: "WebAssembly API", re: /\bWebAssembly\b/ },
  { name: ".wasm reference", re: /\.wasm\b/i },
];

const REQUIRED_PATTERNS = [
  { name: "HTML document", re: /<!DOCTYPE html>/i },
  { name: "game boot entry", re: /DA\.boot\s*=/ },
  { name: "inlined script bundle", re: /DA\.math/ },
];

function validateFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { ok: false, violations: ["artifact file does not exist: " + filePath] };
  }
  const content = fs.readFileSync(filePath, "utf8");
  const violations = [];
  for (const p of PROHIBITED_PATTERNS) {
    if (p.re.test(content)) violations.push("prohibited: " + p.name);
  }
  const missing = [];
  for (const p of REQUIRED_PATTERNS) {
    if (!p.re.test(content)) missing.push("missing: " + p.name);
  }
  const ok = violations.length === 0 && missing.length === 0;
  return { ok, violations: violations.concat(missing), size: content.length };
}

function selfTest() {
  const tmp = path.join(ROOT, "dist", ".validator-selftest.html");
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  const base =
    '<!DOCTYPE html><html><head><style>.a{background:url("https://evil.test/x.png")}</style></head>' +
    '<body><script src="https://evil.test/game.js"></script><script>var x = WebAssembly.compile(new Uint8Array());fetch("https://evil.test");</script></body></html>';
  fs.writeFileSync(tmp, base, "utf8");
  const bad = validateFile(tmp);
  fs.unlinkSync(tmp);

  const good =
    '<!DOCTYPE html><html><head></head><body><script>DA.boot = function(){}; DA.math = {};</script></body></html>';
  const tmpGood = path.join(ROOT, "dist", ".validator-selftest-good.html");
  fs.writeFileSync(tmpGood, good, "utf8");
  const goodRes = validateFile(tmpGood);
  fs.unlinkSync(tmpGood);

  const pass = !bad.ok && goodRes.ok;
  console.log(pass
    ? "self-test OK: injected violations detected; clean file accepted."
    : "self-test FAILED: bad=" + JSON.stringify(bad) + " good=" + JSON.stringify(goodRes));
  return pass;
}

function main() {
  if (process.argv.includes("--self-test")) {
    process.exit(selfTest() ? 0 : 1);
  }
  const res = validateFile(ARTIFACT);
  if (res.ok) {
    console.log(`Artifact OK: ${path.relative(ROOT, ARTIFACT)} (${(res.size / 1024).toFixed(1)} KB) — self-contained, no WASM, no remote dependencies.`);
    process.exit(0);
  }
  console.error(`Artifact INVALID: ${path.relative(ROOT, ARTIFACT)}`);
  res.violations.forEach((v) => console.error("  - " + v));
  process.exit(1);
}

main();
