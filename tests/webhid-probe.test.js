import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { probeRequested, summarizeHidDevices } from '../tools/webhid-probe.js';

test('WebHID research probe is opt-in and read-only by construction', () => {
  assert.equal(probeRequested('?run=1'), true);
  for (const search of ['', '?run=0', '?run=true', '?other=1', null]) assert.equal(probeRequested(search), false);
  const source = readFileSync(new URL('../tools/webhid-probe.js', import.meta.url), 'utf8');
  for (const forbidden of ['.requestDevice(', '.sendReport(', '.sendFeatureReport(', '.receiveFeatureReport(', '.open(']) {
    assert.ok(!source.includes(forbidden), `probe must not call ${forbidden}`);
  }
  assert.match(source, /nav\.hid\.getDevices\(\)/);
});

test('WebHID metadata summaries include nested report IDs but exclude raw data and methods', () => {
  const fakeDevice = {
    vendorId: 0x1234, productId: 0x5678, productName: 'Example wheel',
    collections: [{
      usagePage: 1, usage: 2, type: 'Application',
      outputReports: [{ reportId: 0 }, { reportId: 7 }, { reportId: 7 }],
      featureReports: [{ reportId: 9 }],
      collections: [{ usagePage: 3, outputReports: [{ reportId: 11 }], data: new Uint8Array([1, 2, 3]) }],
    }],
    sendReport() {},
  };
  const [clean] = summarizeHidDevices([fakeDevice]);
  assert.equal(clean.vendorId, 0x1234);
  assert.equal(clean.productId, 0x5678);
  assert.deepEqual(clean.collections[0].outputReportIds, [0, 7]);
  assert.deepEqual(clean.collections[0].featureReportIds, [9]);
  assert.deepEqual(clean.collections[0].collections[0].outputReportIds, [11]);
  const serialized = JSON.stringify(clean);
  assert.ok(!serialized.includes('sendReport'));
  assert.ok(!serialized.includes('Uint8Array'));
  assert.deepEqual(summarizeHidDevices(null), []);
});

test('WebHID probe reports unsupported cleanly without a browser HID API', async () => {
  const { runWebHIDProbe } = await import('../tools/webhid-probe.js');
  const result = await runWebHIDProbe();
  assert.equal(result.status, 'unsupported');
  assert.equal(result.torqueFfb, 'not-assessed');
  assert.ok(result.reason);
});
