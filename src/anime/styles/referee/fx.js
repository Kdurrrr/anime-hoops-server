// REFEREE presentation (request 13 s.14 "Visual identity"; docs/anime/referee.md): black, white, silver, yellow-gold and
// small red warning accents. Whistle cues, formal geometric markings and decisive contact effects. FOUL is drawn as
// exactly the volume the sim stops shots in (FOUL.r round him): a thin white floor circle, a few straight-edged
// latitude rings and fixed meridians (a geometric sphere), a very faint light inside, and the section of the boundary
// nearest a stopped shot brightening with a short yellow-red accent. The props (a rulebook with real thickness, a court
// bench on two legs) are pixel objects on the floor, set where the sim put them. No figures, no faces, no audience:
// lines, light, props and his own body. Every move is drawn from the 'referee:*' events (exact sim positions) through
// the cue registry. Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, FOUL, TECH } from './config.js';
import { defineV } from '../../fx/prims.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './ult.js';

const TAU = Math.PI * 2, HAND = 1.9, HEAD = 3.4, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const rimAt = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('referee.mote', { kind: 'spark', colors: ['#ffffff', C.silver, C.gold], core: '#ffffff', life: [0.25, 0.4], size: [0.02, 0.03], speed: [0.1, 0.4], up: [0.8, 1.8], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('referee.spark', { kind: 'spark', colors: ['#ffffff', C.pale, C.gold], core: '#ffffff', life: [0.14, 0.28], size: [0.02, 0.04], speed: [2, 5], up: [1, 3.5], gravity: 12, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('referee.flash', { kind: 'flare', colors: ['#ffffff', C.pale], core: '#ffffff', life: [0.07, 0.11], size: [0.3, 0.42], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('referee.contact', { kind: 'flare', colors: ['#ffffff', C.gold], core: '#ffffff', life: [0.06, 0.1], size: [0.18, 0.26], alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('referee.floor', { kind: 'shock', colors: ['#ffffff', C.pale, C.gold], core: '#ffffff', life: [0.14, 0.2], size: [0.5, 0.65], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('referee.press', { kind: 'shock', colors: ['#ffffff', C.silver, C.steel], core: '#ffffff', life: [0.18, 0.24], size: [0.7, 0.9], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('referee.burst', { kind: 'fring', gaps: 6, colors: ['#ffffff', C.pale, C.gold, C.silver], core: '#ffffff', life: [0.26, 0.34], size: [1.0, 1.3], sizeCurve: 'easeOutCubic', w: 0.045, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('referee.wave', { kind: 'fring', gaps: 8, colors: ['#ffffff', C.silver, C.steel], core: '#ffffff', life: [0.36, 0.44], size: [1.6, 2.0], sizeCurve: 'easeOutCubic', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('referee.quake', { kind: 'shock', colors: ['#ffffff', C.silver, C.black], core: '#ffffff', life: [0.4, 0.5], size: [2.2, 2.6], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('referee.warn', { kind: 'fring', gaps: 4, colors: [C.red, C.gold, '#ffffff'], core: '#ffffff', life: [0.2, 0.28], size: [0.4, 0.55], w: 0.02, spin: [3, 5], alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('referee.stun', { kind: 'fring', gaps: 4, colors: ['#ffffff', C.gold], core: '#ffffff', life: [0.32, 0.42], size: [0.35, 0.45], w: 0.02, spin: [3, 4], alpha: 'fadeOut', layer: 'air' });
  defineV('referee.page', { kind: 'poly', sides: 4, colors: [C.page, '#ffffff', C.silver], life: [0.3, 0.55], size: [0.07, 0.11], speed: [1.5, 4], up: [1.5, 3.5], gravity: 7, spin: [4, 9], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('referee.chip', { kind: 'poly', sides: 4, colors: [C.black, C.steel, C.silver], life: [0.3, 0.5], size: [0.05, 0.09], speed: [2, 6], up: [2, 5], gravity: 16, spin: [5, 10], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('referee.streak', { kind: 'streak', colors: ['#ffffff', C.silver, C.gold], life: [0.1, 0.18], len: [0.6, 1.1], speed: [8, 14], dir: 'with', spread: 0.2, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('referee.dust', { kind: 'smoke', colors: ['#8a8a8a', '#3a3a3e'], life: [0.3, 0.55], size: [0.2, 0.45], speed: [0.6, 1.8], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('referee.ghost', { kind: 'afterimage', colors: ['#ffffff'], life: [0.2, 0.3], alphaMax: 0.4 });
}

// the aura on every REFEREE wearer: a black disc with a thin white edge, a few silver-gold motes; the awakened form adds
// a slow white ring (formal, restrained: no flames)
// (q14 aura, fx.md s.18) SPATIAL, but ruled: no tears in space - the court's own LINES. Thin square boundary frames
// (4 sides, white / black / silver) turning slowly round him like a court drawn and redrawn, no seams, no refraction;
// and grey REPLAY STILLS (an atmospheric ghost on a steady clock, not a smear) left behind when he moves, as if every
// step of his were being reviewed. Quiet standing (one faint frame), crisp on the sprint, two frames awakened. The
// shared flame tongue, the pressure disc and the ring are gone; the white-black foot blade stays.
function auraProfile(awake) {
  const P = {
    id: awake ? 'referee.awake' : 'referee', blend: 3, restrain: 1.9, style: 'referee', palette: C, awakened: awake,
    clocks: { fast: 6, med: 1.0, slow: 0.1, slowDepth: 0.12, expand: 0.05 },
    base: {
      outline: { cols: [C.black, '#ffffff'], thick: [0.2, awake ? 0.5 : 0.35], pulse: 0.5, protrude: [1, awake ? 2 : 1], alpha: [0.4, awake ? 0.9 : 0.65], add: false },
      tongues: [],
      light: { col: '#ffffff', r: [0.7, awake ? 1.3 : 1.0], k: [0.04, awake ? 0.14 : 0.08] },
    },
    family: [
      { type: 'spatial', seams: 0, seamLen: [0.5, 0.8], curve: 0, life: [0.5, 0.8], r: [0.8, awake ? 1.15 : 1.0], h: [0.05, awake ? 1.6 : 1.1], open: 1, refract: 0, layers: awake ? [1, 2] : [1, 1], sides: 4, spin: 0.08, fill: 0, compress: 0.05, cols: ['#ffffff', C.black, C.silver], front: 0.5 },
      { type: 'atmospheric', mist: null, smoke: null, light: null, ghost: { col: '#9a9a9e', every: awake ? 0.16 : 0.24, life: 0.36, alpha: awake ? 0.42 : 0.3, minSpeed: awake ? 6 : 8 }, front: 0.3 },
    ],
    states: { idle: 0.25, walk: 0.4, sprint: 0.85, dribble: 0.6, ability: 0.55, awakened: 0.2 },
    bendGain: 0.6,                               // an official: it barely leans
    comps: [
      { type: 'emit', def: 'referee.mote', rate: [0.5, awake ? 3 : 2], at: 'body', clock: 'med' },
    ],
    trail: { style: 'blade', joint: 'feet', cols: ['#ffffff', C.silver, C.black], core: '#ffffff', width: 0.13, life: 0.22, minSpeed: 6, maxSpeed: 15, k: [0.3, 1] },
    motion: { tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'referee.ghost', n: 1 }] } },
    react: { takeoff: [{ v: 'referee.floor', scale: 0.8 }], land: [{ v: 'referee.contact', n: 1 }, { v: 'referee.dust', n: 2 }] },
    impacts: {},
  };
  return P;
}

// ------------------------------------------------------------ pixel props (world feet -> the floor's pixels)
// fill the rectangle L x W (along ang / across) centred on (cx, cy) at height z, pixel by pixel; col(u, v) -> colour|null
function slab(c, cx, cy, z, ang, L, W, col, alpha = 1) {
  const co = Math.cos(ang), si = Math.sin(ang), hx = (Math.abs(co) * L + Math.abs(si) * W) / 2, hy = (Math.abs(si) * L + Math.abs(co) * W) / 2;
  const a = W2S(cx - hx, cy - hy, z), b = W2S(cx + hx, cy + hy, z);
  c.globalAlpha = alpha;
  for (let sy = a.y; sy <= b.y; sy++) {
    for (let sx = a.x; sx <= b.x; sx++) {
      const x = (sx + 0.5) / PPF - cx, y = (sy + 0.5) / PPF + z * HZ - cy;
      const u = x * co + y * si, v = -x * si + y * co;
      if (Math.abs(u) > L / 2 || Math.abs(v) > W / 2) continue;
      const k = col(u, v);
      if (!k) continue;
      c.fillStyle = k; c.fillRect(sx, sy, 1, 1);
    }
  }
}
// the rulebook: a closed hardback (L x W, a real thickness), pages showing on its edges, a dark spine, one gold band,
// a soft shadow, dropped in from a little height
function drawBook(c, B, z, alpha) {
  const L = 1.5, W = 1.05, TH = 0.3, step = 1 / (PPF * HZ);
  slab(c, B.x + 0.12, B.y + 0.12, 0, B.ang, L + 0.2, W + 0.2, (u, v) => ((Math.round(u * 8) + Math.round(v * 8)) & 1 ? '#000000' : null), 0.35 * alpha);
  for (let h = 0; h < TH; h += step) slab(c, B.x, B.y, z + h, B.ang, L, W, (u, v) => (v < -W / 2 + 0.16 ? C.black : Math.round(h / step) % 2 ? C.page : '#d9cfb4'), alpha);
  slab(c, B.x, B.y, z + TH, B.ang, L, W, (u, v) => {
    if (v < -W / 2 + 0.16) return C.black;                                       // the spine
    if (Math.abs(u) > L / 2 - 0.08 || v > W / 2 - 0.08) return '#4a1015';        // the cover's edge
    if (Math.abs(u - 0.32) < 0.06) return C.gold;                                // one gold band
    if (u < -L / 2 + 0.3 && v > W / 2 - 0.35) return '#a83a40';                  // a highlight corner
    return C.book;
  }, alpha);
  c.globalAlpha = 1;
}
// the court bench: a dark seat plank on two silver legs (a seat 1.5 ft up), its shadow
function drawBench(c, B, alpha) {
  const L = 3.4, W = 0.8, Z = 1.5, TH = 0.22, step = 1 / (PPF * HZ);
  slab(c, B.x + 0.2, B.y + 0.25, 0, B.ang, L, W + 0.2, (u, v) => ((Math.round(u * 8) + Math.round(v * 8)) & 1 ? '#000000' : null), 0.35 * alpha);
  // the legs: two posts from the floor to the seat
  for (const s of [-1, 1]) {
    const lx = B.x + Math.cos(B.ang) * s * (L / 2 - 0.35), ly = B.y + Math.sin(B.ang) * s * (L / 2 - 0.35);
    for (let h = 0; h < Z; h += step) slab(c, lx, ly, h, B.ang, 0.22, 0.5, (u, v) => (v > 0.1 ? C.steel : C.silver), alpha);
  }
  for (let h = 0; h < TH; h += step) slab(c, B.x, B.y, Z + h, B.ang, L, W, () => '#5a351b', alpha);
  // the seat: wooden planks (three, dark seams between them) with a light edge - a court-side bench, readable on any floor
  slab(c, B.x, B.y, Z + TH, B.ang, L, W, (u, v) => (Math.abs(u) > L / 2 - 0.08 || Math.abs(v) > W / 2 - 0.08 ? '#d9a46a' : Math.abs(Math.abs(v) - W / 6) < 0.05 ? '#4a2c16' : v < -W / 6 ? '#7c4a26' : '#9a6234'), alpha);
  c.globalAlpha = 1;
}
// a 1-px line between two screen points
function line(c, a, b, col, alpha) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
  c.globalAlpha = alpha; c.fillStyle = col;
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n), 1, 1);
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isMe = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v?.y ?? 0, v?.x ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const say = (p, text, pal = ['#ffffff', C.gold], z = 7.5) => { if (!text) return; try { fx.label?.(text, p.pos.x, p.pos.y, z, { pal, follow: p }); } catch { /* */ } };
  const mine = (p) => p === anime.player;

  // ------------------------------------------------------------ the aura on every REFEREE wearer
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'referee.technical';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('referee.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
    for (const [p] of spheres) if (!anime.world.athletes.includes(p)) spheres.delete(p);
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'referee fx sync'); } });

  // ------------------------------------------------------------ per-move handles
  const ghosts = new Map(), trails = new Set();
  const ghostOn = (p, col, dur, every = 0.05) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every, life: 0.26, alpha: 0.42, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // thin threads behind the REAL ball (never hiding it)
  const SHOT_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.pale, C.gold], core: '#ffffff', width: 0.05, life: 0.22, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const AIR_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.silver, C.black], core: '#ffffff', width: 0.05, life: 0.2, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const ballTrail = (spec, ms) => { const ball = anime.world?.balls?.find?.((b) => !b.heldBy) || anime.world?.balls?.[0] || null; if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, spec); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  const rimOfP = (p) => pt(rimAt(layer.engine?.attackHoop?.(p)));
  // the props: books and benches on the floor (sim positions; sim-time lifetimes)
  const books = [], benches = [];
  // the Foul spheres: p -> { t0, t1, r, hits: [{ t0, x, y, z }] }
  const spheres = new Map();

  // the heavy monochrome dunk impact (Book Dunk, You Ladies Alright?)
  function slam(cx, p, A, big = false) {
    const R = rimOfP(p) || A;
    cx.play([{ v: 'referee.flash', n: 1 }, { v: 'referee.streak', n: big ? 10 : 7 }, { v: 'referee.burst', n: 1, scale: big ? 1.1 : 0.8 }, { v: 'referee.spark', n: 6 }], R);
    // the crater under the rim: white pressure waves, debris, dust
    const G = { x: R.x, y: R.y, z: 0 };
    cx.play([{ v: 'referee.quake', n: 1, scale: big ? 1.1 : 0.85 }, { v: 'referee.wave', n: 1, scale: big ? 1.1 : 0.8 }, { v: 'referee.chip', n: big ? 10 : 6 }, { v: 'referee.dust', n: big ? 5 : 3 }], G);
    sfx('referee.slam', p, { v: big ? 1 : 0.9 });
  }

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    if (!seen(p) && S !== 'call' && S !== 'off') return;
    switch (e.type) {
      case 'referee:bookDunk':
        if (S === 'drib') { ghostOn(p, '#ffffff', 0.45); v3.speedLines(pt(e.at, 1.4), { dir: ang(e.dir), n: 6, col: C.silver, core: '#ffffff' }); cx.play([{ v: 'referee.contact', n: 1 }], A); sfx('referee.step', p, { v: 0.6 }); }
        else if (S === 'book') {
          books.push({ ...e.book, t0: now(), life: e.life || 1.4 });
          cx.play([{ v: 'referee.floor', n: 1 }, { v: 'referee.page', n: 6, z: 0.4 }, { v: 'referee.contact', n: 1 }], pt(e.book));
          sfx('referee.pages', p, { v: 0.7 }); sfx('referee.bookSlap', p, { v: 0.8 });
        } else if (S === 'takeoff') {
          ghostOn(p, '#ffffff', 0.7, 0.04);
          cx.play([{ v: 'referee.burst', n: 1 }, { v: 'referee.floor', n: 1 }, { v: 'referee.page', n: 4, z: 0.5 }, { v: 'referee.spark', n: 4, z: 0.4 }], A);
          ballTrail(AIR_TRAIL, 900); sfx('referee.launch', p, { v: 0.9 });
        } else if (S === 'rim') { ghostOff(p); slam(cx, p, A); }
        else if (S === 'blocked') ghostOff(p);
        else if (S === 'score') cx.play([{ v: 'referee.spark', n: 6, z: 1 }], A);
        break;
      case 'referee:foul':
        if (S === 'on') {
          spheres.set(p, { t0: now(), t1: now() + (e.dur || FOUL.dur), r: e.r || FOUL.r, hits: [] });
          cx.play([{ v: 'referee.wave', n: 1, scale: 0.9 }, { v: 'referee.contact', n: 1 }], A);
          sfx('referee.whistle', p, { v: 0.9 }); sfx('referee.sphere', p, { v: 0.6 });
          if (mine(p)) say(p, e.toast);
        } else if (S === 'stop') {
          const d = spheres.get(p); if (d) d.hits.push({ t0: now(), x: e.at?.x ?? p.pos.x, y: e.at?.y ?? p.pos.y, z: e.at?.z ?? 6 });
          // the stopped ball: a white flash where it was, the short yellow-red warning accent
          cx.play([{ v: 'referee.flash', n: 1 }, { v: 'referee.warn', n: 2 }, { v: 'referee.spark', n: 5 }], pt(e.at) || A);
          sfx('referee.stop', p, { v: 1 });
        } else if (S === 'off') {
          const d = spheres.get(p); if (d) d.t1 = Math.min(d.t1, now() + 0.25);
          sfx('referee.sphereOff', p, { v: 0.5 });
          // (a stop ends it early, while the first toast is still up: the second stacks above it, like the game's toasts)
          if (mine(p)) say(p, e.toast, ['#d9d9d9', C.steel], e.stops ? 11 : 7.5);
        }
        break;
      case 'referee:bench':
        if (S === 'sit') {
          benches.push({ ...e.bench, t0: now(), life: e.life || 1 });
          cx.play([{ v: 'referee.press', n: 1 }, { v: 'referee.contact', n: 1 }], A);
          sfx('referee.bench', p, { v: 0.8 });
        } else if (S === 'dash') {
          ghostOn(p, '#ffffff', 0.34, 0.04);
          v3.speedLines(pt(e.at, 1.2), { dir: ang(e.dir), n: 7, col: C.black, core: '#ffffff' });
          cx.play([{ v: 'referee.press', n: 1, scale: 0.8 }, { v: 'referee.streak', n: 4, z: 1 }], { ...A, dir: ang(e.dir) });
          sfx('referee.burst', p, { v: 0.8 });
        } else if (S === 'stun') {
          ghostOff(p);
          cx.play([{ v: 'referee.press', n: 1 }], A);
          for (const q of e.victims || []) cx.play([{ v: 'referee.stun', n: 1, z: HEAD + 0.4 }, { v: 'referee.spark', n: 4, z: CHEST }], pt(q.pos), q);
          if (e.victims?.length) sfx('referee.stun', p, { v: 0.7 });
        }
        break;
      case 'referee:youLadiesAlright':
        if (S === 'look') { say(p, e.toast); cx.play([{ v: 'referee.contact', n: 1 }], A); sfx('referee.whistleShort', p, { v: 0.6 }); }
        else if (S === 'pass') {
          ghostOn(p, n2(e.n), 0.4, 0.035);
          v3.speedLines(pt(e.at, 1.4), { dir: ang({ x: (e.to?.x ?? 0) - (e.at?.x ?? 0), y: (e.to?.y ?? 0) - (e.at?.y ?? 0) }), n: 7, col: C.silver, core: '#ffffff' });
          // (his three lines come fast: each stacks above the last, like the game's toasts)
          if (e.n === 1) say(p, e.toast, undefined, 9.8);
          sfx('referee.step', p, { v: 0.8 });
        } else if (S === 'cut') {
          cx.play([{ v: 'referee.floor', n: 1 }, { v: 'referee.contact', n: 1 }], A);
          if (e.victim) cx.play([{ v: 'referee.stun', n: 1, z: HEAD + 0.4 }, { v: 'referee.spark', n: 4, z: CHEST }], pt(e.victimAt), e.victim);
          sfx('referee.burst', p, { v: 0.8 });
        } else if (S === 'gather') {
          if (e.victim) cx.play([{ v: 'referee.stun', n: 1, z: HEAD + 0.4 }, { v: 'referee.spark', n: 4, z: CHEST }], pt(e.victimAt), e.victim);
          cx.play([{ v: 'referee.floor', n: 1 }], A);
          say(p, e.toast, undefined, 12.1);
        } else if (S === 'takeoff') { ghostOn(p, '#ffffff', 0.7, 0.035); cx.play([{ v: 'referee.burst', n: 1 }, { v: 'referee.spark', n: 5, z: 0.4 }], A); ballTrail(AIR_TRAIL, 900); sfx('referee.launch', p, { v: 1 }); }
        else if (S === 'rim') { ghostOff(p); slam(cx, p, A, true); }
        else if (S === 'blocked') ghostOff(p);
        else if (S === 'score') { cx.play([{ v: 'referee.spark', n: 8, z: 1 }], A); sfx('referee.score', p, { v: 0.8 }); }
        break;
      case 'referee:threeStepShot':
        if (S === 'step') {
          // each dribble: a small floor contact, brighter every time (the third gold)
          const k = e.n || 1;
          cx.play([{ v: k >= 3 ? 'referee.floor' : 'referee.contact', n: 1, scale: 0.6 + 0.25 * k }, { v: 'referee.spark', n: k + 1, z: 0.3 }], A);
          sfx('referee.step', p, { v: 0.5 + 0.15 * k });
        } else if (S === 'release') { cx.play([{ v: 'referee.contact', n: 1, z: 7 }], A); ballTrail(SHOT_TRAIL, 2200); sfx('referee.release', p, { v: 0.8 }); }
        else if (S === 'score') { cx.play([{ v: 'referee.spark', n: 8, z: 1 }], A); sfx('referee.score', p, { v: 0.8 }); }
        break;
      case 'referee:technical':
        if (S === 'on') { cx.play([{ v: 'referee.wave', n: 1, scale: 0.7 }, { v: 'referee.spark', n: 6, z: CHEST }], A); sfx('referee.zone', p, { v: 0.6 }); }
        else if (S === 'call' && e.victim) {
          const q = e.victim;
          if (seen(q)) {
            cx.play([{ v: 'referee.warn', n: 2, z: HEAD + 0.4 }, { v: 'referee.flash', n: 1, z: CHEST }], pt(q.pos), q);
            try { fx.label?.('T', q.pos.x, q.pos.y, 7, { pal: ['#ffffff', C.red], follow: q }); } catch { /* */ }
          }
          if (mine(q)) say(q, e.toast, ['#ffffff', C.red]);
          try { fx.sfx?.('referee.call', q.pos.x, q.pos.y, { v: 0.8 }); } catch { /* */ }
        }
        break;
      default: break;
    }
  });
  const n2 = (n) => (n === 2 ? C.silver : '#ffffff');

  // ------------------------------------------------------------ the floor: the props, the sphere's floor circle, the
  // Technical range
  const sphereK = (d, t) => Math.min(1, (t - d.t0) / 0.15) * Math.min(1, Math.max(0, (d.t1 - t) / 0.3));
  anime.hooks.draw.ground.push((c) => {
    try {
      const t = now();
      for (let i = books.length - 1; i >= 0; i--) {
        const B = books[i], u = t - B.t0;
        if (u > B.life || u < -0.5) { books.splice(i, 1); continue; }
        const z = 0.9 * Math.max(0, 1 - u / 0.08), a = Math.min(1, (B.life - u) / 0.3);
        drawBook(c, B, z, a);
      }
      for (let i = benches.length - 1; i >= 0; i--) {
        const B = benches[i], u = t - B.t0;
        if (u > B.life || u < -0.5) { benches.splice(i, 1); continue; }
        drawBench(c, B, Math.min(1, u / 0.05) * Math.min(1, (B.life - u) / 0.3));
      }
      for (const [p, d] of spheres) {
        if (!seen(p)) continue;
        const k = sphereK(d, t); if (k <= 0) { if (t > d.t1) spheres.delete(p); continue; }
        const o = W2S(p.pos.x, p.pos.y), r = Math.round(d.r * PPF);
        // very faint light inside: a sparse white dither over the floor (the bodies stay readable)
        c.fillStyle = '#ffffff';
        for (let yy = -r; yy <= r; yy += 5) {
          const half = Math.floor(Math.sqrt(Math.max(0, r * r - yy * yy)));
          for (let xx = -half + ((yy / 5) & 1) * 2; xx <= half; xx += 5) { c.globalAlpha = 0.07 * k; c.fillRect(o.x + xx, o.y + yy, 1, 1); }
        }
        // the boundary on the floor: a thin white circle with short gold ticks at the eight compass points
        const nr = Math.max(64, Math.round(TAU * r));
        for (let i = 0; i < nr; i++) { const a = (i / nr) * TAU; c.globalAlpha = 0.85 * k; c.fillRect(Math.round(o.x + Math.cos(a) * r), Math.round(o.y + Math.sin(a) * r), 1, 1); }
        c.fillStyle = C.gold;
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; c.globalAlpha = 0.9 * k; c.fillRect(Math.round(o.x + Math.cos(a) * (r - 2)), Math.round(o.y + Math.sin(a) * (r - 2)), 2, 2); }
        c.globalAlpha = 1;
      }
      // TECHNICAL's range: a faint dotted white ring exactly TECH.r round him (only while the Zone is on)
      for (const p of anime.world.athletes) {
        const st = p.anime;
        if (!isMe(p) || !st?.zone?.active || st.zoneId !== 'referee.technical' || !seen(p)) continue;
        const o = W2S(p.pos.x, p.pos.y), r = Math.round(TECH.r * PPF), n = Math.max(64, Math.round(TAU * r));
        c.fillStyle = '#ffffff';
        for (let i = 0, j = 0; i < n; i += 5, j++) { const a = (i / n) * TAU; c.fillStyle = j % 6 ? '#ffffff' : C.gold; c.globalAlpha = j % 6 ? 0.5 : 0.75; c.fillRect(Math.round(o.x + Math.cos(a) * r), Math.round(o.y + Math.sin(a) * r), 2, 1); }
        c.globalAlpha = 1;
      }
    } catch (e) { layer.report?.(e, 'referee ground'); }
  });
  // ------------------------------------------------------------ the air: the sphere's shell (geometric: straight-edged
  // latitude rings and eight fixed meridians), brightened where a shot or pass was stopped
  const onShell = (x, y, R, e, f) => W2S(x + R * Math.cos(e) * Math.cos(f), y + R * Math.cos(e) * Math.sin(f), R * Math.sin(e));
  const hitK = (d, t, s) => { let k = 0; for (const h of d.hits) { const u = (t - h.t0) / 0.5; if (u < 0 || u > 1) continue; const q = W2S(h.x, h.y, h.z), dd = Math.hypot(s.x - q.x, s.y - q.y); if (dd < 30) k = Math.max(k, (1 - u) * (1 - dd / 30)); } return k; };
  anime.hooks.draw.air.push((c) => {
    try {
      const t = now();
      for (const [p, d] of spheres) {
        if (!seen(p)) continue;
        const k = sphereK(d, t); if (k <= 0) continue;
        const x = p.pos.x, y = p.pos.y, R = d.r;
        // three latitude rings as 16-gons (straight edges: a formal, geometric shell); the back half dimmer
        for (const e of [0.42, 0.86, 1.25]) {
          const n = 16;
          for (let i = 0; i < n; i++) {
            const f0 = (i / n) * TAU, f1 = ((i + 1) / n) * TAU, a = onShell(x, y, R, e, f0), b = onShell(x, y, R, e, f1), back = Math.sin((f0 + f1) / 2) < 0;
            const hk = Math.max(hitK(d, t, a), hitK(d, t, b));
            line(c, a, b, hk > 0.2 ? (hk > 0.5 ? C.gold : '#ffffff') : '#ffffff', (back ? 0.16 : 0.38) * k + 0.6 * hk);
          }
        }
        // eight fixed meridians, each four straight segments from the floor to the top
        for (let m = 0; m < 8; m++) {
          const f = (m / 8) * TAU + TAU / 16, back = Math.sin(f) < 0;
          for (let j = 0; j < 4; j++) {
            const e0 = (j / 4) * (Math.PI / 2), e1 = ((j + 1) / 4) * (Math.PI / 2), a = onShell(x, y, R, e0, f), b = onShell(x, y, R, e1, f);
            const hk = Math.max(hitK(d, t, a), hitK(d, t, b));
            line(c, a, b, hk > 0.5 ? C.red : '#ffffff', (back ? 0.12 : 0.3) * k + 0.6 * hk);
          }
        }
        c.globalAlpha = 1;
        for (let i = d.hits.length - 1; i >= 0; i--) if (t - d.hits[i].t0 > 0.6) d.hits.splice(i, 1);
      }
    } catch (e) { layer.report?.(e, 'referee air'); }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `referee fx ${type}`); } });
  const stopTrails = () => { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); };
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('referee.whistle', e.who, { v: 0.5 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('referee.') && e.who?.isPlayer) sfx('referee.whiff', e.who, { v: 0.35 }); }),
    on('style:unequip', (e) => { if (e.who) spheres.delete(e.who); }),
    on('play:pass.catch', () => { if (trails.size) stopTrails(); }),
  ];
  sync();
  // (q14) his live ultimate overlay (ult.js): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'referee ult'); }
  return { recs, spheres, books, benches, off: () => { offCues(); ultOff?.(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); spheres.clear(); books.length = 0; benches.length = 0; } };
}
void HAND;
