import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractInlineScript, measureArtifact } from '../tools/measure-bundle.mjs';

test('bundle measurement reads the real inline script and reports byte/gzip sizes', () => {
  const html = '<!doctype html><html><script>abc</script></html>';
  assert.equal(extractInlineScript(html), 'abc');
  const measured = measureArtifact(html);
  assert.equal(measured.htmlBytes, Buffer.byteLength(html));
  assert.equal(measured.inlineJsBytes, 3);
  assert.ok(measured.htmlGzipBytes > 0);
  assert.ok(measured.inlineJsGzipBytes > 0);
  assert.doesNotThrow(() => JSON.stringify(measured));
});

test('bundle measurement rejects artifacts without an inline script', () => {
  assert.throws(() => extractInlineScript('<html><body>no script</body></html>'), /inline/);
  assert.throws(() => measureArtifact('<html></html>'), /inline/);
});
