// DRIVE AMERICA — tests/environment.test.mjs
// Tire, road, wind, and impact audio (SPEC §6.4.3.1, issue #320).
import { DA } from './_setup.mjs';

const ENV = DA.environment;

function mockAudioContext() {
  const gains = [];
  return {
    state: 'running',
    destination: { _dest: true },
    createGain() { const g = { gain: { value: 1 }, connect() {} }; gains.push(g); return g; },
    _gains: gains,
  };
}

export const tests = [
  ['Environment: tire noise follows speed', () => {
    const low = ENV.computeTireNoise(10, 'arterial');
    const high = ENV.computeTireNoise(50, 'arterial');
    if (!(low.gain < high.gain)) throw new Error('tire noise should rise with speed: ' + low.gain + ',' + high.gain);
  }],
  ['Environment: tire noise follows surface roughness', () => {
    const smooth = ENV.computeTireNoise(40, 'highway');
    const rough = ENV.computeTireNoise(40, 'gravel');
    if (!(rough.gain > smooth.gain)) throw new Error('rougher surface should produce more tire noise: ' + smooth.gain + ',' + rough.gain);
  }],
  ['Environment: tire noise is silent at rest', () => {
    const idle = ENV.computeTireNoise(0, 'arterial');
    if (idle.gain !== 0) throw new Error('tire noise should be 0 at rest: ' + idle.gain);
  }],
  ['Environment: wind follows weather state', () => {
    const clear = ENV.computeWind(20, 'clear');
    const storm = ENV.computeWind(20, 'storm');
    if (!(storm.gain > clear.gain)) throw new Error('storm should produce more wind than clear: ' + clear.gain + ',' + storm.gain);
    const windy = ENV.computeWind(20, 'windy');
    if (!(windy.gain > clear.gain)) throw new Error('windy should produce more wind than clear');
  }],
  ['Environment: impacts produce appropriate responses', () => {
    const light = ENV.computeImpact(5);
    const hard = ENV.computeImpact(25);
    if (!(hard.gain > light.gain)) throw new Error('harder impact should be louder: ' + light.gain + ',' + hard.gain);
    if (!(hard.pitch > light.pitch)) throw new Error('harder impact should be sharper (higher pitch)');
    const none = ENV.computeImpact(0);
    if (none.gain !== 0) throw new Error('no impact should be silent');
  }],
  ['Environment: weather audio follows the weather state', () => {
    const clear = ENV.computeWeatherAudio('clear');
    const storm = ENV.computeWeatherAudio('storm');
    if (!(storm.rain > clear.rain)) throw new Error('storm should have more rain than clear');
    if (!(storm.wind > clear.wind)) throw new Error('storm should have more wind ambience than clear');
  }],
  ['Environment: computeLevels combines all layers', () => {
    const levels = ENV.computeLevels({ speed: 40, surface: 'local', weather: 'rain', impacts: [{ speed: 20 }] });
    if (levels.tire.gain <= 0) throw new Error('tire level should be present');
    if (levels.wind.gain <= 0) throw new Error('wind level should be present');
    if (levels.weather.weather !== 'rain') throw new Error('weather level should reflect rain');
    if (levels.impact.gain <= 0) throw new Error('impact level should reflect the impact');
  }],
  ['Environment: multiple impacts sum (capped)', () => {
    const one = ENV.computeLevels({ impacts: [{ speed: 15 }] });
    const two = ENV.computeLevels({ impacts: [{ speed: 15 }, { speed: 15 }] });
    if (!(two.impact.gain >= one.impact.gain)) throw new Error('more impacts should increase impact gain');
    if (two.impact.gain > 1) throw new Error('impact gain should be capped at 1');
  }],
  ['Environment: createEnvironmentSound degrades gracefully without audio', () => {
    const sound = ENV.createEnvironmentSound(null);
    if (sound.start() !== false) throw new Error('start should fail without audio');
    const levels = sound.update({ speed: 40, surface: 'local', weather: 'storm' });
    if (levels.tire.gain <= 0) throw new Error('update should still compute levels without audio');
    if (sound.started !== false) throw new Error('should not be started');
    sound.stop();
  }],
  ['Environment: createEnvironmentSound drives gain nodes when audio is available', () => {
    const core = DA.audio.createAudioCore({ AudioContextCtor: mockAudioContext });
    core.start();
    const sound = ENV.createEnvironmentSound(core);
    if (sound.start() !== true) throw new Error('start should succeed with a context');
    const ctx = core.context;
    sound.update({ speed: 50, surface: 'gravel', weather: 'storm' });
    // the audio core creates master/music/sfx first, then the environment
    // sound creates tire/wind/impact — so the environment nodes are the last 3
    const n = ctx._gains.length;
    if (n < 6) throw new Error('expected 6 gain nodes (3 core + 3 environment)');
    const tire = ctx._gains[n - 3], wind = ctx._gains[n - 2], impact = ctx._gains[n - 1];
    if (tire.gain.value <= 0) throw new Error('tire gain node should be driven');
    if (wind.gain.value <= 0) throw new Error('wind gain node should be driven');
    sound.stop();
    if (tire.gain.value !== 0) throw new Error('stop should ramp tire gain to 0');
  }],
];
