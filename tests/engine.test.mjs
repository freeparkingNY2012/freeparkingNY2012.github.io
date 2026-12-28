// DRIVE AMERICA — tests/engine.test.mjs
// Engine sound synthesis (SPEC §6.4.2.1, issue #318).
import { DA } from './_setup.mjs';

const E = DA.engine;

// A richer mock AudioContext supporting the nodes the engine sound needs.
function mockAudioContext() {
  return {
    state: 'running',
    destination: { _dest: true },
    createGain() { return { gain: { value: 1 }, connect() {} }; },
    createBiquadFilter() { return { type: '', frequency: { value: 0 }, connect() {} }; },
    createOscillator() { return { type: '', frequency: { value: 0 }, start() {}, connect() {} }; },
  };
}

export const tests = [
  ['Engine: pitch follows RPM', () => {
    const idle = E.computeEngineParams(E.DEFAULTS.idleRpm, 0.5);
    const mid = E.computeEngineParams(E.DEFAULTS.maxRpm / 2, 0.5);
    const redline = E.computeEngineParams(E.DEFAULTS.maxRpm, 0.5);
    if (!(idle.pitch < mid.pitch && mid.pitch < redline.pitch)) throw new Error('pitch should rise with RPM: ' + idle.pitch + ',' + mid.pitch + ',' + redline.pitch);
    if (Math.abs(idle.pitch - E.DEFAULTS.idleFreq) > 1e-9) throw new Error('idle pitch should equal idleFreq');
    if (Math.abs(redline.pitch - E.DEFAULTS.redlineFreq) > 1e-9) throw new Error('redline pitch should equal redlineFreq');
  }],
  ['Engine: load changes tone characteristics', () => {
    const lowLoad = E.computeEngineParams(4000, 0.1);
    const highLoad = E.computeEngineParams(4000, 1.0);
    // higher load -> brighter filter and louder gain
    if (!(highLoad.filterFreq > lowLoad.filterFreq)) throw new Error('higher load should brighten the filter');
    if (!(highLoad.gain > lowLoad.gain)) throw new Error('higher load should increase gain');
    if (!(highLoad.intakeGain > lowLoad.intakeGain && highLoad.exhaustGain > lowLoad.exhaustGain)) throw new Error('layers should scale with load');
  }],
  ['Engine: sound stops cleanly at idle', () => {
    const zero = E.computeEngineParams(0, 1.0);
    const idle = E.computeEngineParams(E.DEFAULTS.idleRpm, 1.0);
    if (zero.gain !== 0) throw new Error('gain should be 0 at rpm 0: ' + zero.gain);
    if (idle.gain !== 0) throw new Error('gain should be 0 at idle rpm: ' + idle.gain);
    if (zero.intakeGain !== 0 || zero.exhaustGain !== 0) throw new Error('layers should be silent at idle');
    // just above idle the sound resumes
    const above = E.computeEngineParams(E.DEFAULTS.idleRpm + 100, 1.0);
    if (above.gain <= 0) throw new Error('sound should resume just above idle');
  }],
  ['Engine: RPM and throttle are clamped', () => {
    const over = E.computeEngineParams(E.DEFAULTS.maxRpm * 2, 5);
    if (over.pitch > E.DEFAULTS.redlineFreq) throw new Error('rpm should clamp to maxRpm');
    if (over.gain > E.DEFAULTS.maxGain) throw new Error('gain should clamp to maxGain');
  }],
  ['Engine: exhaust + intake layers sum to the total gain', () => {
    const p = E.computeEngineParams(5000, 0.8);
    if (Math.abs(p.intakeGain + p.exhaustGain - p.gain) > 1e-9) throw new Error('layers should sum to gain: ' + p.intakeGain + '+' + p.exhaustGain + ' vs ' + p.gain);
  }],
  ['Engine: createEngineSound degrades gracefully without audio', () => {
    const sound = E.createEngineSound(null);
    if (sound.start() !== false) throw new Error('start should fail without an audio core');
    const p = sound.update(5000, 0.8);
    if (p.pitch <= 0) throw new Error('update should still compute params without audio');
    if (sound.started !== false) throw new Error('should not be started');
    sound.stop(); // should not crash
  }],
  ['Engine: createEngineSound drives oscillators when audio is available', () => {
    const core = DA.audio.createAudioCore({ AudioContextCtor: mockAudioContext });
    core.start();
    const sound = E.createEngineSound(core);
    if (sound.start() !== true) throw new Error('start should succeed with a context');
    if (sound.started !== true) throw new Error('should be started');
    // capture the output gain node via the core's context (created first in start)
    // update applies pitch to the oscillator and gain to the output
    const p = sound.update(5000, 0.8);
    if (sound.getParams().pitch !== p.pitch) throw new Error('getParams should return the last computed params');
    sound.stop();
    if (sound.started !== false) throw new Error('stop should clear the started flag');
  }],
  ['Engine: update at idle silences the output gain', () => {
    const core = DA.audio.createAudioCore({ AudioContextCtor: mockAudioContext });
    core.start();
    const sound = E.createEngineSound(core);
    sound.start();
    sound.update(0, 1.0); // idle -> gain 0
    const p = sound.getParams();
    if (p.gain !== 0) throw new Error('idle update should produce zero gain');
  }],
];
