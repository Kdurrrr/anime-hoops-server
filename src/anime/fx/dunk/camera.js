// fx/dunk/camera.js - the dunk's camera work (directive 09 s.24), applied to the FINISHED frame in the post hook, so it
// never touches the game's camera or the sim:
//   shake     an impulse that starts fast and decays exponentially, leaning along the dunk's direction (+ a little jitter),
//             scaled by the viewer's distance from the impact and by tier (the caller scales `amp`)
//   zoom      a brief punch toward the impact for strong dunks (never more than ~1.12x, so the ball stays in frame),
//             back to normal smoothly
//   distort   Phantom's brief optical distortion: horizontal slabs of the frame shifted in a ring around the impact
// Real time (these are screen effects: they play through anything). A local emphasis only: nothing here pauses the sim.
import { hash01 } from '../prng.js';
import { clamp } from './draw.js';

const MAXS = 6;
export function createDunkCamera() {
  const shakes = [];
  let zoom = null, dist = null, frame = 0, ox = 0, oy = 0, z = 1;
  const api = {
    // amp in px (already scaled by tier, distance and the shake setting), (dx, dy) the unit direction of the dunk
    addShake(amp, dx, dy, seed = 1, rate = 9) {
      if (amp < 0.5) return;
      if (shakes.length >= MAXS) shakes.shift();
      shakes.push({ amp, dx, dy, age: 0, rate, seed });
    },
    // peak = extra zoom (0.1 = 10 %), focus in screen pixels
    addZoom(peak, ix, iy) { if (peak > 0.004) zoom = { peak, age: 0, ix, iy }; },
    addDistort(ix, iy, r) { dist = { ix, iy, r, age: 0, dur: 0.34 }; },
    update(dtR) {
      frame++;
      ox = oy = 0;
      for (let i = shakes.length - 1; i >= 0; i--) {
        const s = shakes[i];
        s.age += dtR;
        const e = s.amp * Math.exp(-s.rate * s.age);
        if (e < 0.4) { shakes.splice(i, 1); continue; }
        const osc = Math.cos(s.age * 130), jx = hash01(s.seed + frame * 7919) - 0.5, jy = hash01(s.seed + frame * 104729 + 3) - 0.5;
        ox += e * (s.dx * osc * 0.7 + jx * 0.9); oy += e * (s.dy * osc * 0.7 + jy * 0.9);
      }
      ox = Math.round(clamp(ox, -9, 9)); oy = Math.round(clamp(oy, -9, 9));
      z = 1;
      if (zoom) {
        zoom.age += dtR;
        const a = zoom.age, bump = a < 0.05 ? a / 0.05 : Math.exp(-(a - 0.05) * 6);
        z = 1 + clamp(zoom.peak, 0, 0.12) * bump;
        if (a > 0.7) zoom = null;
      }
      if (dist) { dist.age += dtR; if (dist.age >= dist.dur) dist = null; }
    },
    // the finished frame, shifted / zoomed / sliced
    post(c, W, H, bg = '#0e0c18') {
      const cv = c.canvas;
      if (!cv) return;
      if (z > 1.004) {
        const sw = Math.round(W / z), sh = Math.round(H / z), fx = zoom.ix, fy = zoom.iy;
        const sx = clamp(Math.round(fx - (fx * sw) / W), 0, W - sw), sy = clamp(Math.round(fy - (fy * sh) / H), 0, H - sh);
        c.imageSmoothingEnabled = false;
        c.drawImage(cv, sx, sy, sw, sh, ox, oy, W, H);
      } else if (ox || oy) c.drawImage(cv, ox, oy);
      if (ox || oy) {
        c.fillStyle = bg;
        if (ox > 0) c.fillRect(0, 0, ox, H); else if (ox < 0) c.fillRect(W + ox, 0, -ox, H);
        if (oy > 0) c.fillRect(0, 0, W, oy); else if (oy < 0) c.fillRect(0, H + oy, W, -oy);
      }
      if (dist) {
        const t = dist.age / dist.dur, r = dist.r * (0.4 + 0.9 * t), amp = 2 * (1 - t), y0 = Math.max(0, Math.round(dist.iy - r)), y1 = Math.min(H, Math.round(dist.iy + r)), x0 = Math.max(0, Math.round(dist.ix - r)), w = Math.min(W - x0, Math.round(r * 2));
        if (w > 4 && amp >= 0.5) for (let y = y0; y < y1; y += 4) {
          const sft = Math.round(Math.sin(y * 0.4 + dist.age * 50) * amp);
          if (sft) c.drawImage(cv, x0, y, w, 4, x0 + sft, y, w, 4);
        }
      }
    },
    get active() { return shakes.length > 0 || !!zoom || !!dist; },
    get state() { return { ox, oy, z, shakes: shakes.length, zoom: !!zoom, dist: !!dist }; },
    clear() { shakes.length = 0; zoom = null; dist = null; ox = oy = 0; z = 1; },
  };
  return api;
}
