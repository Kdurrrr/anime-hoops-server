// LOCK presentation: the layered aura, the HANDS UP dome, and every ability's choreography (STYLE-BRIEF s.4; directive
// s.8). Presentation only: it listens to the layer's bus and draws through src/anime/fx and its own draw hooks. Nothing
// here is read by the sim, the AI or the rules; it never touches a body, a ball or a status.
//
// States (one aura per athlete wearing LOCK - you, rivals, teammates alike):
//   idle      'hint'      a dark pressure disc and a ring of dial notches at the feet, a violet rim, a shard now and then
//   active    0.6         an ability running: pressure tongues, more shards
//   awakened  'awakened'  ONLY DEFENDER: violet flame aura, lightning, the pink lens glint on the head
//   zone      UNBREAKABLE: a combination dial on the floor (an outer ring of fine notches and an inner one of
//             coarse notches turning the other way; the shared defensive accent draws its boundary as taut chain
//             links, fx/zoneaccent.js), shield fragments orbiting, a blue shield on resists. No hexagons: hexes
//             and grids are GENIUS's, squares and pillars JUDGEMENT's
//   max       1           impacts: blocks, interceptions, CLAMPS
//
// The dome (HANDS UP) is drawn from the same ellipsoid the sim uses (field.js fieldSize): what you see is what blocks.
// Two pre-rendered sprites per size (8 frames of a dial turning: notched rings round the dome): the back half and the floor under the bodies
// (hooks.draw.ground), the front shell over them (hooks.draw.air: a sparse dither, so the bodies inside stay readable).
import { definePreset, LEVELS } from '../../fx/index.js';
import { zoneWear } from '../../fx/zonewear.js';
import { PPF, HZ } from '../../../config.js';
import C from './config.js';
import { fieldSize } from './field.js';
import { installSfx } from './sfx.js';
import { installCine } from './cine.js';

const ID = 'lock';
const P = { deep: '#5b28d7', electric: '#a44dff', lavender: '#e2caff', ink: '#170c2c', magenta: '#54225f', core: '#f6ecff', rim: '#e070ff', dome: '#c080ff', flame: '#e040fb', shield: '#2a5aff', pink: '#ff60d0', flood: '#9a50ff', red: '#ff3b3b' };
const hsh = (n) => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// ---------------------------------------------------------------- particle presets (ours, prefixed lock.)
function presets() {
  definePreset('lock.shard', { shape: 'shard', colors: [P.core, P.electric, P.deep], size: [1.5, 3], life: [0.7, 1.2], speed: [0.4, 1.2], up: [0.2, 0.7], spin: [0.6, 1.6], drag: 2, blend: 'add', alpha: 'heavy' });
  definePreset('lock.hex', { shape: 'shard', colors: [P.lavender, P.electric, P.deep], size: [2, 3.4], life: [0.6, 1], up: [0.4, 1], spin: [0.3, 0.8], blend: 'add', alpha: 'bell' });
  definePreset('lock.press', { shape: 'smoke', colors: ['#2a1450', P.ink], size: [2.5, 5], sizeCurve: 'smoke', life: [0.8, 1.4], speed: [0.4, 1.1], dir: 'radial', spawn: { kind: 'ring', r: 0.6 }, alphaMax: 0.75, layer: 'ground', alpha: 'bell' });
  definePreset('lock.impact', { shape: 'shard', colors: ['#ffffff', P.lavender, P.electric, P.deep], count: [16, 30], size: [1.5, 3], life: [0.25, 0.55], speed: [6, 14], drag: 4, spin: [4, 10], blend: 'add' });
  definePreset('lock.streak', { shape: 'streak', colors: ['#ffffff', P.lavender, P.electric], life: [0.12, 0.25], size: [1, 2], speed: [12, 22], drag: 5, stretch: 0.05, blend: 'add', alpha: 'spikeFade' });
  definePreset('lock.flame', { shape: 'ember', colors: [P.core, P.flame, P.magenta], trail: 3, life: [0.3, 0.6], size: [1, 2], speed: [0.1, 0.4], up: [2, 4], drag: 1.5, blend: 'add', alpha: 'flame' });
  definePreset('lock.stream', { shape: 'ember', colors: [P.lavender, P.electric, P.deep], trail: 4, life: [0.4, 0.8], size: [1, 1.6], speed: [0.1, 0.3], up: [3, 5], drag: 1, blend: 'add', alpha: 'bell' });
  definePreset('lock.chain', { shape: 'chip', colors: ['#d8d0e8', '#8a80a0', P.deep], size: [1.5, 2.5], life: [0.6, 1], speed: [5, 10], up: [3, 6], gravity: 20, spin: [5, 12], floor: 'bounce', drag: 1 });
  definePreset('lock.shield', { shape: 'shard', colors: ['#ffffff', '#7fa0ff', P.shield], size: [2, 3], life: [0.8, 1.4], orbit: 1.6, follow: true, spawn: { kind: 'ring', r: 1.4, z: [0.6, 5] }, blend: 'add', alpha: 'bell' });
  definePreset('lock.ribbon', { shape: 'px', colors: ['#ffffff', P.rim, P.electric], life: [0.25, 0.45], size: 1, speed: [0, 0.4], drag: 2, blend: 'add', alpha: 'fadeOut' });
}

// ---------------------------------------------------------------- the aura profiles
const REACT = {
  footPlant: [{ ring: { kind: 'circle', r0: 0.3, r1: 1.2, life: 0.35, w: 2, cols: [P.lavender, P.electric, P.deep] } }, { decal: 'crack', r: 0.9, branches: 3, life: 0.8, col: '#2a1450', w: 1, chance: 0.5 }],
  hardStop: [{ pulses: { kind: 'circle', n: 2, gap: 0.1, r1: 3, w: 3, life: 0.45, cols: ['#ffffff', P.electric, P.magenta] } }, { sfx: 'thud', v: 0.6 }],
  block: [{ burst: 'lock.impact', n: 14 }, { ring: { kind: 'circle', r0: 0.5, r1: 3.5, w: 3, cols: ['#ffffff', P.electric] } }, { shake: 2.5 }, { pulse: 0.8 }, { flash: P.core }],
  steal: [{ decal: 'crack', r: 2.4, branches: 6, life: 2, col: P.ink, col2: P.electric, w: 1 }, { burst: 'lock.impact', n: 18 }, { shake: 2.5 }, { pulse: 0.9 }, { flash: P.core }],
  ankle: [{ decal: 'crack', r: 2.8, branches: 7, life: 2.4, col: P.ink, col2: P.lavender, w: 2 }, { pulses: { kind: 'circle', n: 3, r1: 4, cols: ['#ffffff', P.electric] } }],
  release: [{ ring: { kind: 'circle', r0: 0.4, r1: 1.8, life: 0.25, w: 1, cols: [P.lavender, P.electric] }, dz: 6 }, { pulse: 0.3 }],
  dunk: [{ decal: 'crack', r: 2.6, branches: 6, life: 2.4, col: P.ink, col2: P.electric, w: 2 }, { pulses: { kind: 'circle', n: 2, r1: 4, cols: ['#ffffff', P.electric] } }, { shake: 3 }],
  zoneOn: [{ pulses: { kind: 'circle', n: 3, gap: 0.08, r1: 3.6, w: 2, cols: ['#ffffff', '#7fa0ff', P.shield] } }, { burst: 'lock.shield', n: 10 }, { flash: '#7fa0ff' }],
  awakenOn: [{ pulses: { kind: 'circle', n: 4, gap: 0.07, r1: 5, w: 3, cols: ['#ffffff', P.flood, P.deep] } }, { burst: 'lock.impact', n: 24 }, { decal: 'crack', r: 3.2, branches: 8, life: 3, col: P.ink, col2: P.flood, w: 2 }, { shake: 3 }, { flash: P.flood }],
};
function profile({ awake = false, zone = false } = {}) {
  const Pr = {
    id: `lock${awake ? '.awake' : ''}${zone ? '.zone' : ''}`, blend: 1.8, pulse: { rate: 0.7, depth: 0.22 },
    ground: [
      { type: 'disc', r: [1.2, 2.2], col: '#05020c', density: [0.35, 0.7], add: false, stretch: 0.1 },
      { type: 'pressure', r0: 0.8, r1: [2.2, 3.2], n: 3, rate: 0.45, col: P.electric, w: 2 },
      { type: 'glyph', glyph: 'ticks', r: [1.5, 2.3], spin: 0.15, n: 16, col: P.lavender, alpha: [0.3, 0.7], detail: 0.7 },
    ],
    light: { col: awake ? P.flood : P.deep, r: [2, 3.4], k: [0.2, 0.5] },
    outline: { cols: awake ? [P.deep, P.flood] : [P.magenta, P.electric], thick: [0.5, 1], pulse: 0.8, protrude: [0, awake ? 8 : 4], alpha: [0.6, 1], add: true },
    tongues: [
      { variant: 'pressure', rate: [1, 4], max: [2, 5], len: [1.2, 2.4], w: [2, 4], life: [0.8, 1.3], cols: [P.core, P.electric, P.magenta], h: [0, 0.2], front: 0.8 },
      { variant: 'flame', rate: [2, awake ? 12 : 8], max: [2, awake ? 10 : 7], len: [1.0, awake ? 2.6 : 2.0], w: [2, 4], life: [0.6, 1.0], cols: awake ? [P.core, P.flood, P.deep] : [P.lavender, P.electric, P.deep], rise: 0.8, bend: 0.3, spread: 0.7, curl: 0.6, stretch: 0.1, front: 0.35 },
    ],
    particles: [
      { preset: 'lock.shard', rate: [1, 6], at: 'ring', r: 1.6, z: [0.5, 4] },
      { preset: 'lock.press', rate: [1, 4], at: 'feet', layer: 'ground' },
    ],
    react: { ...REACT },
    // (q14 aura, fx.md s.18) ATMOSPHERIC, held to the ground: a heavy dark-violet mist that pools round his feet and
    // barely drifts (the pressure of being guarded by him), a little cold smoke, a low violet light. It does not lean:
    // he is planted.
    family: [
      { type: 'atmospheric', mist: { n: [4, 9], r: [1.0, 1.7], spread: 0.9, col: P.ink, density: [0.35, 0.65], drift: 0.15, life: [1.6, 2.6], h: 0.12 }, smoke: { n: [0, 2], rise: 0.5, col: P.magenta, w: 2, life: [1, 1.6] }, light: { col: awake ? P.flood : P.deep, r: [0.8, 1.4], k: [0.05, 0.14] } },
    ],
    states: { idle: 0.35, walk: 0.45, sprint: 0.6, dribble: 0.5, ability: 0.55, awakened: 0.2 },
    bendGain: 0.2,
  };
  if (awake) {
    Pr.bolts = { rate: [0.5, 5], r: 1.4, cols: [P.core, P.lavender, P.flood], w: 1, life: [0.08, 0.16], branches: [0, 2] };
    Pr.particles = Pr.particles.concat([{ preset: 'lock.stream', rate: [2, 8], at: 'head', layer: 'air' }]);
  }
  if (zone) {
    Pr.ground = Pr.ground.concat([{ type: 'glyph', glyph: 'ticks', r: [2.6, 3.2], spin: -0.1, n: 32, col: '#7fa0ff', alpha: [0.4, 0.8] }, { type: 'glyph', glyph: 'ticks', r: [1.9, 2.3], spin: 0.16, n: 10, col: P.lavender, alpha: [0.35, 0.7], detail: 0.8 }]);
    Pr.particles = Pr.particles.concat([{ preset: 'lock.shield', rate: [1, 3], at: 'body' }]);
  }
  return Pr;
}
const PROFILES = { '': profile(), A: profile({ awake: true }), Z: profile({ zone: true }), AZ: profile({ awake: true, zone: true }) };
// directive 11: UNBREAKABLE worn by another Style - the Zone parts alone (the dial on the floor, the orbiting shield
// fragments), a second aura beside the wearer's own (fx/zonewear.js)
const ZONE_PROFILE = {
  id: 'lock.zone.unbreakable', blend: 1.8, pulse: { rate: 0.7, depth: 0.18 },
  ground: [{ type: 'glyph', glyph: 'ticks', r: [2.6, 3.2], spin: -0.1, n: 32, col: '#7fa0ff', alpha: [0.4, 0.8] }, { type: 'glyph', glyph: 'ticks', r: [1.9, 2.3], spin: 0.16, n: 10, col: P.lavender, alpha: [0.35, 0.7], detail: 0.8 }],
  light: { col: P.shield, r: [1.4, 2.4], k: [0.1, 0.3] },
  particles: [{ preset: 'lock.shield', rate: [1, 3], at: 'body' }],
  react: { zoneOn: REACT.zoneOn, block: [{ burst: 'lock.shield', n: 8 }, { ring: { kind: 'circle', r0: 0.5, r1: 3.5, w: 3, cols: ['#ffffff', '#7fa0ff'] } }, { shake: 2 }] },
};

// ---------------------------------------------------------------- the dome sprites
// The field: x^2/R^2 + y^2/R^2 + z^2/Hz^2 <= 1, z >= 0. On screen (feet): sx = x, sy = y - z*HZ. Its outline is the
// upper half of the ellipse (R, B = sqrt(R^2 + (HZ*Hz)^2)) and the near half of the floor circle R.
// For each screen pixel the front surface point is the larger root z of (sy + z*HZ)^2/R^2 + z^2/Hz^2 = 1 - sx^2/R^2;
// the back one the smaller. The dial is laid on the surface (arc length round the vertical axis, height): rings of
// constant height, each with short notches across it, turning a notch per cycle.
const sprites = new Map();
function makeCanvas(w, h) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function dialEdge(u, v, s) {
  // ~2x the distance (ft) to the nearest dial line: rings every 1.6 s in height, notches every 1.2 s round each ring
  // (half a ring gap tall). Same scale as the old panel edge test, so the thresholds below stand.
  const g = 1.6 * s, dv = Math.abs(v - Math.round(v / g) * g);
  const n = 1.2 * s, du = Math.abs(u - Math.round(u / n) * n);
  return 2 * Math.min(dv, dv < 0.3 * s ? du : Infinity);
}
function buildSprites(R, Hz, frames) {
  const key = `${Math.round(R * 4)}:${Math.round(Hz * 2)}:${frames}`;
  if (sprites.has(key)) return sprites.get(key);
  const a = R * PPF, Bft = Math.sqrt(R * R + (HZ * Hz) * (HZ * Hz)), B = Bft * PPF;
  const W = Math.ceil(a) * 2 + 6, top = Math.ceil(B) + 3, H = top + Math.ceil(a) + 4, cx = W / 2;
  const vd = (() => { const l = Math.hypot(HZ, 1); return [0, HZ / l, 1 / l]; })();
  const A2 = HZ * HZ / (R * R) + 1 / (Hz * Hz);
  const cols = { edgeHi: rgb(P.lavender), edge: rgb(P.electric), rim: rgb(P.rim), dome: rgb(P.dome), deep: rgb(P.deep), core: rgb(P.core), ink: rgb(P.ink), back: rgb(P.deep), flame: rgb(P.flame) };
  const cell = 1.35, out = { W, H, top, cx, front: [], back: [], white: null, R, Hz };
  // per-pixel geometry, shared by every frame
  const geo = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const sx = (i + 0.5 - cx) / PPF, sy = (j + 0.5 - top) / PPF;
    const inUp = sy <= 0 && (sx * sx) / (R * R) + (sy * sy) / (Bft * Bft) <= 1, inLow = sy > 0 && sx * sx + sy * sy <= R * R;
    if (!inUp && !inLow) continue;
    const m = 1 - (sx * sx) / (R * R), b = 2 * sy * HZ / (R * R), c = (sy * sy) / (R * R) - m, disc = b * b - 4 * A2 * c;
    let zf = 0, zb = -1;
    if (disc >= 0) { const s = Math.sqrt(disc); zf = (-b + s) / (2 * A2); zb = (-b - s) / (2 * A2); }
    if (zf < 0) zf = 0;
    const yf = sy + zf * HZ;
    // the outline: within a pixel of the silhouette's edge
    const eUp = inUp ? 1 - ((sx * sx) / (R * R) + (sy * sy) / (Bft * Bft)) : 1, eLow = inLow ? 1 - (sx * sx + sy * sy) / (R * R) : 1;
    const edgePx = Math.min(inUp ? eUp * Bft * PPF * 0.5 : 99, inLow ? eLow * R * PPF * 0.5 : 99);
    let nx = sx / (R * R), ny = yf / (R * R), nz = zf / (Hz * Hz); const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const fres = 1 - Math.abs(nx * vd[0] + ny * vd[1] + nz * vd[2]);
    const lon = Math.atan2(yf, sx), u = lon * R, v = zf;
    const back = zb >= 0 ? { u: Math.atan2(sy + zb * HZ, sx) * R, v: zb } : null;
    geo.push({ i, j, edgePx, fres, u, v, back, floor: inLow, zf });
  }
  for (let f = 0; f < frames; f++) {
    const shift = (f / frames) * cell * 1.2;
    const fc = makeCanvas(W, H), bc = makeCanvas(W, H);
    const fctx = fc.getContext('2d'), bctx = bc.getContext('2d');
    const fi = fctx.createImageData(W, H), bi = bctx.createImageData(W, H);
    const put = (img, i, j, c, al = 255) => { const k = (j * W + i) * 4; img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = al; };
    for (const g of geo) {
      const { i, j } = g;
      // back sprite: the floor under the dome (dark dither), the floor ring, the far dial lines (dim)
      if (g.floor || g.zf <= 0.01) {
        const r = Math.hypot((i + 0.5 - cx) / PPF, (j + 0.5 - top) / PPF);
        if (Math.abs(r - R) < 0.22) put(bi, i, j, cols.rim);
        else if (bayer(i, j) < 0.32) put(bi, i, j, cols.ink, 200);
      }
      if (g.back && dialEdge(g.back.u - shift, g.back.v, cell) < 0.12) put(bi, i, j, cols.back, 190);
      // front sprite: the outline, the dial's rings and notches, a sparse shell brighter toward the rim
      if (g.edgePx < 1) { put(fi, i, j, g.zf > Hz * 0.75 ? cols.core : cols.rim); continue; }
      if (g.edgePx < 2 && !g.floor) { if (bayer(i, j) < 0.6) put(fi, i, j, cols.rim, 230); continue; }
      const e = dialEdge(g.u + shift, g.v, cell);
      if (e < 0.11) { if (g.fres > 0.45 || bayer(i, j) < 0.55) put(fi, i, j, g.fres > 0.6 ? cols.edgeHi : cols.edge, 235); continue; }
      const dens = 0.05 + 0.42 * g.fres * g.fres;
      if (bayer(i + f, j) < dens) put(fi, i, j, g.fres > 0.7 ? cols.rim : cols.dome, 200);
    }
    fctx.putImageData(fi, 0, 0); bctx.putImageData(bi, 0, 0);
    out.front.push(fc); out.back.push(bc);
  }
  // the activation sphere: the silhouette, solid-dithered white
  const wc = makeCanvas(W, H), wctx = wc.getContext('2d'), wi = wctx.createImageData(W, H);
  for (const g of geo) if (bayer(g.i, g.j) < 0.7 || g.edgePx < 1.5) { const k = (g.j * W + g.i) * 4; wi.data[k] = 255; wi.data[k + 1] = 250; wi.data[k + 2] = 255; wi.data[k + 3] = 255; }
  wctx.putImageData(wi, 0, 0);
  out.white = wc;
  sprites.set(key, out);
  return out;
}

// ---------------------------------------------------------------- install
export function installLock(anime) {
  const fx = anime.fx, layer = anime.layer;
  if (!fx || !layer) return null;
  presets();
  installSfx();
  const recs = new Map();            // athlete -> { au, key, runs: Set, peak, peakUntil, awakePending }
  const domes = new Map();           // athlete -> { t0, R, Hz, on, raise, end, fade, hits: [], humT, em }
  const tosses = [];                 // { ball, em, t0, banked }
  const now = () => layer.now?.() ?? 0;
  const isLock = (p) => layer.styleOf?.(p)?.id === ID || p?.anime?.style?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0, speed: Math.hypot(p.vel?.x || 0, p.vel?.y || 0) });
  const anim = () => anime.anim;
  const lowMotion = () => !!fx.Q?.reducedMotion;
  const low = () => fx.Q?.quality === 'low';
  // UNBREAKABLE follows its wearer (directive 11): LOCK's own aura for a LOCK, a Zone-only aura for anyone else
  const zw = zoneWear(anime, { style: ID, name: 'lock', looks: { 'lock.unbreakable': () => ZONE_PROFILE } });
  const zoneAura = (p) => (zw.borrowed(p) ? zw.aura(p) : fx.auraOf(p));

  function rec(p) {
    let r = recs.get(p);
    if (!r) { r = { p, au: null, key: null, runs: new Set(), peak: 0, peakUntil: 0, awakePending: false }; recs.set(p, r); }
    return r;
  }
  const peak = (p, k, dur) => { const r = rec(p); r.peak = k; r.peakUntil = now() + dur; };
  function sync() {
    const t = now();
    for (const p of anime.world.athletes) {
      const on = isLock(p);
      let r = recs.get(p);
      if (!on) { if (r) { r.au?.detach(); recs.delete(p); } continue; }
      r = rec(p);
      const st = p.anime, awake = !!st?.awaken?.active, zone = !!st?.zone?.active && st.zone.id === 'lock.unbreakable';
      const key = `${awake ? 'A' : ''}${zone ? 'Z' : ''}`;
      if (!r.au || !r.au.alive) { r.au = fx.aura(p, PROFILES[key], 'hint'); r.key = key; }
      else if (r.key !== key) { r.au.setProfile(PROFILES[key]); r.key = key; }
      let lv = awake ? LEVELS.awakened : zone ? LEVELS.active : LEVELS.hint;
      if (r.runs.size || domes.get(p)?.on) lv = Math.max(lv, 0.62);
      if (t < r.peakUntil) lv = Math.max(lv, r.peak);
      r.au.setLevel(lv);
      if (r.awakePending && !anim()?.cinePlaying?.()) { r.awakePending = false; r.au.react('awakenOn', pt(p)); fx.sfx('lock.awakenBoom', p.pos.x, p.pos.y, { v: 0.5 }); }
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach(); recs.delete(p); }
    // the dome's hum, re-triggered while it stands
    for (const [p, d] of domes) {
      if (!d.on) continue;
      if (t >= d.humT) { d.humT = t + 0.9; fx.sfx('lock.hum', p.pos.x, p.pos.y, { v: 0.55 }); }
      if (!anime.world.athletes.includes(p)) { d.em?.stop(); domes.delete(p); }
    }
    // tossed balls: the violet ribbon, a flash where it meets the glass
    for (let i = tosses.length - 1; i >= 0; i--) {
      const T = tosses[i], b = T.ball;
      const gone = t - T.t0 > 2.5 || !anime.world.balls?.includes?.(b) && !(layer.engine?.balls || []).includes(b);
      if (!T.banked && T.hoop && Math.abs(b.x - T.hoop.boardX) < 0.7 && b.z > 9) {
        T.banked = true;
        fx.glow(b.x, b.y, b.z, { r: 2.6, col: P.rim, life: 0.25 });
        fx.ring(b.x, b.y, b.z, { kind: 'circle', r0: 0.3, r1: 2.4, life: 0.3, w: 2, cols: ['#ffffff', P.rim, P.electric], layer: 'air', squash: 1 });
        fx.burst('lock.impact', b.x, b.y, b.z, { n: 10 });
        fx.sfx('lock.bank', b.x, b.y, { v: 0.9 });
      }
      if (gone) { T.em?.stop(); tosses.splice(i, 1); }
    }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'lock fx sync'); } });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `lock fx ${type}`); } });

  // ability runs: the active level while one runs
  on('ability:start', (e) => { if (e.ab?.id?.startsWith('lock.') && e.who) rec(e.who).runs.add(e.run || e.ab.id); });
  on('ability:end', (e) => { if (e.who && recs.has(e.who)) recs.get(e.who).runs.delete(e.run || e.ab?.id); });
  on('ability:fail', (e) => { if (e.ab?.id?.startsWith('lock.') && e.who?.isPlayer) fx.sfx('lock.deny', e.who.pos.x, e.who.pos.y, { v: 0.5 }); });

  // ------------------------------------------------------------ HANDS UP: raise, stand, hits, expiry
  on('lock:fieldRaise', (e) => {
    const p = e.who; if (!p) return;
    const S = fieldSize(p);
    domes.get(p)?.em?.stop();
    domes.set(p, { t0: now(), R: S.R, Hz: S.Hz, on: true, raise: e.raise ?? C.handsUp.raise, dur: e.dur ?? C.handsUp.dur, end: null, why: null, hits: [], humT: now() + 0.3, em: null });
    anim()?.pose(p, 'handsUpWide', (e.raise ?? C.handsUp.raise) + (e.dur ?? C.handsUp.dur), { in: 0.12, out: 0.25 });
    fx.moveName('HANDS UP', { pal: [P.core, P.electric], rim: P.ink });
    fx.sfx('lock.fieldUp', p.pos.x, p.pos.y, { v: 1 });
    peak(p, LEVELS.max, 0.6);
  });
  on('lock:fieldOn', (e) => {
    const p = e.who, d = p && domes.get(p); if (!d) return;
    d.onT = now();
    fx.glow(p.pos.x, p.pos.y, 4, { r: d.R, col: P.core, life: 0.28 });
    fx.pulses(p.pos.x, p.pos.y, 0, { kind: 'circle', n: 2, gap: 0.08, r0: 0.5, r1: d.R + 1.5, life: 0.4, w: 3, cols: ['#ffffff', P.rim, P.deep] });
    fx.burst('lock.hex', p.pos.x, p.pos.y, 3, { n: low() ? 4 : 10, r: d.R * 0.8 });
    if (!lowMotion()) fx.shake(2, 0.15);
    d.em = fx.emitter('lock.stream', p, low() ? 4 : 10, { joint: 'head' });
  });
  on('lock:fieldHit', (e) => {
    const p = e.who, d = p && domes.get(p), at = e.at; if (!at) return;
    const k = Math.min(1.4, 0.5 + (e.speed || 8) / 30), block = e.kind === 'block';
    d?.hits.push({ t: now(), x: at.x, y: at.y, z: at.z });
    fx.impact({ x: at.x, y: at.y, z: at.z, dur: 0.07, flash: { r: 1.6 + k, col: P.core }, ring: { r1: 3 + k * 2, col: P.electric, w: 3 }, hitStop: block && !lowMotion() ? 0.05 : 0 });
    fx.ring(at.x, at.y, at.z, { kind: 'circle', r0: 0.3, r1: 2 + k, life: 0.35, w: 2, cols: ['#ffffff', P.electric, P.deep], layer: 'air', squash: 1 });
    fx.play([{ burst: 'lock.impact', n: Math.round(14 + k * 12) }, { burst: 'lock.streak', n: low() ? 3 : 8 }], { x: at.x, y: at.y, z: at.z, dir: e.n ? Math.atan2(e.n.y, e.n.x) : 0 });
    fx.sfx('lock.fieldHit', at.x, at.y, { v: 1, k });
    if (!lowMotion()) fx.shake(block ? 3 : 2, 0.15);
    fx.auraOf(p)?.react('block', { x: at.x, y: at.y, z: at.z });
    peak(p, LEVELS.max, 0.4);
    if (e.dunk && e.shooter) { fx.stamp('CRASH!', e.shooter.pos.x, e.shooter.pos.y, 7, { pal: [P.core, P.electric], rim: P.ink }); fx.label('!!!', e.shooter.pos.x, e.shooter.pos.y, 9, { pal: ['#ffffff', P.red] }); }
    else if (block) fx.stamp('BLOCKED', at.x, at.y, Math.max(6, at.z + 1), { pal: [P.core, P.electric], rim: P.ink });
    else { const by = e.ball?.by; if (by?.pos) fx.label('?!', by.pos.x, by.pos.y, 8, { pal: ['#ffffff', P.red] }); }
  });
  on('lock:fieldOff', (e) => {
    const p = e.who, d = p && domes.get(p); if (!d) return;
    d.on = false; d.end = now(); d.why = e.why; d.em?.stop(); d.em = null;
    fx.sfx('lock.fieldDown', p.pos.x, p.pos.y, { v: 0.8 });
    if (e.why !== 'time') fx.burst('lock.hex', p.pos.x, p.pos.y, 3, { n: low() ? 4 : 12, r: d.R * 0.7 });
    fx.ring(p.pos.x, p.pos.y, 0, { kind: 'circle', r0: d.R, r1: 0.4, life: 0.3, w: 2, cols: [P.rim, P.deep] });
  });

  // ------------------------------------------------------------ INTERCEPT: scan, target, capture, outlet
  on('ability:start', (e) => {
    if (e.ab?.id !== 'lock.intercept' || !e.who) return;
    const p = e.who;
    fx.pulses(p.pos.x, p.pos.y, 0, { kind: 'circle', n: 2, gap: 0.12, r0: 0.5, r1: C.intercept.range * 0.6, life: 0.5, w: 1, cols: [P.lavender, P.deep] });
    anim()?.pose(p, 'anticipationCrouch', 0.4, { in: 0.08, out: 0.12 });
    fx.sfx('lock.scan', p.pos.x, p.pos.y, { v: 0.7 });
  });
  on('lock:interceptLane', (e) => {
    const p = e.who, q = e.plan; if (!p || !q) return;
    fx.decal('glyph', q.x, q.y, { glyph: 'reticle', r: 1.4, n: 12, col: P.lavender, life: 0.6, spin: 1.2 });
    const b = e.ball;
    if (b) for (let i = 1; i <= 4; i++) { const u = i / 5; fx.glow(b.x + (q.x - b.x) * u, b.y + (q.y - b.y) * u, (b.z + q.z) / 2, { r: 0.6, col: P.electric, life: 0.25 + u * 0.2 }); }
    anim()?.pose(p, 'reachSteal', 0.35, { at: { x: q.x, y: q.y, z: q.z }, in: 0.05, out: 0.15 });
  });
  on('ball:intercept', (e) => {
    const p = e.by, at = e.at; if (!p || !at || !isLock(p)) return;
    fx.impact({ x: at.x, y: at.y, z: at.z, dur: 0.09, flash: { r: 2.6, col: P.core }, ring: { r1: 5, col: P.electric, w: 3 }, hitStop: lowMotion() ? 0 : 0.07 });
    fx.ring(at.x, at.y, at.z, { kind: 'circle', r0: 0.4, r1: 3, life: 0.4, w: 3, cols: ['#ffffff', P.electric, P.deep], layer: 'air', squash: 1 });
    fx.pulses(p.pos.x, p.pos.y, 0, { kind: 'circle', n: 3, gap: 0.07, r1: 4.5, w: 2, cols: ['#ffffff', P.electric, P.magenta] });
    const d = e.vin ? Math.atan2(e.vin.y, e.vin.x) : 0;
    fx.play([{ burst: 'lock.impact', n: 24 }, { burst: 'lock.streak', n: 8, dir: d, spread: 0.5 }], { ...at, dir: d });
    fx.auraOf(p)?.react('steal', { ...at, dir: d });
    fx.moveName('INTERCEPT', { pal: [P.core, P.electric], rim: P.ink });
    if (e.from?.pos) fx.label('?!', e.from.pos.x, e.from.pos.y, 8, { pal: ['#ffffff', P.red] });
    fx.sfx('lock.capture', at.x, at.y, { v: 1 });
    if (!lowMotion()) fx.shake(3, 0.2);
    peak(p, LEVELS.max, 0.6);
  });
  on('lock:outlet', (e) => {
    const p = e.who; if (!p) return;
    const d = e.to ? Math.atan2(e.to.pos.y - p.pos.y, e.to.pos.x - p.pos.x) : p.facing;
    fx.play([{ ring: { kind: 'directional', r0: 0.4, r1: 2.6, life: 0.2, w: 2, cols: ['#ffffff', P.electric] } }, { burst: 'lock.streak', n: 6, dir: d, spread: 0.3 }], { ...pt(p, 4), dir: d });
    fx.sfx('lock.outlet', p.pos.x, p.pos.y, { v: 0.8 });
  });

  // ------------------------------------------------------------ CLAMPS: lock on, strike, recover / toss
  on('lock:clampsLock', (e) => {
    const p = e.who, v = e.target; if (!p || !v) return;
    fx.ring(v.pos.x, v.pos.y, 0, { kind: 'circle', r0: 4.5, r1: 0.8, life: C.clamps.lock + 0.08, w: 2, cols: [P.lavender, P.electric, P.deep] });
    fx.ring(v.pos.x, v.pos.y, 0, { kind: 'rays', r0: 6, r1: 1.2, n: 8, life: C.clamps.lock + 0.05, w: 1, cols: [P.electric, P.deep] });
    fx.decal('glyph', v.pos.x, v.pos.y, { glyph: 'ticks', r: 1.8, n: 12, col: P.rim, life: 1.2, spin: -1.5 });
    anim()?.pose(p, 'anticipationCrouch', C.clamps.lock, { in: 0.05, out: 0.05 });
    fx.afterimage(p, P.electric, { life: 0.25, alpha: 0.6, add: true });
    fx.moveName('CLAMPS', { pal: [P.core, P.flood], rim: P.ink });
    fx.sfx('lock.clampsLock', p.pos.x, p.pos.y, { v: 1 });
    peak(p, LEVELS.max, 1);
  });
  on('lock:clampsStrike', (e) => {
    const p = e.who, v = e.target; if (!p || !v) return;
    const at = { x: (p.pos.x + v.pos.x) / 2, y: (p.pos.y + v.pos.y) / 2, z: 3.5 };
    anim()?.pose(p, 'reachSteal', 0.3, { at: { x: v.pos.x, y: v.pos.y, z: 3.5 }, in: 0.03, out: 0.15 });
    fx.impact({ x: at.x, y: at.y, z: at.z, dur: 0.11, bg: lowMotion() ? undefined : P.ink, who: [p, v], silCol: '#05020c', lines: { n: 24, col: P.flood, inner: 0.3 }, flash: { r: 2.8, col: P.core }, hitStop: lowMotion() ? 0 : 0.08 });
    fx.play([{ burst: 'lock.impact', n: 26 }, { burst: 'lock.chain', n: low() ? 6 : 12 }, { pulses: { kind: 'circle', n: 3, gap: 0.06, r1: 4, w: 3, cols: ['#ffffff', P.flood, P.deep] } }, { decal: 'crack', r: 2.6, branches: 7, life: 2.4, col: P.ink, col2: P.flood, w: 2 }], at);
    fx.auraOf(p)?.react('steal', at);
    fx.stamp('CLAMPED', v.pos.x, v.pos.y, 7.5, { pal: [P.core, P.flood], rim: P.ink });
    fx.label('!!!', v.pos.x, v.pos.y, 9.5, { pal: ['#ffffff', P.red] });
    fx.sfx('lock.clampsStrike', at.x, at.y, { v: 1 });
    if (!lowMotion()) fx.shake(4, 0.25);
  });
  on('lock:clampsRecover', (e) => { const p = e.who; if (p) { fx.burst('lock.impact', p.pos.x, p.pos.y, 3, { n: 10 }); fx.pulses(p.pos.x, p.pos.y, 0, { kind: 'circle', n: 2, r1: 2.5, w: 2, cols: ['#ffffff', P.electric] }); } });
  on('lock:clampsToss', (e) => {
    const p = e.who; if (!p) return;
    if (e.how === 'bank' && e.ball) {
      tosses.push({ ball: e.ball, t0: now(), hoop: layer.engine?.attackHoop?.(p), banked: false, em: fx.emitter('lock.ribbon', e.ball, low() ? 30 : 70, {}) });
      fx.moveName('OFF THE GLASS', { pal: [P.core, P.rim], rim: P.ink });
    }
    if (e.how !== 'keep') fx.sfx('lock.outlet', p.pos.x, p.pos.y, { v: 0.8 });
  });
  on('status:apply', (e) => {
    const s = e.status, q = e.who;
    if (!s || e.refreshed || !q || s.id !== 'lock.clamped') return;
    anim()?.react?.stunned(q, s.dur ?? C.clamps.stun);
  });

  // ------------------------------------------------------------ UNBREAKABLE: the zone, resists, dunk blocks
  on('zone:on', (e) => { if (e.who && zw.on(e.who)) { zoneAura(e.who)?.react('zoneOn', pt(e.who)); fx.moveName('UNBREAKABLE', { pal: ['#ffffff', '#7fa0ff'], rim: P.ink }); fx.sfx('lock.zoneOn', e.who.pos.x, e.who.pos.y, { v: 0.9 }); } });
  on('zone:off', (e) => { if (e.who && e.zone?.id === 'lock.unbreakable') fx.sfx('lock.fieldDown', e.who.pos.x, e.who.pos.y, { v: 0.4 }); });
  on('status:resist', (e) => { if (e.cause === 'failedStealAnkle') resist(e.who, e.status?.by, true); });
  // the street engine's failed reach + crossover held off (lock/index.js ankleGuard): the same shield
  on('lock:unbreakableHold', (e) => resist(e.who, e.by));
  function resist(p, by, crash = false) {
    if (!p || !(isLock(p) || zw.on(p))) return;
    anim()?.react?.resist(p, { dir: by || null, dur: 0.6 });
    fx.play([{ pulses: { kind: 'circle', n: 3, gap: 0.06, r1: 2.8, w: 3, cols: ['#ffffff', '#7fa0ff', P.shield] } }, { burst: 'lock.shield', n: 8 }, { glow: { r: 2, col: '#7fa0ff', life: 0.2 }, dz: 3 }], pt(p));
    fx.label('UNBREAKABLE', p.pos.x, p.pos.y, 8, { pal: ['#ffffff', '#7fa0ff'] });
    if (crash && by?.pos) fx.stamp('CRASH!', by.pos.x, by.pos.y, 6, { pal: ['#ffe9a3', P.red], rim: P.ink });
    fx.sfx('lock.resist', p.pos.x, p.pos.y, { v: 1 });
  }
  on('lock:unbreakableBlock', (e) => {
    const p = e.who, at = e.at; if (!p || !at) return;
    fx.impact({ x: at.x, y: at.y, z: at.z, dur: 0.09, flash: { r: 2.4, col: '#ffffff' }, ring: { r1: 4, col: '#7fa0ff', w: 3 }, hitStop: lowMotion() ? 0 : 0.06 });
    zoneAura(p)?.react('block', at);
    fx.stamp('BLOCKED', at.x, at.y, Math.max(7, at.z + 1), { pal: ['#ffffff', '#7fa0ff'], rim: P.ink });
    fx.sfx('lock.fieldHit', at.x, at.y, { v: 1, k: 1.3 });
  });
  // an ordinary hand block by a LOCK (not the dome: that one has its own impact)
  on('ball:block', (e) => {
    const p = e.by; if (!p || !isLock(p) || !e.at) return;
    if (e.ball?.lockHit && now() - e.ball.lockHit.t < 0.05) return;
    fx.auraOf(p)?.react('block', e.at);
    fx.stamp('BLOCKED', e.at.x, e.at.y, Math.max(6, e.at.z + 1), { pal: [P.core, P.electric], rim: P.ink });
    fx.sfx('lock.fieldHit', e.at.x, e.at.y, { v: 0.7, k: 0.8 });
  });
  // possessions a LOCK takes by an ordinary steal
  on('possession', (e) => { if (e.who && isLock(e.who) && e.to === e.who && e.from && e.how === 'steal') fx.auraOf(e.who)?.react('steal', pt(e.who, 3)); });
  on('ankle', (e) => { if (e.by && isLock(e.by) && e.victim) fx.auraOf(e.by)?.react('ankle', pt(e.victim)); });
  on('ball:release', (e) => { if (e.who && isLock(e.who)) fx.auraOf(e.who)?.react(e.kind === 'dunk' ? 'dunk' : 'release', pt(e.who)); });

  // ------------------------------------------------------------ ONLY DEFENDER
  const cine = installCine(anime);
  on('awaken:start', (e) => { if (e.who && isLock(e.who)) rec(e.who).awakePending = true; });
  on('awaken:end', (e) => { if (e.who && recs.has(e.who)) { fx.ring(e.who.pos.x, e.who.pos.y, 0, { kind: 'circle', r0: 3, r1: 0.5, life: 0.4, w: 2, cols: [P.flood, P.deep] }); fx.sfx('lock.fieldDown', e.who.pos.x, e.who.pos.y, { v: 0.5 }); } });
  on('layer:reset', () => { for (const d of domes.values()) d.em?.stop(); domes.clear(); for (const T of tosses) T.em?.stop(); tosses.length = 0; });

  // ------------------------------------------------------------ the dome's own draw hooks
  const frames = () => (low() ? 1 : 8);
  function domeState(p, d, t) {
    // -> { k: 0..1 reveal, a: alpha, white: 0..1, flicker } or null
    const age = t - d.t0;
    if (d.on) {
      if (age < d.raise) return { k: age / d.raise, a: 1, white: 1 - age / d.raise };
      const left = d.raise + d.dur - age, white = d.onT != null ? Math.max(0, 1 - (t - d.onT) / 0.12) : 0;
      const flick = left < 0.6 && hsh(Math.floor(t * 30)) < (0.6 - left) * 0.8;
      return { k: 1, a: flick ? 0.33 : 1, white, flicker: flick };
    }
    const fa = t - d.end, fade = C.handsUp.fade;
    if (fa > fade) return null;
    const u = fa / fade;
    return { k: d.why === 'time' ? 1 - u * 0.5 : 1, a: u < 0.33 ? 1 : u < 0.66 ? 0.66 : 0.33, white: 0, shatter: d.why !== 'time' };
  }
  const scr = (x, y, z = 0) => ({ X: Math.round(x * PPF), Y: Math.round((y - z * HZ) * PPF) });
  function drawDome(ctx, which) {
    const t = now();
    for (const [p, d] of domes) {
      const s = domeState(p, d, t);
      if (!s) { if (!d.on) domes.delete(p); continue; }
      const S = buildSprites(d.R, d.Hz, frames());
      const f = Math.floor(t / 0.15) % S.front.length;
      const o = scr(p.pos.x, p.pos.y), X0 = o.X - Math.round(S.cx), Y0 = o.Y - S.top;
      // the reveal: the dome grows up from the floor (rows from the bottom); a dissolve shrinks it back down
      const rows = Math.max(1, Math.round(S.H * s.k)), sy = S.H - rows;
      ctx.globalAlpha = s.a;
      const img = which === 'ground' ? S.back[f] : S.front[f];
      ctx.drawImage(img, 0, sy, S.W, rows, X0, Y0 + sy, S.W, rows);
      if (which === 'air' && s.white > 0) { ctx.globalAlpha = s.white > 0.5 ? 1 : 0.5; ctx.drawImage(S.white, 0, sy, S.W, rows, X0, Y0 + sy, S.W, rows); }
      ctx.globalAlpha = 1;
      if (which !== 'air' || !d.on) continue;
      // magenta flame tongues along the near floor ring (deterministic per time quantum)
      const q = Math.floor(t * 18), nW = low() ? 4 : 9;
      for (let i = 0; i < nW; i++) {
        const a = (i + 0.5) / nW * Math.PI + (hsh(q * 7 + i) - 0.5) * 0.25, fx0 = p.pos.x + Math.cos(a) * d.R, fy0 = p.pos.y + Math.sin(a) * d.R;
        const b = scr(fx0, fy0), h = 3 + Math.floor(hsh(q * 13 + i) * 7);
        for (let j = 0; j < h; j++) { ctx.fillStyle = j < 1 ? P.core : j < h * 0.5 ? P.flame : P.magenta; ctx.fillRect(b.X + Math.round(Math.sin(j * 0.9 + i + q * 0.5) * (j / h) * 2), b.Y - j, 1, 1); }
      }
      // the hit segments: a notched ring where something struck (a dial's notches), for 0.25 s
      for (let i = d.hits.length - 1; i >= 0; i--) {
        const H = d.hits[i], age = t - H.t;
        if (age > 0.25) { d.hits.splice(i, 1); continue; }
        const c = scr(H.x, H.y, H.z), r = 3 + Math.round(age * 40);
        ctx.fillStyle = age < 0.08 ? '#ffffff' : P.lavender;
        const nP = Math.max(12, Math.round(r * 2 * Math.PI));
        for (let m = 0; m < nP; m++) { const a = m / nP * Math.PI * 2; ctx.fillRect(c.X + Math.round(Math.cos(a) * r), c.Y + Math.round(Math.sin(a) * r * 0.8), 1, 1); }
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a) * 0.8; for (let m = 1; m <= 2; m++) ctx.fillRect(c.X + Math.round(ca * (r - m)), c.Y + Math.round(sa * (r - m)), 1, 1); }
      }
    }
  }
  const hookGround = (ctx) => { try { drawDome(ctx, 'ground'); } catch (e) { layer.report?.(e, 'lock dome ground'); } };
  const hookAir = (ctx) => { try { drawDome(ctx, 'air'); } catch (e) { layer.report?.(e, 'lock dome air'); } };
  anime.hooks.draw.ground.push(hookGround);
  anime.hooks.draw.air.unshift(hookAir);               // (before fx's air layer: impact sparks stay on top of the shell)

  sync();
  return { recs, domes, profiles: PROFILES, cine, zones: zw, sprites: (R, Hz) => buildSprites(R, Hz, frames()) };
}
