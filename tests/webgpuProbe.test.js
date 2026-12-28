import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const probe = readFileSync(new URL('../probe/webgpu.html', import.meta.url), 'utf8');
const adr = readFileSync(new URL('../DECISIONS.md', import.meta.url), 'utf8');

test('WebGPU probe page is self-contained and guarded', () => {
  assert.match(probe, /navigator\.gpu/);
  assert.match(probe, /requestAdapter/);
  assert.match(probe, /unsupported/i); // clean unsupported path documented/reported
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(probe), 'no external runtime refs');
  assert.ok(!/cdn\./i.test(probe));
});

test('ADR-009 records WebGPU as probe-only with webgl2 baseline and no fabricated numbers', () => {
  assert.match(adr, /ADR-009/);
  assert.match(adr, /WebGL2/);
  assert.match(adr, /no runtime numbers are claimed|NONE yet/i);
});
