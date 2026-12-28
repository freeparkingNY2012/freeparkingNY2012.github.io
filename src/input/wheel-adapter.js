// Modular WebHID steering wheel adapter interface.
// IMPORTANT: Standard Gamepad API does NOT provide true torque-based Force Feedback (FFB).
// Rumble vibration is distinct from steering torque. WebHID requires explicit user permission
// and device-specific HID report descriptors.

export function getWheelSupportStatus() {
  const hasWebHID = typeof navigator !== 'undefined' && 'hid' in navigator;
  return {
    webHIDAvailable: hasWebHID,
    torqueFFBUniversal: false,
    rumbleIsNotTorque: true,
    note: hasWebHID
      ? 'WebHID detected; user gesture required to grant device access for steering wheels.'
      : 'WebHID unavailable in this browser; falling back to standard Gamepad API (no true torque FFB).',
  };
}

export function createWheelAdapter() {
  let device = null;
  let connected = false;

  return {
    get connected() { return connected; },
    get status() { return getWheelSupportStatus(); },
    async requestDevice() {
      if (typeof navigator === 'undefined' || !('hid' in navigator)) {
        return { ok: false, reason: 'WebHID not supported' };
      }
      try {
        const devices = await navigator.hid.requestDevice({ filters: [] });
        if (devices && devices.length > 0) {
          device = devices[0];
          if (!device.opened) await device.open();
          connected = true;
          return { ok: true, productName: device.productName || 'HID Device' };
        }
        return { ok: false, reason: 'No device selected' };
      } catch (err) {
        return { ok: false, reason: String(err) };
      }
    },
    disconnect() {
      if (device && device.opened) {
        try { device.close(); } catch { /* ignore */ }
      }
      device = null;
      connected = false;
    },
  };
}
