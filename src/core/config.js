export const UI_PRESETS = [
  { id: 'driving', label: 'Driving' },
  { id: 'casual', label: 'Casual' },
  { id: 'light-racing', label: 'Light Racing' },
  { id: 'competitive', label: 'Competitive Racing' },
  { id: 'performance', label: 'Performance Monitoring' },
  { id: 'debug', label: 'Debugging' },
];

export const SIM_PROFILES = {
  arcade: {
    label: 'Arcade',
    abs: true,
    tc: true,
    esc: true,
    autoShift: true,
    gripMult: 1.22,
    steeringAssist: 0.45,
  },
  assisted: {
    label: 'Assisted',
    abs: true,
    tc: true,
    esc: true,
    autoShift: true,
    gripMult: 1.05,
    steeringAssist: 0.2,
  },
  simulation: {
    label: 'Simulation',
    abs: true,
    tc: true,
    esc: false,
    autoShift: false,
    gripMult: 1.0,
    steeringAssist: 0.0,
  },
  hardcore: {
    label: 'Hardcore',
    abs: false,
    tc: false,
    esc: false,
    autoShift: false,
    gripMult: 0.96,
    steeringAssist: 0.0,
  },
};

export const WEATHER_MODES = {
  clear: { label: 'Clear', grip: 1.0, fogDensity: 0.0016, rain: 0.0, skyTop: [0.16, 0.39, 0.72], skyBot: [0.68, 0.8, 0.92] },
  sunset: { label: 'Golden Hour', grip: 0.98, fogDensity: 0.0021, rain: 0.0, skyTop: [0.22, 0.26, 0.52], skyBot: [0.95, 0.56, 0.31] },
  rain: { label: 'Rain', grip: 0.72, fogDensity: 0.0038, rain: 1.0, skyTop: [0.24, 0.29, 0.36], skyBot: [0.5, 0.55, 0.6] },
  fog: { label: 'Fog', grip: 0.9, fogDensity: 0.0072, rain: 0.0, skyTop: [0.56, 0.61, 0.66], skyBot: [0.76, 0.79, 0.82] },
  night: { label: 'Night', grip: 0.95, fogDensity: 0.0026, rain: 0.0, skyTop: [0.02, 0.04, 0.1], skyBot: [0.08, 0.11, 0.2] },
};

const STORAGE_KEY = 'drive-america-settings-v1';

export function createDefaultSettings() {
  return {
    seed: 1776,
    vehicleId: 'muscle-v8',
    uiPreset: 'casual',
    simProfile: 'assisted',
    weather: 'clear',
    cameraMode: 'chase',
    units: 'mph',
    abs: true,
    tc: true,
    esc: true,
    autoShift: true,
    audioEnabled: true,
    quality: 'high',
    steerSensitivity: 1.0,
    deadzone: 0.08,
  };
}

export function loadSettings() {
  const defaults = createDefaultSettings();
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or sandbox restrictions.
  }
}
