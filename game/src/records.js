// Ember Ridge GP — track records. One job: remember the fastest lap ever
// set on each track (any car, any mode) in localStorage, so a returning
// player chases a real ghost number. Storage is best-effort: private-mode
// browsers and the screenshot harness may refuse it, and the game must
// never break because a record could not be saved.
const KEY = 'ember-ridge-gp-records-v1';

function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function save(records) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    // Records are a bonus; losing one is not an error worth surfacing.
  }
}

// Fastest recorded lap on a track in seconds, or null if none yet.
export function trackRecord(trackId) {
  const rec = load()[trackId];
  return typeof rec === 'number' && rec > 0 ? rec : null;
}

// Offer a lap time; returns true when it is a new track record.
export function submitLap(trackId, seconds) {
  if (!(seconds > 0)) return false;
  const records = load();
  const current = records[trackId];
  if (typeof current === 'number' && current <= seconds) return false;
  records[trackId] = seconds;
  save(records);
  return true;
}
