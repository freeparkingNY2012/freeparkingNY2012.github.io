// Dev-only, read-only WebHID research probe for Issue #45.
// This is not imported by the game. It never requests a device and never
// sends an output or feature report. With ?run=1 it only calls getDevices()
// to inspect devices already granted to this origin, then reports metadata.
// Torque FFB is not implemented or inferred from HID report metadata.

export function probeRequested(search = '') {
  try { return new URLSearchParams(search).get('run') === '1'; }
  catch { return false; }
}

const text = (value, max = 120) => typeof value === 'string' ? value.slice(0, max) : '';
const int = (value) => Number.isInteger(value) && value >= 0 ? value : null;
const reportIds = (reports) => {
  if (!Array.isArray(reports)) return [];
  return [...new Set(reports.map((r) => int(r && r.reportId)).filter((id) => id !== null))].slice(0, 64);
};

function cleanCollection(collection, depth = 0, budget = { count: 0 }) {
  if (budget.count >= 128) return null;
  budget.count++;
  const c = collection && typeof collection === 'object' ? collection : {};
  const out = {
    usagePage: int(c.usagePage), usage: int(c.usage), type: text(c.type, 40),
    outputReportIds: reportIds(c.outputReports),
    featureReportIds: reportIds(c.featureReports),
  };
  if (depth < 4 && Array.isArray(c.collections)) {
    const children = c.collections.slice(0, 8)
      .map((child) => cleanCollection(child, depth + 1, budget))
      .filter(Boolean);
    if (children.length) out.collections = children;
  }
  return out;
}

export function summarizeHidDevices(devices) {
  if (!Array.isArray(devices)) return [];
  return devices.slice(0, 16).map((device) => {
    const d = device && typeof device === 'object' ? device : {};
    const collections = Array.isArray(d.collections)
      ? d.collections.slice(0, 32).map((collection) => cleanCollection(collection)).filter(Boolean)
      : [];
    return {
      vendorId: int(d.vendorId), productId: int(d.productId), productName: text(d.productName),
      collections,
    };
  });
}

function element(id) {
  return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

function showReport(result) {
  const status = element('hid-probe-status');
  const output = element('hid-probe-report');
  if (status) {
    status.textContent = result.status === 'ok'
      ? 'Read-only HID metadata report complete; no torque command was sent.'
      : result.status === 'unsupported'
        ? 'WebHID is unavailable or the context is not secure; the game remains rumble-only.'
        : result.status === 'error'
          ? 'HID inspection failed cleanly; no output or feature report was sent.'
          : result.status === 'disabled'
            ? String(result.reason || 'Probe disabled.')
            : 'Inspecting already-granted HID devices…';
  }
  if (output) output.textContent = JSON.stringify(result, null, 2);
}

export async function runWebHIDProbe() {
  const result = {
    status: 'running',
    secureContext: typeof window === 'undefined' ? null : window.isSecureContext === true,
    torqueFfb: 'not-assessed',
    note: 'Read-only metadata inspection; no device picker and no output/feature report.',
  };
  try {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (result.secureContext === false) {
      result.status = 'unsupported';
      result.reason = 'WebHID requires a secure context';
      return result;
    }
    if (!nav || !nav.hid) {
      result.status = 'unsupported';
      result.reason = 'navigator.hid is unavailable';
      return result;
    }
    if (typeof nav.hid.getDevices !== 'function') throw new Error('getDevices is unavailable');
    // Deliberately no requestDevice/open/sendReport/sendFeatureReport call:
    // this probe only reads devices already granted to the origin.
    const devices = await nav.hid.getDevices();
    result.devices = summarizeHidDevices(devices);
    result.deviceCount = result.devices.length;
    result.status = 'ok';
    return result;
  } catch (error) {
    result.status = 'error';
    result.error = error && error.message ? String(error.message) : String(error);
    return result;
  } finally {
    showReport(result);
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (probeRequested(window.location.search)) runWebHIDProbe();
  else showReport({ status: 'disabled', reason: 'Open with ?run=1 to inspect already-granted HID devices. No torque command will be sent.' });
}
