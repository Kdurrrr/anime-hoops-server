// Legacy entry point, now a thin shim over the athlete attribute system (src/athlete/).
//   - attributes, measurements, style: src/athlete/schema.js (+ athletes/*.json profiles)
//   - derived physical numbers:        src/athlete/capabilities.js
// Nothing reads a rating directly: an athlete moves differently because their DERIVED capabilities
// differ, through the same physics.
import { Athlete } from './athlete/athlete.js';
import { SCHEMA } from './athlete/schema.js';

// the baseline athlete's attributes (schema defaults; kept for older callers)
export const BASE_STATS = Object.fromEntries(Object.entries(SCHEMA).filter(([, d]) => !d.auto).map(([id, d]) => [id, typeof d.default === 'object' ? { ...d.default } : d.default]));

// Neutral grey development mannequin.
export const BASE_LOOK = {
  mannequin: true,
  skin: '#9b9da8', hair: '#6e707b', eyes: '#3a3c46', headband: null,
  jersey: '#9b9da8', trim: '#c4c6ce', shorts: '#8b8d98', shoes: '#7d7f8a', shoeAccent: '#5f616b', socks: '#a9abb5',
  number: null,
};

// old API: attributes -> capabilities
export function derive(attrs) { return new Athlete({ attrs }).d; }
