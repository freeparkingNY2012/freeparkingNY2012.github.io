// HUD preset definitions + resolution (task 7.1.1.1, issue #261; SPEC §9,
// MASTER §14). Pure module — no DOM. Presets are configurable starting
// configurations, never mutually-exclusive permanent modes: per-widget
// overrides stored in settings.hud.widgets always win over the preset
// defaults, and choosing a new preset clears overrides back to defaults.

export const HUD_WIDGETS = ['speedo', 'minimap', 'topInfo', 'helpbar', 'race', 'debug', 'perf'];

export const HUD_WIDGET_LABELS = {
  speedo: 'Speedometer (speed / gear / RPM bar)',
  minimap: 'Minimap',
  topInfo: 'Top info (clock · surface · district · police)',
  helpbar: 'Key help bar',
  race: 'Race / telemetry panel',
  debug: 'Debug panel (coords · physics · render · AI)',
  perf: 'Performance overlay (measured FPS)',
};

export const HUD_PRESETS = {
  driving: {
    label: 'Driving',
    widgets: { speedo: true, minimap: false, topInfo: false, helpbar: false, race: false, debug: false, perf: false },
  },
  casual: {
    label: 'Casual',
    widgets: { speedo: true, minimap: true, topInfo: true, helpbar: true, race: false, debug: false, perf: false },
  },
  racing: {
    label: 'Light Racing',
    widgets: { speedo: true, minimap: true, topInfo: true, helpbar: false, race: true, debug: false, perf: false },
  },
  competitive: {
    label: 'Competitive Racing',
    widgets: { speedo: true, minimap: false, topInfo: true, helpbar: false, race: true, debug: false, perf: false },
  },
  performance: {
    label: 'Performance Monitoring',
    widgets: { speedo: true, minimap: false, topInfo: false, helpbar: false, race: false, debug: false, perf: true },
  },
  debugging: {
    label: 'Debugging',
    widgets: { speedo: true, minimap: false, topInfo: true, helpbar: false, race: true, debug: true, perf: true },
  },
};

export const HUD_PRESET_ORDER = ['driving', 'casual', 'racing', 'competitive', 'performance', 'debugging'];
export const DEFAULT_HUD_PRESET = 'casual';

export function sanitizeHudConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const preset = Object.prototype.hasOwnProperty.call(HUD_PRESETS, src.preset) ? src.preset : DEFAULT_HUD_PRESET;
  let widgets = null;
  if (src.widgets && typeof src.widgets === 'object') {
    widgets = {};
    for (const w of HUD_WIDGETS) {
      if (typeof src.widgets[w] === 'boolean') widgets[w] = src.widgets[w];
    }
    if (Object.keys(widgets).length === 0) widgets = null;
  }
  return { preset, widgets };
}

// Effective widget visibility: preset defaults with explicit overrides applied.
export function resolveHudWidgets(hud) {
  const cfg = sanitizeHudConfig(hud);
  const out = { ...HUD_PRESETS[cfg.preset].widgets };
  if (cfg.widgets) for (const w of HUD_WIDGETS) if (w in cfg.widgets) out[w] = cfg.widgets[w];
  return out;
}

// Choosing a preset resets widget overrides to that preset's defaults.
export function hudWithPreset(hud, preset) {
  const p = Object.prototype.hasOwnProperty.call(HUD_PRESETS, preset) ? preset : DEFAULT_HUD_PRESET;
  return { preset: p, widgets: null };
}

// Toggle one widget as an explicit override on top of the current preset.
export function hudWithWidgetToggle(hud, widget, on) {
  if (!HUD_WIDGETS.includes(widget)) return sanitizeHudConfig(hud);
  const cfg = sanitizeHudConfig(hud);
  return { preset: cfg.preset, widgets: { ...(cfg.widgets || {}), [widget]: !!on } };
}
