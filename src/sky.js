// Day/night clock. Drives sun/moon direction (and so every shadow), light colours,
// shadow strength, and when the lamps come on.
import { SUN } from './config.js';

export const sky = {
  hour: 17.2,                 // start in golden hour
  day: 0,                     // days since you got here (the population calendar turns it into a weekday)
  speed: 24 / 300,            // in-game hours per real second (main sets the population calendar's 48-minute day)
  paused: false,
  ambient: [0.6, 0.65, 0.78],
  direct: [0.7, 0.66, 0.6],   // sun or moon colour * strength
  shadowDepth: 0.8,
  lamps: 0,                   // 0..1, artificial lights
  night: 0,                   // 0..1
  golden: 0,                  // 0..1, low warm sun
  sunElev: 0.5,
};

const AMBIENT_KEYS = [
  [0, [0.15, 0.17, 0.34]], [4.6, [0.17, 0.19, 0.37]], [5.6, [0.42, 0.33, 0.5]], [6.6, [0.72, 0.58, 0.6]],
  [8.5, [0.6, 0.66, 0.78]], [12, [0.63, 0.69, 0.8]], [16, [0.6, 0.64, 0.76]], [17.8, [0.68, 0.5, 0.52]],
  [18.8, [0.46, 0.32, 0.52]], [19.8, [0.21, 0.21, 0.42]], [24, [0.15, 0.17, 0.34]],
];

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function keyed(keys, h) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [h0, c0] = keys[i], [h1, c1] = keys[i + 1];
    if (h >= h0 && h <= h1) return mix3(c0, c1, smooth(0, 1, (h - h0) / (h1 - h0)));
  }
  return keys[0][1];
}

// Body arcs from upper-right (rise) over the top (noon) to upper-left (set), so shadows
// fall toward the camera: down-left in the morning, straight down at noon, down-right at dusk.
function body(h) {
  const s = (h - 6) / 12;
  const elev = Math.sin(Math.PI * s);
  let dx = Math.cos(Math.PI * s), dy = -0.5 - 0.5 * Math.max(0, Math.sin(Math.PI * s));
  const l = Math.hypot(dx, dy); dx /= l; dy /= l;
  return { elev, dx, dy };
}

export function updateSky(dt) {
  if (!sky.paused) { const h = sky.hour + dt * sky.speed; if (h >= 24) sky.day++; sky.hour = (h + 24) % 24; }
  const h = sky.hour;
  const sun = body(h), moon = body((h + 12) % 24);
  const sunStr = smooth(-0.03, 0.14, sun.elev) * 0.6;
  const moonStr = smooth(-0.03, 0.14, moon.elev) * 0.2;

  sky.ambient = keyed(AMBIENT_KEYS, h);
  sky.sunElev = sun.elev;
  sky.night = 1 - smooth(-0.12, 0.08, sun.elev);
  sky.golden = sun.elev > 0 ? 1 - smooth(0.08, 0.45, sun.elev) : 0;
  sky.lamps = 1 - smooth(0.02, 0.2, sun.elev);

  const useSun = sunStr >= moonStr;
  const b = useSun ? sun : moon;
  const warm = mix3([1.0, 0.5, 0.28], [1.0, 0.95, 0.86], smooth(0.02, 0.5, sun.elev));
  sky.direct = useSun ? warm.map((c) => c * sunStr) : [0.55 * moonStr, 0.68 * moonStr, 1.0 * moonStr];
  sky.shadowDepth = useSun ? 0.9 * smooth(0, 0.1, sun.elev) : 0.9 * smooth(0, 0.1, moon.elev);

  // shadow length per foot of height: long at low angles, short at noon
  const len = Math.min(2.4, 1 / Math.tan(Math.max(0.2, Math.asin(Math.max(0.05, b.elev)))));
  SUN.x = -b.dx * len * 0.85;
  SUN.y = -b.dy * len * 0.85;
}

export function clockText() {
  const h = Math.floor(sky.hour), m = Math.floor((sky.hour % 1) * 60);
  const ap = h < 12 ? 'AM' : 'PM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`;
}
