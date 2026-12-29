// Drive America — weather and time-of-day state (task 2.4.4.1).
// Weather states (clear, rain, fog, snow) with intensity parameters and a
// day/night clock. Deterministic initial state from the seed. Pure; DOM-free.
DA.weather = (function () {
  "use strict";

  const STATES = ["clear", "cloudy", "rain", "fog", "snow"];

  class Weather {
    constructor(seed, initialTime) {
      this.seed = (seed >>> 0) || 1;
      this.state = "clear";
      this.intensity = 0; // 0..1
      this._wet = 0;
      this._nextChange = 240;
      this._sinceChange = 0;
      this.time = initialTime === undefined ? 8 * 3600 : initialTime; // seconds of day
      this.wind = { speed: 0, direction: 0 }; // direction in radians
      this.temperature = 20; // celsius-ish
      this._rng = DA.rng.stream(this.seed, "weather");
      this._applySeed();
    }

    _applySeed() {
      // Bias the opening state toward clear: a road trip should start drivable,
      // and the front-loading keeps the deterministic transitions interesting
      // later. The weighted table still comes from the seeded stream.
      const roll = this._rng.nextFloat();
      this.state = roll < 0.55 ? "clear" : roll < 0.75 ? "cloudy" : roll < 0.88 ? "rain" : roll < 0.95 ? "fog" : "snow";
      this.intensity = this.state === "clear" ? 0 : 0.25 + this._rng.nextFloat() * 0.55;
      this.wind.speed = this._rng.range(1, 9);
      this.wind.direction = this._rng.nextFloat() * Math.PI * 2;
      this.temperature = this._rng.range(4, 28);
      this._wet = this.isPrecipitating() ? this.intensity : 0;
      this._nextChange = this._rng.range(150, 420);
      this._sinceChange = 0;
    }

    // Force a state (options menu / scripted weather). Keeps determinism by
    // leaving the stream untouched.
    setWeather(state, intensity) {
      if (STATES.indexOf(state) < 0) return false;
      this.state = state;
      this.intensity = state === "clear" ? 0 : Math.max(0.15, Math.min(1, intensity === undefined ? 0.6 : intensity));
      this._sinceChange = 0;
      return true;
    }

    // Advance by SIMULATED seconds of world time; weather changes
    // deterministically from the seeded stream when the timer is due.
    advance(elapsedSeconds, transitionInterval) {
      const dt = Math.max(0, elapsedSeconds || 0);
      this.time = (this.time + dt) % 86400;
      this._sinceChange += dt;
      const due = transitionInterval || this._nextChange || 240;
      if (this._sinceChange >= due) {
        this._sinceChange = 0;
        this._nextChange = this._rng.range(150, 420);
        const roll = this._rng.nextFloat();
        // Markov-ish: mostly stay or drift one step, occasionally clear up.
        const order = STATES;
        const cur = order.indexOf(this.state);
        let next;
        if (roll < 0.34) next = cur;
        else if (roll < 0.62) next = (cur + 1) % order.length;
        else if (roll < 0.86) next = 0; // clear
        else next = this._rng.next() % order.length;
        this.state = order[next];
        this.intensity = this.state === "clear" ? 0 : Math.max(0.15, Math.min(1, this.intensity * 0.4 + this._rng.nextFloat() * 0.7));
        this.wind.speed = this._rng.range(1, 14);
        this.wind.direction = this._rng.nextFloat() * Math.PI * 2;
        this.temperature = Math.max(-8, Math.min(34, this.temperature + this._rng.range(-3, 3)));
      }
      // Wetness: precipitation wets the surface, dry air and wind dry it out.
      const wetTarget = this.isPrecipitating() ? Math.min(1, this.intensity) : 0;
      const rate = wetTarget > this._wet ? 1 / 90 : 1 / 240 * (1 + this.wind.speed / 8) * (this.state === "snow" ? 0.4 : 1);
      this._wet += (wetTarget - this._wet) * Math.min(1, dt * rate);
      this._wet = Math.max(0, Math.min(1, this._wet));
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

    // How wet the ground is (drives specular sheen and grip). Fog and snow
    // leave only a light damp; rain is the main wetter.
    surfaceWetness() {
      // Current precipitation acts immediately; _wet is the lingering memory of
      // rain that has already stopped, which is what keeps the road sheen and
      // reduced grip for a while after a shower passes.
      const precip = this.isPrecipitating() ? Math.min(1, this.intensity) : 0;
      const damp = this.state === "fog" ? 0.18 : this.state === "snow" ? 0.25 : 0;
      if (this._wet !== undefined) return Math.max(this._wet, precip, damp);
      return Math.max(precip, damp);
    }

    static get STATES() { return STATES; }
  }

  function create(seed, initialTime) {
    return new Weather(seed, initialTime);
  }

  return { Weather, STATES, create };
})();
