# Drive America — Next Task (exact, claimable cold)

## 4.2.2.1 — Suspension travel/damping remainder (issue #10, partially claimed)
- **Status:** partial landing in v0.1.2 (load transfer); remainder open.
  NOTE: #10 already carries status:claimed from an earlier session — read
  its comment thread before claiming the remainder to avoid collision.
- **Objective:** replace the visual lean proxy with a suspension travel /
  damping model feeding wheel vertical motion + body pitch/roll.
- **Acceptance:** per-wheel travel state in physics (pure, tested);
  renderer consumes it; chase/hood framing unchanged otherwise.
- **Validation:** `npm test && npm run build && npm run check`.

## 7.1.1.1 — UI presets fully realized (issue #261, critical, unclaimed)
- Six configurable HUD presets (Driving/Casual/Light Racing/Competitive
  Racing/Performance Monitoring/Debugging) per SPEC §9. Claim via #261.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 3.2.2.1
#10 suspension travel remainder (4.2.2.1) · #11/#32 interchanges ·
#12 post-processing probe · #28 framerate soak test · #25 WebGPU probe ·
#45 WebHID FFB research · #38 manufacturer-spec validation · key remapping
+ per-device profiles (7.3 backlog). Reconcile duplicates (#19-#95).
