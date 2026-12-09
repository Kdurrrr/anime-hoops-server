// How impressive a dunk was, and the sound/effect response to each physical dunk event.
// Everything scales with what actually happened (how high, how fast, how hard, how hard the
// technique was, whether they hung on it); an ordinary dunk gets an ordinary response.
// (Stage 3 adds the cinematic layer: hit-pause, slow motion, the compositor pulse, trails.)
import { DUNKS } from './select.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 0 (nothing) .. ~1 (a good in-game dunk) .. 2 (contest level)
export function impressiveness(rec, extra = {}) {
  const k = rec?.dunk || {}, D = DUNKS[k.tech] || { diff: 1, flash: 0 };
  // what people see: how high the head got relative to the rim, the speed coming in, how hard it
  // was thrown down, how hard the dunk is, hanging on it, and whether someone was in the way
  const head = k.head ?? (k.height || 0) + 6.4;
  const lift = clamp((head - 8.8) / 1.5, 0, 1.3);
  const speed = clamp((k.speed || 0) / 20, 0, 1);
  const tech = clamp((D.diff - 1) + Math.max(0, D.flash) * 0.3 + (k.spin || 0) / 360 * 0.6, 0, 2);
  let s = 0.1 + 0.35 * lift + 0.15 * speed + 0.25 * clamp(k.power || 0, 0, 1.2) + 0.5 * tech + (extra.hang || k.hang ? 0.1 : 0) + 0.35 * (extra.contest ?? k.contest ?? 0);
  if (k.stuffed || rec?.scored === false) s *= 0.25;
  return clamp(s, 0, 2);
}

// returns the p.onDunk handler; `w` is the world: { sfx, surfaceAt, bounceDust, ring, sparks, addShake, emit }
export function dunkFx(w) {
  return (p, kind, e = {}) => {
    const x = p.pos.x, y = p.pos.y;
    switch (kind) {
      case 'plant': {                       // the gather/plant step: the floor takes the load
        const s = w.surfaceAt(x, y), k = clamp(0.45 + (e.speed || 0) * 0.035, 0.4, 1.3);
        w.sfx('plantBoom', x, y, k); if ((e.speed || 0) > 8) w.sfx('squeak', x, y, 0.9);
        w.bounceDust(x, y, s, 0.7 + 0.6 * k);
        break;
      }
      case 'takeoff': {
        const s = w.surfaceAt(x, y), k = clamp((e.vz || 0) / 16, 0.3, 1.4);
        w.ring(x, y, 0.4, 1.6 + 1.6 * k, 0.32, '#ffffff', 0.35 + 0.25 * k);
        w.bounceDust(x, y, s, 0.6 + 0.8 * k);
        w.sfx('whoosh', x, y, 0.4 + 0.5 * k);
        break;
      }
      case 'slam': {                        // hands + ball through the ring
        const h = e.hoop, hx = h ? h.x : x, hy = h ? h.y : y, k = clamp(e.lb / 400, 0.3, 1.8);
        w.sfx('dunkSlam', hx, hy, k);                       // body: the hands and ball hitting home
        w.sfx('rimRing', hx, hy, 0.4 + 0.6 * k);             // the iron ringing after it
        w.sfx('board', hx, hy, Math.min(1.2, 0.25 + 0.45 * k));   // the glass and stanchion taking the jolt
        if (k > 0.9) w.sfx('netRip', hx, hy, Math.min(1.3, k * 0.8));
        if (k > 0.75) w.sparks(hx, hy, 10, Math.round(1 + 3 * (k - 0.75)));   // (only a real hammer strikes sparks off the iron)
        w.addShake(Math.min(4, 0.8 + 2.2 * k));
        break;
      }
      case 'stuffed': {                     // couldn't get it over: ball jammed into the front rim
        const h = e.hoop;
        w.sfx('clang', h?.x ?? x, h?.y ?? y, 1.2); w.addShake(1.5);
        break;
      }
      case 'slip': w.sfx('whoosh', x, y, 0.7); break;     // (the ball got away mid-swing)
      case 'grab': w.sfx('rimGrab', x, y, 0.8 + 0.2 * (e.hands || 1)); break;
      case 'creak': w.sfx('rimCreak', x, y, clamp(e.k ?? 0.6, 0.2, 1)); break;
      case 'letgo': w.sfx('whoosh', x, y, 0.35); break;
      case 'land': {
        const s = w.surfaceAt(x, y), k = clamp((e.v || 10) / 18, 0.4, 1.6);
        w.sfx('bump', x, y, 0.7 + 0.6 * k); w.sfx('step', x, y, 1.4, s);
        w.bounceDust(x, y, s, 0.8 + 0.8 * k);
        w.ring(x, y, 0.5, 2 + 1.5 * k, 0.38, '#ffffff', 0.4 + 0.2 * k);
        w.addShake(Math.min(3, 0.6 + 1.4 * k));
        break;
      }
    }
  };
}

// the rim's own physical events (breakaway release, snap back home)
export function rimFx(h, w) {
  while (h.events.length) {
    const e = h.events.shift();
    if (e.k === 'release') w.sfx('rimSpring', h.x, h.y, clamp(0.5 + 0.4 * e.s, 0.4, 1.3));
    if (e.k === 'snap') { w.sfx('rimSpring', h.x, h.y, clamp(0.4 + e.s, 0.3, 1.2)); if (e.s > 0.3) w.sfx('clang', h.x, h.y, Math.min(0.8, 0.2 + e.s * 0.5)); }
  }
}
