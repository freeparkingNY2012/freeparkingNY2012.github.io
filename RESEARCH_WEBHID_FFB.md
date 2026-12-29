# WebHID Torque Force-Feedback Research (task 12.1.1.1, issue #45)

**Question:** Can the single-file, non-WASM, no-backend Drive America build deliver
torque-based steering-wheel force feedback in the browser?
**Short answer: no-go for shipping.** Rumble (Gamepad `vibrationActuator`) remains the
only honestly shippable feedback path, matching ADR-008. WebHID torque FFB is
possible for a narrow device set with strict engineering, but it is not one file of
game JS, it is not universal, and it is unsafe to ship untested.

**Status:** research complete (2026-12-28, from public sources). No code committed.
**Confidence:** High on API shape and limitations; Moderate on the device matrix
(vendor ecosystems shift; source reports below, dated Nov 2026).

## What the platform provides

- **Gamepad API (`navigator.getGamepads`)** — steering/pedals/buttons universally;
  rumble/vibration actuators only (incl. DualSense-class). **No torque FFB.**
- **WebHID (Chrome/Edge only, HTTPS or localhost, permission prompt)** — raw HID
  *reports* in/out. There is no high-level browser FFB API. Driving torque means
  speaking the wheel base's own HID protocol byte-pack by byte-pack.
  - No access to raw vendor USB control transfers: Thrustmaster start-up mode
    switches *cannot* be issued from the browser; the base must already be out of
    its start-up mode (OS-side driver did it).
  - On Windows, Chrome reconstructs report descriptors heuristically (single
    array usages share bit positions; unstable ordering) — multi-usage reports
    can arrive scrambled, which is why FFB drivers on Windows need dynamic
    descriptor parsing instead of hardcoded offsets.
- **Windows-only local bridge (DirectInput/WebSocket localhost)** — used by real
  projects as the catch-all fallback; **violates Drive America's one-file,
  no-backend constraint**. Out of scope.
- Firefox/Safari: Gamepad (steer/rumble) only; no WebHID FFB path today.

## What real projects shipped (evidence, all dated ~2026)

- **LibreCorsa** (docs, Nov 2026): browser FFB over WebHID for bases exposing
  **standard USB HID PID** reports (most direct-drive: MOZA, SimuCube, Simagic,
  Asetek, Cammus, VRS, OpenFFBoard; MOZA R9 V2 + PXN V99 user-reported working)
  and classic/HID++ Logitech protocols; Thrustmaster/Fanatec belt and Xbox
  G920/G923 closed or unsupported. They enforce: single serialized writer,
  2 ms pacing, latest-value coalescing, zero-on-stop, auto-zero when idle or
  tab closes. Explicitly: **"FF motors can deliver dangerous torque if left
  holding a force after a tab closes"** — safety controls are mandatory, and
  Windows array-usage scrambling requires descriptor-dynamic parsing.
  Source: https://docs.librecorsa.org/porting/wheels/ (+controls guide,
  https://librecorsa.com/guides/controls/, last checked 2026-11-28)
- **Open Grid Racing** (Nov 2026): WebHID path covers HID PID bases + classic
  Logitech (G25/G27/G29/DFGT, G923 PS-in-PC-mode); Thrustmaster/Fanatec belt
  wheels and Xbox G920/G923 **do not get FFB in-browser**; and their state is
  explicitly "untested on real hardware so far" (byte formats unit-tested only).
  Source: https://github.com/Danielcosta78/Open-Grid-Racing
- Community assessment: "steering-wheel force feedback (springs, constant
  force) has no web API" via Gamepad; delivered only through WebHID vendors'
  protocols.

## Implications for Drive America

1. Our physics can already produce a rack-torque-like signal (yaw moment,
   self-aligning torque proxy from slip/load state) — the blocker is transport,
   not math.
2. Shipping torque FFB in the single-file build would require: per-vendor HID
   protocol drivers (HID PID parser + Logitech classic + Thrustmaster beyond
   reach), a grant flow, motor-safety invariants, and physical wheel testing.
   None of that has been done, and none of it can be tested in this sandbox
   (no browser, no wheel). Shipping it untested would risk riders' safety.
3. The deliverable constraint (one non-WASM file, no backend) rules out the
   bridge approach entirely; WebHID path is conditional on Chrome/Edge + user
   permission + specific hardware.

## Recommendation

- **Keep ADR-008**: rumble-only FFB, labelled not-force-feedback. No gameplay
  path depends on torque FFB.
- **Do not build vendor FFB drivers now.** Revisit only if (a) a standard
  WebHID PID/FFB layer lands in the platform, or (b) a volunteer contributor
  with HID PID tooling and a test wheel volunteers; then follow the LibreCorsa
  safety invariants (single writer, 2 ms pace, idle auto-zero, zero-on-close)
  and keep it behind an explicit experimental flag with per-device allow-listing.
- Tracked as do-not-start; see NEXT_TASK / issue #45. If attempted later, the
  acceptance for that work is: protocol parser unit tests on captured report
  descriptors, idle/destroy zero-output tests, and a real-hardware report from
  at least one HID PID base.
