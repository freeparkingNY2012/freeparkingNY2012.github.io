// Dynamic weather system: clear, overcast, and rain.
// Modulates surface grip (wetness), fog density, ambient brightness, and rain intensity.

export const WEATHER_MODES = {
  clear: {
    id: 'clear',
    label: 'Clear',
    gripMultiplier: 1.0,
    fogScale: 1.0,
    brightness: 1.0,
    rainIntensity: 0.0,
    rollingResBonus: 0.0,
  },
  overcast: {
    id: 'overcast',
    label: 'Overcast',
    gripMultiplier: 0.96,
    fogScale: 0.78,
    brightness: 0.78,
    rainIntensity: 0.0,
    rollingResBonus: 0.0,
  },
  rain: {
    id: 'rain',
    label: 'Rain',
    gripMultiplier: 0.72,
    fogScale: 0.56,
    brightness: 0.62,
    rainIntensity: 0.85,
    rollingResBonus: 0.004,
  },
};

export function getWeatherState(modeId = 'clear') {
  return WEATHER_MODES[modeId] || WEATHER_MODES.clear;
}
