// Athlete profiles live in data files (athletes/*.json, listed in athletes/index.json), so changing
// who an athlete is never means editing code.
import { validate } from './athlete.js';

// defaultId: the reference athlete (tests, calibration); playId: who you play as for real (index.json `play`)
export const PROFILES = { list: [], byId: {}, defaultId: 'baseline', playId: null, warnings: {} };

export async function loadProfiles(base = 'athletes/') {
  try {
    const idx = await (await fetch(base + 'index.json', { cache: 'no-store' })).json();
    PROFILES.defaultId = idx.default || 'baseline';
    PROFILES.playId = idx.play || null;
    for (const e of idx.profiles || []) {
      try {
        const prof = await (await fetch(base + e.file, { cache: 'no-store' })).json();
        prof.dev = !!e.dev; prof.file = e.file;
        PROFILES.list.push(prof); PROFILES.byId[prof.id] = prof;
        const w = validate(prof);
        if (w.length) PROFILES.warnings[prof.id] = w;
      } catch (err) { console.warn('athlete profile failed to load:', e.file, err.message); }
    }
  } catch (err) { console.warn('athlete index failed to load:', err.message); }
  return PROFILES;
}

export const profileClone = (p) => JSON.parse(JSON.stringify(p));
