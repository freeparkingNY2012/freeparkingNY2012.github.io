// Drive America — weather and time-of-day state (task 2.4.4.1).
// Weather states (clear, rain, fog, snow) with intensity parameters and a
// day/night clock. Deterministic initial state from the seed. Pure; DOM-free.
DA.weather = (function () {
  "use strict";

  const STATES = ["clear", "rain", "fog", "snow"];

  class Weather {
    constructor(seed, initialTime) {
      this.seed = (seed >>> 0) || 1;
      this.state = "clear";
      this.intensity = 0; // 0..1
      this.time = initialTime === undefined ? 8 * 3600 : initialTime; // seconds of day
      this.wind = { speed: 0, direction: 0 }; // direction in radians
      this.temperature = 20; // celsius-ish
      this._rng = DA.rng.stream(this.seed, "weather");
      this._applySeed();
    }

    _applySeed() {
      const next = this._rng.next() % STATES.length;
      this.state = STATES[next];
      this.intensity = this.state === "clear" ? 0 : 0.3 + this._rng.nextFloat() * 0.7;
      this.wind.speed = this._rng.range(0, 12);
      this.wind.direction = this._rng.nextFloat() * Math.PI * 2;
      this.temperature = this._rng.range(-5, 30);
    }

    // Advance the clock by elapsed seconds; weather changes deterministically
    // from the seeded stream when a transition is due.
    advance(elapsedSeconds, transitionInterval) {
      const interval = transitionInterval || 120;
      this.time = (this.time + elapsedSeconds) % 86400;
      if (elapsedSeconds >= interval) {
        const next = this._rng.next() % STATES.length;
        if (next !== STATES.indexOf(this.state)) {
          this.state = STATES[next];
          this.intensity = this.state === "clear" ? 0 : 0.3 + this._rng.nextFloat() * 0.7;
        }
        this.wind.speed = this._rng.range(0, 12);
        this.wind.direction = this._rng.nextFloat() * Math.PI * 2;
        this.temperature = this._rng.range(-5, 30);
      }
    }

    // Day/night factor: 0 = night, 1 = full day.
    dayFactor() {
      const t = this.time / 86400;
      // Sun up roughly 0.25..0.75 of the day.
      const s = DA.math.util.smoothstep(0.25, 0.32, t) * (1 - DA.math.util.smoothstep(0.68, 0.75, t));
      return s;
    }

    isPrecipitating() {
      return this.state === "rain" || this.state === "snow";
    }

    surfaceWetness() {
      // Wetness ramps with precipitation intensity and decays otherwise.
      if (this.isPrecipitating()) return Math.min(1, this.intensity);
      return Math.max(0, this.intensity * 0.5);
    }

    static get STATES() { return STATES; }
  }

  function create(seed, initialTime) {
    return new Weather(seed, initialTime);
  }

  return { Weather, STATES, create };
})();
