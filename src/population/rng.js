// Seeded random streams for the population. Every person is a pure function of (seed, context): the
// same seed always gives the same person, in the browser and in Node. Separate concerns draw from
// separate sub-streams (salt), so adding a field to one part never reshuffles the others.
import { mulberry32 } from '../ai/rng.js';

export function stream(seed, salt = 0) {
  const r = mulberry32((((seed >>> 0) * 2654435761) ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0 || 1);
  const R = () => r();
  const gauss = () => { let u = 0; while (u === 0) u = R(); const v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const pick = (a) => a[Math.floor(R() * a.length)];
  // weighted pick over { key: weight } or { key: { w } }
  const wpick = (o) => {
    const e = Object.entries(o); let s = 0;
    for (const [, w] of e) s += Math.max(0, w?.w ?? w);
    if (s <= 0) return e[0]?.[0];
    let x = R() * s;
    for (const [k, w] of e) { x -= Math.max(0, w?.w ?? w); if (x <= 0) return k; }
    return e[e.length - 1][0];
  };
  const range = (a, b) => a + R() * (b - a);
  const int = (a, b) => a + Math.floor(R() * (b - a + 1));
  const chance = (p) => R() < p;
  return { R, gauss, pick, wpick, range, int, chance };
}

// the salts (one per concern)
export const SALT = { who: 1, path: 2, body: 3, gifts: 4, skills: 5, persona: 6, life: 7, fame: 8, name: 9, prospect: 10, style: 11, notable: 12, social: 13 };

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const r2 = (v) => Math.round(v * 100) / 100;
