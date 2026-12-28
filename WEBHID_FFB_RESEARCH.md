# WebHID torque force-feedback research

**Issue / task:** #45 / 12.1.1.1
**Requirements:** INP, PHY
**Research date:** 2026-12-28
**Evidence available:** public API/specification documentation; no wheel hardware,
real browser, or device reports in the Node sandbox

## Decision

**Conditional go for a device-specific research prototype; no-go for a universal
or shipping torque-FFB adapter now.**

The standard Gamepad API supplies normalized input and optional vibration
effects. Its haptic effect types are `dual-rumble` and `trigger-rumble`; it does
not expose a continuous steering-column torque command. The existing rumble
adapter therefore remains explicitly rumble, never torque FFB (ADR-008).

WebHID can send device-defined output and feature reports, but it does not define
a universal steering-wheel torque protocol. A compatible device must expose a
known-safe protocol and actual hardware must confirm the effect. Until then,
there is no honest generic `navigator.hid` FFB implementation to ship.

This research adds documentation only. It does not add WebHID code, claim a
particular wheel's compatibility, or change the gamepad fallback.

## Platform and permission evidence

- **Standard Gamepad haptics:** the W3C Gamepad Working Draft defines haptic
  output controls and the two rumble effect types. `playEffect()` is optional,
  can reject unsupported requests, and replaces an ongoing effect. It is not a
  torque interface ([W3C Gamepad](https://www.w3.org/TR/gamepad/);
  [MDN playEffect](https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect)).
- **WebHID transport:** `HIDDevice.collections` describes report formats;
  `sendReport()` sends output reports and `sendFeatureReport()` sends feature
  reports. A device may contain multiple `HIDDevice` objects. These are raw
  report APIs, not torque-effect abstractions
  ([MDN HIDDevice](https://developer.mozilla.org/en-US/docs/Web/API/HIDDevice);
  [MDN sendReport](https://developer.mozilla.org/en-US/docs/Web/API/HIDDevice/sendReport)).
- **Access:** `requestDevice()` presents a device chooser and requires transient
  user activation. The WebHID APIs are secure-context only.
  ([MDN requestDevice](https://developer.mozilla.org/en-US/docs/Web/API/HID/requestDevice)).
- **Availability:** the MDN compatibility data fetched for this research lists
  Chrome 89+, with Edge and Opera mirroring Chromium, and no Firefox, Safari, or
  Android support for the inspected `HID` API entries. This is documentation,
  not a runtime test of the current user's browser.
  ([MDN BCD `api/HID.json`](https://github.com/mdn/browser-compat-data/blob/main/api/HID.json)).
- **Device-specific risk:** the WHATWG WebHID specification warns that invalid
  device commands can damage peripherals and that access requires explicit user
  consent. It also describes report descriptors as the source of device
  capabilities ([WHATWG WebHID §3](https://hid.spec.whatwg.org/#security-and-privacy-considerations)).

## Device-class assessment

| Device / route | Assessment |
|---|---|
| Standard gamepad rumble | Already supported through the optional Gamepad vibration actuator where the browser and hardware permit. Keep this distinct from FFB. |
| HID USB-PID-compatible wheel base | Potentially promising, but only if the granted device's report descriptors and documented effect commands are validated. Descriptor presence alone is not hardware proof. |
| Vendor-specific wheel base | Possible only with a reviewed model/revision-specific protocol. Report layout, initialization, and effect commands may differ; never infer or guess bytes. |
| Wheel requiring vendor USB control transfers or OS-driver setup | Not generally solvable by WebHID report writes alone. Use a native/desktop adapter or leave unsupported. |
| Firefox, Safari, Android, or a non-secure origin | No WebHID path under the fetched compatibility data. Use the existing input/rumble fallback where available. |

A physical wheel can also be exposed through the OS as a non-standard Gamepad.
That may provide steering input but does not imply that WebHID can claim the same
device or torque output. OS-driver coexistence and interface ownership need an
actual-device test.

## Safety requirements for any future prototype

1. **Opt-in only:** require a deliberate Connect/Test action and a granted device
   chooser. Use narrow, reviewed filters rather than requesting every HID device.
2. **Descriptor before command:** record VID/PID, product name, collections,
   report IDs, usages, and relevant output/feature items. Refuse unknown or
   partially understood protocols instead of sending guessed commands.
3. **Bounded output:** validate finite normalized values, clamp torque to a low
   reviewed range, and keep a single serialized writer with stale-update
   coalescing. Do not write firmware/configuration reports without a separately
   validated procedure.
4. **Fail to zero:** command zero on stop, pause, hidden document, write error,
   disconnect, and loss of control. Use a short stale-update watchdog; page
   unload cleanup is best-effort, not a guarantee.
5. **Explicit lifecycle:** support stop, close, reconnect, and permission revocation
   without leaving a force applied. Handle `NotAllowedError` and other rejected
   promises without creating an unhandled rejection.
6. **Avoid input-channel conflicts:** define whether the OS/Gamepad API or WebHID
   owns a given interface before opening it.
7. **Physics-driven feedback:** derive feedback from the fixed-step vehicle model,
   not render FPS. A future signal needs a reviewed mapping for self-aligning
   torque, grip/surface effects, and impacts; this research does not invent those
   mappings.

## Required hardware evidence before implementation

For one exact wheel-base and wheel model/revision, record:

- manufacturer, model/revision, firmware version, connection mode, and OS;
- browser and version, secure origin, WebHID presence, chooser grant, and open
  result;
- descriptor/interface evidence and the documented report command used;
- low-strength constant-force direction and stop behavior observed by the tester;
- disconnect, pause, hidden-tab, rejected-write, stale-update, and reconnect
  behavior, including confirmation that output reaches zero;
- whether simultaneous Gamepad input works and which interface owns the device;
- any OS driver or vendor utility required.

A successful steer/pedal report is not evidence of FFB. A rejected or successful
JavaScript write is not proof of physical torque either.

## Go/no-go gate

**Go** only for a specific prototype when all of the following are true:
supported secure-context WebHID browser, explicit permission, a known-safe
model/protocol, bounded and serialized commands, fail-to-zero lifecycle, and
observed low-strength hardware behavior.

**Otherwise: no-go.** Retain the existing rumble adapter with its honest label;
do not call it FFB. A native peripheral adapter is a separate architecture task,
not a hidden fallback in this single-file browser deliverable.

## Sources consulted

- WHATWG, [WebHID Standard](https://hid.spec.whatwg.org/), especially security
  and report-descriptor sections, accessed 2026-12-28.
- W3C, [Gamepad Working Draft, 19 November 2026](https://www.w3.org/TR/gamepad/),
  accessed 2026-12-28.
- MDN, [WebHID API](https://developer.mozilla.org/en-US/docs/Web/API/WebHID_API),
  [HIDDevice](https://developer.mozilla.org/en-US/docs/Web/API/HIDDevice),
  [requestDevice](https://developer.mozilla.org/en-US/docs/Web/API/HID/requestDevice),
  [sendReport](https://developer.mozilla.org/en-US/docs/Web/API/HIDDevice/sendReport),
  and [GamepadHapticActuator.playEffect](https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect),
  accessed 2026-12-28.
- MDN browser-compat-data, [`api/HID.json`](https://github.com/mdn/browser-compat-data/blob/main/api/HID.json),
  accessed 2026-12-28.
