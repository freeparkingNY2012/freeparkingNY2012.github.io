# Drive America — Next Task (exact, claimable cold)

## 7.4.2.1 — Spatial / interior-exterior audio mix
- **Requirements:** AUD-003 · **Phase:** 7 input & audio
- **Objective:** positional + camera-dependent audio in the shipped game:
  police/traffic sources spatialised by distance/direction, and an
  interior (hood cam, low-passed muffled) vs exterior (chase) engine mix.
- **Exact scope:**
  1. Pure mix helpers (distance gain/pan or StereoPanner gains, interior
     filter cue) in `src/audio.js`-adjacent pure code, unit-tested
     (monotonic falloff, centre pan at ahead, bounded gains).
  2. WebAudio: engine chain gains a biquad lowpass whose cutoff follows
     camera (hood = muffled interior, chase/cinematic = open); skid/wind
     noise gain follows `player.slip`/speed (already in physics state).
  3. Police light-bar/siren-adjacent cues are out of scope unless a
     siren synth already exists; document either way.
- **Non-goals:** HRTF/full 3D audio, licensed samples, music.
- **Dependencies:** GameAudio (shipped), camera setting (shipped).
- **Expected files:** `src/audio.js`, `src/main.js` (audio.update args),
  `tests/core.test.js`, docs.
- **Acceptance:** helper tests pass; hood vs chase mix difference is
  code-evident and measured where possible; combined `npm test` passes;
  build + standalone gate pass. Browser listen-check recorded honestly
  as owed under #1 when no browser is available.
- **Claim:** comment on the GitHub issue for this leaf with this session
  branch before starting (AGENT_PROTOCOL §3); swap `status:ready` ->
  `status:claimed`. Do not duplicate the cockpit mesh work in flight
  under #9 (branch arena/f03ee632) — that leaf is VEH-003/3.2.2.1.

### Blocked-on-browser queue (do not fake; run when a real browser exists)
#1 9.1.1.1 smoke → #2 chunk crossing → #14 feature sweep → #3 police loop →
#5 save/pause → #6 low-tier → #7 Pages in-browser confirmation → #4 devices.

### Other ready leaves after 7.4.2.1
#10 suspension travel remainder (4.2.2.1, claimed) · #11/#32 interchanges
(claimed) · #12 post-processing probe · #25 WebGPU probe · #45 WebHID FFB
research · #38 manufacturer-spec validation · key remapping + per-device
profiles (7.3 backlog). Reconcile duplicates (#19-#95, #243+ generated).
