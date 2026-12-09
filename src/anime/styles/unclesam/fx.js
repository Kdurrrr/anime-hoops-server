// UNCLE SAM presentation (request 13 s.15 "Visual identity"; docs/anime/unclesam.md): red, white, blue, gold and a little
// steel. Patriotic light, never weapons: the launcher and the cannon are fictional basketball props (a striped tube with
// a silver ring) and the ball is the only thing that ever leaves them. The eagle is light only: two fans of red, white
// and blue streaks spread from his shoulders while Eagle Drive carries him - wing-shaped light, never a bird. The
// helicopter of Freedom! is a moving floor shadow with turning blade streaks - never a vehicle. The top hat (his passive,
// Top Hat of Freedom) is a prop with volume and a floor shadow on his head (hat.js, shared with the Awakening). The aura
// (q14) is a crown of small white stars over the hat that turns in snaps, white light, red-white-blue ribbon steps. Every move is drawn from the 'unclesam:*' events (exact sim positions)
// through the cue registry. Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, DECL, STAR, FREEDOM } from './config.js';
import { defineV } from '../../fx/prims.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';
import { drawHat as hatProp } from './hat.js';

const TAU = Math.PI * 2, HEAD = 3.4, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const rimAt = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('unclesam.mote', { kind: 'spark', colors: ['#ffffff', C.red, C.blue], core: '#ffffff', life: [0.25, 0.4], size: [0.02, 0.03], speed: [0.1, 0.4], up: [0.8, 1.8], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('unclesam.star', { kind: 'spark', colors: ['#ffffff', C.pale, C.gold], core: '#ffffff', life: [0.2, 0.36], size: [0.03, 0.05], speed: [2, 5], up: [1, 3.5], gravity: 8, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('unclesam.flash', { kind: 'flare', colors: ['#ffffff', C.pale], core: '#ffffff', life: [0.07, 0.11], size: [0.3, 0.42], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('unclesam.muzzle', { kind: 'flare', colors: ['#ffffff', C.red, C.blue], core: '#ffffff', life: [0.06, 0.1], size: [0.22, 0.3], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('unclesam.contact', { kind: 'flare', colors: ['#ffffff', C.gold], core: '#ffffff', life: [0.06, 0.1], size: [0.18, 0.26], alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('unclesam.floor', { kind: 'shock', colors: ['#ffffff', C.red, C.blue], core: '#ffffff', life: [0.14, 0.2], size: [0.5, 0.65], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('unclesam.burst', { kind: 'fring', gaps: 6, colors: ['#ffffff', C.red, C.white, C.blue], core: '#ffffff', life: [0.26, 0.34], size: [1.0, 1.3], sizeCurve: 'easeOutCubic', w: 0.045, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('unclesam.wave', { kind: 'fring', gaps: 8, colors: ['#ffffff', C.blue, C.navy], core: '#ffffff', life: [0.36, 0.44], size: [1.6, 2.0], sizeCurve: 'easeOutCubic', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('unclesam.quake', { kind: 'shock', colors: ['#ffffff', C.red, C.navy], core: '#ffffff', life: [0.4, 0.5], size: [2.2, 2.6], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('unclesam.chip', { kind: 'poly', sides: 4, colors: [C.steel, '#3a3a3e', C.silver], life: [0.3, 0.5], size: [0.05, 0.09], speed: [2, 6], up: [2, 5], gravity: 16, spin: [5, 10], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('unclesam.paper', { kind: 'poly', sides: 4, colors: [C.paper, '#ffffff', C.pale], life: [0.3, 0.55], size: [0.06, 0.1], speed: [1.2, 3], up: [1.5, 3], gravity: 6, spin: [4, 9], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('unclesam.streak', { kind: 'streak', colors: ['#ffffff', C.red, C.blue], life: [0.1, 0.18], len: [0.6, 1.1], speed: [8, 14], dir: 'with', spread: 0.2, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('unclesam.smoke', { kind: 'smoke', colors: ['#c9c9c9', '#7a7a80'], life: [0.3, 0.55], size: [0.18, 0.35], speed: [0.6, 1.6], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'air' });
  defineV('unclesam.dust', { kind: 'smoke', colors: ['#8a8a8a', '#3a3a3e'], life: [0.3, 0.55], size: [0.2, 0.45], speed: [0.6, 1.8], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('unclesam.ghost', { kind: 'afterimage', colors: ['#ffffff'], life: [0.2, 0.3], alphaMax: 0.4 });
}

// the aura (q14, fx.md s.18): GEOMETRIC - a crown of small white five-sided points turning over the hat in snaps (a
// parade's precision, not a flame), a faint white light, red-white-blue ribbon steps behind the boots at speed. The
// shared navy pressure disc, the flame tongues and the blade trail are gone. Awakened: more points, a second ring, a
// few white stars rising.
function auraProfile(awake) {
  const P = {
    id: awake ? 'unclesam.awake' : 'unclesam', blend: 3, restrain: awake ? 1.3 : 1.9, style: 'unclesam', palette: C, awakened: awake,
    clocks: { fast: 6, med: 1.0, slow: 0.1, slowDepth: 0.12, expand: 0.05 },
    base: {
      outline: awake ? { cols: ['#ffffff', C.red, C.navy], thick: [0.2, 0.45], pulse: 0.6, protrude: [1, 2], alpha: [0.4, 0.8], add: true }
        : { cols: [C.navy, '#ffffff'], thick: [0.2, 0.35], pulse: 0.5, protrude: [1, 1.5], alpha: [0.3, 0.6], add: false },
      light: { col: '#ffffff', r: [0.9, 1.3], k: [0.04, 0.12] },
    },
    family: [
      { type: 'geometric', n: awake ? [5, 7] : [3, 5], sides: 5, size: awake ? [0.12, 0.17] : [0.1, 0.14], r: [0.55, 0.75], h: [0.2, 0.35], rings: awake ? 2 : 1, spin: 0.35, step: 5, selfSpin: 0, layout: 'crown', converge: 0, lattice: false, fill: 1, cols: ['#ffffff', '#ffffff', C.pale], front: 0.65 },
      { type: 'atmospheric', front: 0.2, mist: null, smoke: null, light: { col: '#ffffff', r: [0.8, 1.1], k: [0.02, 0.08] }, ghost: null },
    ],
    states: { idle: 0.4, walk: 0.55, dribble: 0.6, sprint: 0.8, ability: 0.3, awakened: 0.25 },
    comps: awake ? [{ type: 'emit', def: 'unclesam.mote', rate: [0.5, 2], at: 'body', clock: 'med' }] : [],
    trail: { style: 'ribbon', joint: 'feet', cols: ['#ffffff', C.red, C.blue], core: '#ffffff', width: 0.08, life: 0.2, minSpeed: 7, maxSpeed: 15, k: [0.2, 0.8] },
    motion: { tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'unclesam.ghost', n: 1 }] } },
    react: { takeoff: [{ v: 'unclesam.floor', scale: 0.8 }], land: [{ v: 'unclesam.contact', n: 1 }, { v: 'unclesam.dust', n: 2 }] },
    impacts: {},
  };
  return P;
}

// ------------------------------------------------------------ pixel helpers (screen pixels)
function line(c, a, b, col, alpha, w = 1) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
  c.globalAlpha = alpha; c.fillStyle = col;
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n), w, w);
}
const px = (c, x, y, col, a = 1, w = 1, h = 1) => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(x, y, w, h); };
// the top hat on a head whose top is at (hx, top) (world pixels): the shared prop (hat.js); its floor shadow is drawn
// separately in the ground hook
export function drawHat(c, hx, top, a, floorY = null) { hatProp(c, hx, top + 2, { a, floorY, part: floorY == null ? 'hat' : 'all' }); }
// a fictional launcher prop: a striped tube from A (breech) to B (muzzle), a silver ring at the muzzle
function drawTube(c, A, B, a) {
  line(c, A, B, C.navy, a, 3);
  const at = (u) => ({ x: Math.round(A.x + (B.x - A.x) * u), y: Math.round(A.y + (B.y - A.y) * u) });
  for (const [u, col] of [[0.3, C.red], [0.42, C.white], [0.54, C.red]]) { const q = at(u); px(c, q.x, q.y, col, a, 3, 3); }
  const m = at(1); px(c, m.x - 1, m.y - 1, C.silver, a, 4, 4); px(c, m.x, m.y, '#222630', a, 2, 2);
  c.globalAlpha = 1;
}
// the document of the Declaration: a small parchment held up in front of him (lines, never words), a gold seal
function drawDoc(c, P, a) {
  px(c, P.x - 4, P.y - 5, C.ink, a, 9, 8); px(c, P.x - 3, P.y - 4, C.paper, a, 7, 6);
  for (let i = 0; i < 3; i++) px(c, P.x - 2, P.y - 3 + i * 2, C.ink, a * 0.6, 5, 1);
  px(c, P.x + 2, P.y + 1, C.gold, a, 2, 2);
  c.globalAlpha = 1;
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
  const say = (p, text, pal = ['#ffffff', C.red], z = 7.5) => { if (!text) return; try { fx.label?.(text, p.pos.x, p.pos.y, z, { pal, follow: p }); } catch { /* */ } };
  const mine = (p) => p === anime.player;
  const headOf = (p) => (p.J?.head ? p.J.head : { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 5.6 });
  const chestOf = (p) => (p.J?.chest ? p.J.chest : { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 3.6 });
  // (his own live Awakening draws the hat itself)
  const inLive = (p) => { const R = anime.live?.run; return !!R && !R.ov && R.who === p && R.T < R.dur; };

  // ------------------------------------------------------------ the aura on every UNCLE SAM wearer
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      // (q14) his own live Awakening lights him itself (the sim may be held, so the aura could not hide itself): off
      if (inLive(p)) { if (r.au) { r.au.detach?.(true); r.au = null; } continue; }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) && !inLive(q) }); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'unclesam.president';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('unclesam.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'unclesam fx sync'); } });

  // ------------------------------------------------------------ per-move handles
  const ghosts = new Map(), trails = new Set();
  const ghostOn = (p, col, dur, every = 0.05) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every, life: 0.26, alpha: 0.42, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  const RWB_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.red, C.blue], core: '#ffffff', width: 0.05, life: 0.24, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const ballTrail = (spec, ms) => { const ball = anime.world?.balls?.find?.((b) => !b.heldBy) || anime.world?.balls?.[0] || null; if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, spec); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  function stopTrails() { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); }
  const rimOfP = (p) => pt(rimAt(layer.engine?.attackHoop?.(p)));
  // props held by a body (sim-time lifetimes): p -> { kind: 'doc'|'tube'|'wings', t0, t1, ang, up }
  const props = new Map();
  const hold = (p, kind, dur, extra = {}) => props.set(p, { kind, t0: now(), t1: now() + dur, ...extra });
  // Freedom! on the floor and in the air: { eid, who, rim, t0, arrive: [t0, t1], build: [t0, t1], strike, crater, t1 }
  const shows = [];
  const showOf = (eid) => shows.find((s) => s.eid === eid);

  function slam(cx, p, A, big = false) {
    const R = rimOfP(p) || A;
    cx.play([{ v: 'unclesam.flash', n: 1 }, { v: 'unclesam.streak', n: big ? 10 : 7 }, { v: 'unclesam.burst', n: 1, scale: big ? 1.1 : 0.8 }, { v: 'unclesam.star', n: 6 }], R);
    const G = { x: R.x, y: R.y, z: 0 };
    cx.play([{ v: 'unclesam.quake', n: 1, scale: big ? 1.1 : 0.85 }, { v: 'unclesam.wave', n: 1, scale: big ? 1.1 : 0.8 }, { v: 'unclesam.chip', n: big ? 10 : 6 }, { v: 'unclesam.dust', n: big ? 5 : 3 }], G);
    sfx('unclesam.slam', p, { v: big ? 1 : 0.9 });
  }

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    if (!seen(p) && S !== 'off' && e.type !== 'unclesam:freedom') return;
    switch (e.type) {
      case 'unclesam:declaration':
        if (S === 'drib') { ghostOn(p, '#ffffff', 0.4); cx.play([{ v: 'unclesam.contact', n: 1 }], A); sfx('unclesam.step', p, { v: 0.6 }); }
        else if (S === 'document') { hold(p, 'doc', (e.dur || DECL.read) + 0.5); cx.play([{ v: 'unclesam.paper', n: 4, z: 4 }, { v: 'unclesam.star', n: 3, z: 4 }], A); sfx('unclesam.declare', p, { v: 0.9 }); }
        else if (S === 'pair') { ghostOff(p); cx.play([{ v: 'unclesam.floor', n: 1 }], A); if (mine(p)) say(p, 'C EAGLE DRIVE  /  V STAR SHOT', ['#ffffff', C.gold]); }
        break;
      case 'unclesam:eagleDrive':
        if (S === 'gather') { props.delete(p); cx.play([{ v: 'unclesam.floor', n: 1 }, { v: 'unclesam.contact', n: 1 }], A); sfx('unclesam.wings', p, { v: 0.8 }); }
        else if (S === 'glide') {
          hold(p, 'wings', (e.dur || 0.5) + 0.45, { ang: ang(e.dir) });
          ghostOn(p, C.red, 0.6, 0.04);
          v3.speedLines(pt(e.at, 1.4), { dir: ang(e.dir), n: 8, col: C.blue, core: '#ffffff' });
          cx.play([{ v: 'unclesam.burst', n: 1, scale: 0.7 }, { v: 'unclesam.streak', n: 5, z: 3 }], { ...A, dir: ang(e.dir) });
          sfx('unclesam.glide', p, { v: 0.9 });
        } else if (S === 'takeoff') { cx.play([{ v: 'unclesam.burst', n: 1 }, { v: 'unclesam.star', n: 5, z: 0.4 }], A); ballTrail(RWB_TRAIL, 900); sfx('unclesam.launch', p, { v: 0.9 }); }
        else if (S === 'rim') { ghostOff(p); slam(cx, p, A); }
        else if (S === 'blocked') { ghostOff(p); props.delete(p); }
        else if (S === 'score') { cx.play([{ v: 'unclesam.star', n: 8, z: 1 }], A); sfx('unclesam.score', p, { v: 0.8 }); }
        break;
      case 'unclesam:starShot':
        if (S === 'brace') { hold(p, 'tube', (e.dur || STAR.brace) + 0.35, { ang: ang(e.dir), up: 0.55 }); cx.play([{ v: 'unclesam.floor', n: 1, scale: 0.8 }], A); sfx('unclesam.load', p, { v: 0.9 }); }
        else if (S === 'release') {
          const R = e.R ? pt(e.R) : pt(A, STAR.muzzleZ);
          cx.play([{ v: 'unclesam.muzzle', n: 1 }, { v: 'unclesam.star', n: 7 }, { v: 'unclesam.smoke', n: 3 }], { ...R, dir: ang(e.dir) });
          cx.play([{ v: 'unclesam.floor', n: 1 }, { v: 'unclesam.dust', n: 2 }], A);
          ballTrail(RWB_TRAIL, 2200); sfx('unclesam.fire', p, { v: 1 });
        } else if (S === 'blocked') props.delete(p);
        else if (S === 'score') { cx.play([{ v: 'unclesam.star', n: 10, z: 1 }, { v: 'unclesam.burst', n: 1, scale: 0.6 }], A); sfx('unclesam.score', p, { v: 0.9 }); }
        break;
      case 'unclesam:cannonPass': {
        const d = Math.atan2((e.mateAt?.y ?? 0) - (e.at?.y ?? 0), (e.mateAt?.x ?? 0) - (e.at?.x ?? 0));
        if (S === 'load') { hold(p, 'tube', 0.8, { ang: d, up: 0 }); sfx('unclesam.load', p, { v: 0.7 }); }
        else if (S === 'look') cx.play([{ v: 'unclesam.contact', n: 1, z: HEAD + 1.6 }], A);
        else if (S === 'fire') {
          cx.play([{ v: 'unclesam.muzzle', n: 1, z: CHEST + 1 }, { v: 'unclesam.streak', n: 5, z: CHEST + 1 }, { v: 'unclesam.smoke', n: 2, z: CHEST + 1 }], { ...A, dir: d });
          ballTrail(RWB_TRAIL, 1200); sfx('unclesam.cannon', p, { v: 1 });
        } else if (S === 'catch') { cx.play([{ v: 'unclesam.contact', n: 1, z: CHEST }, { v: 'unclesam.star', n: 4, z: CHEST }], A); stopTrails(); }
        else if (S === 'intercepted') { cx.play([{ v: 'unclesam.flash', n: 1, z: CHEST }], A); stopTrails(); }
        break;
      }
      case 'unclesam:freedom':
        if (S === 'declare') {
          shows.push({ eid: e.eid, who: p, rim: e.rim, t0: now() });
          if (seen(p)) { cx.play([{ v: 'unclesam.burst', n: 1 }, { v: 'unclesam.star', n: 6, z: CHEST }], A); say(p, e.toast); }
          sfx('unclesam.freedom', p, { v: 1 });
        } else if (S === 'arrive') { const s = showOf(e.eid); if (s) s.arrive = [now(), now() + (e.dur || FREEDOM.arrive)]; sfx('unclesam.rotor', null, { v: 0.9 }); }
        else if (S === 'build') {
          const s = showOf(e.eid); if (s) s.build = [now(), now() + FREEDOM.build];
          if (seen(p)) { say(p, e.toast, ['#ffffff', C.gold], 9.8); cx.play([{ v: 'unclesam.star', n: 8, z: CHEST + 1 }], A); }
          sfx('unclesam.charge', p, { v: 0.9 });
        } else if (S === 'strike') {
          const s = showOf(e.eid); if (s) s.strike = now();
          const R = pt(e.rim);
          if (R) cx.play([{ v: 'unclesam.flash', n: 1 }, { v: 'unclesam.streak', n: 8 }], { ...R, z: (R.z || 10) + 6 });
          ballTrail(RWB_TRAIL, 900); sfx('unclesam.strike', null, { v: 1 });
        } else if (S === 'score') {
          const s = showOf(e.eid) || shows.find((x) => x.who === p && x.strike && !x.crater); if (s) s.crater = now();
          const R = rimOfP(p) || A;
          slam(cx, p, R, true);
          cx.play([{ v: 'unclesam.star', n: 14, z: 1 }], { x: R.x, y: R.y, z: 0 });
        } else if (S === 'recover') { const s = showOf(e.eid); if (s) s.t1 = now() + 1.4; }
        break;
      case 'unclesam:president':
        if (S === 'on') {
          cx.play([{ v: 'unclesam.wave', n: 1, scale: 0.8 }, { v: 'unclesam.star', n: 6, z: CHEST }], A);
          for (const q of e.team || []) if (seen(q)) cx.play([{ v: 'unclesam.star', n: 4, z: CHEST }, { v: 'unclesam.contact', n: 1 }], pt(q.pos), q);
          sfx('unclesam.zone', p, { v: 0.7 });
        }
        break;
      default: break;
    }
  });

  // ------------------------------------------------------------ the floor: Freedom!'s darkened court, the shadow from
  // above sweeping over the far rim, red-white-blue rings under the column, the crater after the strike
  anime.hooks.draw.ground.push((c) => {
    try {
      const t = now();
      // the hat's shadow on the floor under every wearer (his own Awakening draws its own)
      for (const p of anime.world.athletes) {
        if (!isMe(p) || !seen(p) || inLive(p) || !p.pos) continue;
        const H = headOf(p), s = W2S(H.x, H.y, H.z + 0.55), f = W2S(p.pos.x, p.pos.y, 0);
        hatProp(c, s.x, s.y + 2, { a: 1, floorY: f.y + 1, part: 'shadow' });
      }
      for (let i = shows.length - 1; i >= 0; i--) {
        const s = shows[i];
        if ((s.t1 && t > s.t1) || t - s.t0 > 12 || t < s.t0 - 0.5) { shows.splice(i, 1); continue; }
        const R = s.rim; if (!R) continue;
        const o = W2S(R.x, R.y), end = s.t1 ? Math.max(0, Math.min(1, (s.t1 - t) / 1.4)) : 1;
        // a darkened court round the target: a sparse dither
        const dk = Math.min(1, (t - s.t0) / 0.3) * end;
        c.fillStyle = '#05060c';
        for (let yy = -64; yy <= 64; yy += 3) for (let xx = -110 + ((yy / 3) & 1); xx <= 110; xx += 3) { if (xx * xx / 12100 + yy * yy / 4096 > 1) continue; c.globalAlpha = 0.28 * dk; c.fillRect(o.x + xx, o.y + yy, 1, 1); }
        // the shadow from above: a long dark shape crossing over the rim, two turning blade streaks over it
        if (s.arrive) {
          const u = Math.max(0, Math.min(1, (t - s.arrive[0]) / (s.arrive[1] - s.arrive[0] + 0.6)));
          if (u > 0 && u < 1) {
            const sx = o.x + Math.round((u - 0.5) * 260), sy = o.y - 10, k = Math.min(1, u * 6) * Math.min(1, (1 - u) * 6);
            c.fillStyle = '#000000';
            for (let yy = -14; yy <= 14; yy += 2) for (let xx = -46; xx <= 46; xx += 2) { if (xx * xx / 2116 + yy * yy / 196 > 1) continue; c.globalAlpha = 0.45 * k; c.fillRect(sx + xx + ((yy / 2) & 1), sy + yy, 1, 1); }
            for (let b = 0; b < 2; b++) { const a = t * 26 + b * (TAU / 4); line(c, { x: sx - Math.round(Math.cos(a) * 52), y: sy - Math.round(Math.sin(a) * 22) }, { x: sx + Math.round(Math.cos(a) * 52), y: sy + Math.round(Math.sin(a) * 22) }, b ? C.steel : '#ffffff', 0.3 * k); }
          }
        }
        // the build: red, white and blue rings tightening under the column
        if (s.build && !s.crater) {
          const u = Math.max(0, Math.min(1, (t - s.build[0]) / (s.build[1] - s.build[0])));
          [C.red, '#ffffff', C.blue].forEach((col, j) => {
            const r = Math.round((26 - j * 6) * (1 - 0.45 * u)), n = Math.max(48, Math.round(TAU * r));
            for (let k = 0; k < n; k += 2) { const a = (k / n) * TAU + t * (j % 2 ? -1.2 : 1.2); px(c, Math.round(o.x + Math.cos(a) * r), Math.round(o.y + Math.sin(a) * r * 0.62), col, 0.7 * end); }
          });
        }
        // the crater: a dark ring of cracked floor and a few dark spokes, fading
        if (s.crater) {
          const k = Math.max(0, 1 - (t - s.crater) / 2.2);
          if (k > 0) {
            for (let j = 0; j < 64; j++) { const a = (j / 64) * TAU; px(c, Math.round(o.x + Math.cos(a) * 18), Math.round(o.y + Math.sin(a) * 11), '#1b1b20', 0.7 * k, 2, 1); }
            for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU + 0.3; line(c, { x: o.x + Math.round(Math.cos(a) * 8), y: o.y + Math.round(Math.sin(a) * 5) }, { x: o.x + Math.round(Math.cos(a) * (22 + (j % 3) * 6)), y: o.y + Math.round(Math.sin(a) * (13 + (j % 3) * 4)) }, '#141418', 0.6 * k); }
          }
        }
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'unclesam ground'); }
  });

  // ------------------------------------------------------------ the air: the hat on every wearer, the props held, the
  // wings of light, Freedom!'s column
  anime.hooks.draw.air.push((c) => {
    try {
      const t = now();
      for (const p of anime.world.athletes) {
        if (!isMe(p) || !seen(p) || inLive(p)) continue;
        const H = headOf(p), s = W2S(H.x, H.y, H.z + 0.55);
        drawHat(c, s.x, s.y, 1);
      }
      for (const [p, d] of props) {
        if (t > d.t1 || t < d.t0 - 0.5 || !anime.world.athletes.includes(p)) { props.delete(p); continue; }
        if (!seen(p)) continue;
        const k = Math.min(1, (t - d.t0) / 0.08) * Math.min(1, (d.t1 - t) / 0.15), ch = chestOf(p);
        if (d.kind === 'doc') { const f = Math.cos(p.facing ?? 0); drawDoc(c, W2S(ch.x + f * 0.7, ch.y + 0.3, ch.z + 0.9), k); }
        else if (d.kind === 'tube') {
          const ux = Math.cos(d.ang), uy = Math.sin(d.ang), z0 = ch.z + 0.9 + (d.up || 0) * 0.5;
          drawTube(c, W2S(ch.x - ux * 0.5, ch.y - uy * 0.5, z0), W2S(ch.x + ux * 1.7, ch.y + uy * 1.7, z0 + (d.up || 0) * 1.2), k);
        } else if (d.kind === 'wings') {
          // two fans of red, white and blue light from the shoulders, swept back, beating (light, not a bird)
          const fx0 = Math.cos(d.ang), fy0 = Math.sin(d.ang), sxv = -fy0, syv = fx0, beat = Math.sin(t * 22) * 0.25;
          const cols = [C.red, '#ffffff', C.blue, '#ffffff', C.red];
          for (const side of [-1, 1]) {
            for (let i = 0; i < 5; i++) {
              const back = 0.6 + i * 0.35, out = (1.3 + i * 0.45) * (1 + beat * (i / 4)), dz = 0.9 - i * 0.28 + beat;
              const a = W2S(ch.x + sxv * side * 0.35, ch.y + syv * side * 0.35, ch.z + 0.7);
              const b = W2S(ch.x - fx0 * back + sxv * side * out, ch.y - fy0 * back + syv * side * out, ch.z + 0.7 + dz);
              line(c, a, b, cols[i], 0.75 * k);
              px(c, b.x, b.y, '#ffffff', 0.9 * k);
            }
          }
        }
      }
      // Freedom!: during the build a column of red, white and blue light over the target rim; at the strike a white
      // line from the sky to the rim
      for (const s of shows) {
        const R = s.rim; if (!R) continue;
        if (s.build && !s.crater) {
          const u = Math.max(0, Math.min(1, (t - s.build[0]) / 0.3)), top = W2S(R.x, R.y, (R.z || 10) + FREEDOM.liftZ), bot = W2S(R.x, R.y, R.z || 10);
          [[-3, C.red], [-1, '#ffffff'], [1, '#ffffff'], [3, C.blue]].forEach(([dx, col]) => line(c, { x: top.x + dx, y: top.y }, { x: bot.x + dx, y: bot.y }, col, 0.35 * u));
        }
        if (s.strike && t - s.strike < FREEDOM.fallT + 0.3) {
          const k = 1 - Math.max(0, (t - s.strike - FREEDOM.fallT) / 0.3), top = W2S(R.x, R.y, (R.z || 10) + FREEDOM.liftZ + 4), bot = W2S(R.x, R.y, R.z || 10);
          line(c, top, bot, '#ffffff', 0.8 * k, 2);
          line(c, { x: top.x - 3, y: top.y }, { x: bot.x - 3, y: bot.y }, C.red, 0.5 * k);
          line(c, { x: top.x + 3, y: top.y }, { x: bot.x + 3, y: bot.y }, C.blue, 0.5 * k);
        }
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'unclesam air'); }
  });

  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'unclesam ult'); }

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `unclesam fx ${type}`); } });
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('unclesam.zone', e.who, { v: 0.4 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('unclesam.') && e.who?.isPlayer) sfx('unclesam.whiff', e.who, { v: 0.35 }); }),
    on('style:unequip', (e) => { if (e.who) props.delete(e.who); }),
  ];
  sync();
  return { recs, props, shows, off: () => { ultOff?.(); offCues(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); props.clear(); shows.length = 0; } };
}
