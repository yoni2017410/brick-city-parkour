// localStorage save with a version field; corrupt or missing data falls back to defaults.
const KEY = "brick-city-parkour-save";
const VERSION = 1;

export function defaults() {
  return {
    version: VERSION,
    best: {},              // courseId -> seconds
    unlocked: 1,           // number of unlocked courses
    gold: [],              // collected gold brick ids
    settings: { quality: "auto", music: 0.5, sfx: 0.8, sensitivity: 1, invertY: false, showFps: false },
  };
}

export function load() {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw);
    if (!s || typeof s !== "object" || s.version !== VERSION) return d;
    return {
      version: VERSION,
      best: typeof s.best === "object" && s.best ? s.best : {},
      unlocked: Number.isInteger(s.unlocked) ? Math.max(1, Math.min(3, s.unlocked)) : 1,
      gold: Array.isArray(s.gold) ? s.gold.filter(Number.isInteger) : [],
      settings: Object.assign(d.settings, s.settings || {}),
    };
  } catch (e) {
    return d;
  }
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
}
