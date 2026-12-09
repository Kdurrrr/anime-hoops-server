// LAZY WORKER presentation (request 13 s.16 "Visual identity"; docs/anime/lazyworker.md): safety orange, hi-vis yellow,
// work-shirt gray, coffee brown, a little cream. Slow, relaxed motion that turns sharp at the exact moment: reflective
// stripes of light, lazy steam (q14: the aura is atmospheric steam, strongest when he stands still), sharp contact flashes. Trap: two brackets of yellow light close on the ball
// where the sim caught it. Catch Me: the dust of the lazy step back, the 360 (a visual turn of the real body while he
// rises; the sim's facing never changes). Cook: a pan, steam and sizzle; the burger is a tiny pixel burger over his
// head until his shot uses it; the fries leave yellow streaks while he runs. The toss: a dotted line of light pulls the
// ball to his hand. No figures, no faces: objects, lines and light. Every move is drawn from the 'lazyworker:*' events
// (exact sim positions) through the cue registry. Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, NEXT } from './config.js';
import { defineV } from '../../fx/prims.js';
import { definePose } from '../../anim/pose.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';
const BURGER = 'lazyworker.burger', FRIES = 'lazyworker.fries';   // (index.js's status ids)

const TAU = Math.PI * 2, HEAD = 3.4, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const rimAt = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('lazyworker.mote', { kind: 'spark', colors: [C.cream, C.pale, C.gray], core: '#ffffff', life: [0.4, 0.7], size: [0.02, 0.03], speed: [0.05, 0.2], up: [0.5, 1.0], alpha: 'fadeOut', layer: 'bodyAura' });
  defineV('lazyworker.spark', { kind: 'spark', colors: ['#ffffff', C.pale, C.yellow], core: '#ffffff', life: [0.14, 0.28], size: [0.02, 0.04], speed: [2, 5], up: [1, 3.5], gravity: 12, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('lazyworker.sizzle', { kind: 'spark', colors: ['#ffffff', C.yellow, C.orange], core: '#ffffff', life: [0.1, 0.2], size: [0.015, 0.025], speed: [1.5, 3], up: [1, 2.5], gravity: 10, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('lazyworker.flash', { kind: 'flare', colors: ['#ffffff', C.pale], core: '#ffffff', life: [0.07, 0.11], size: [0.28, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('lazyworker.contact', { kind: 'flare', colors: ['#ffffff', C.yellow], core: '#ffffff', life: [0.06, 0.1], size: [0.18, 0.26], alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('lazyworker.floor', { kind: 'shock', colors: ['#ffffff', C.yellow, C.orange], core: '#ffffff', life: [0.14, 0.2], size: [0.45, 0.6], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('lazyworker.ring', { kind: 'fring', gaps: 6, colors: ['#ffffff', C.yellow, C.orange], core: '#ffffff', life: [0.24, 0.32], size: [0.8, 1.1], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('lazyworker.steam', { kind: 'smoke', colors: ['#f4f4ee', '#c9c4b8'], life: [0.5, 0.9], size: [0.12, 0.25], speed: [0.1, 0.4], dir: 'radial', up: [0.8, 1.4], alpha: 'fadeOut', layer: 'air' });
  defineV('lazyworker.dust', { kind: 'smoke', colors: ['#8a8a8a', '#4a4a4e'], life: [0.3, 0.5], size: [0.18, 0.4], speed: [0.6, 1.6], dir: 'radial', up: [0.3, 0.7], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('lazyworker.paper', { kind: 'poly', sides: 4, colors: [C.white, C.cream], life: [0.35, 0.6], size: [0.06, 0.1], speed: [1.2, 3], up: [1.5, 3], gravity: 6, spin: [4, 9], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('lazyworker.streak', { kind: 'streak', colors: ['#ffffff', C.yellow, C.orange], life: [0.1, 0.18], len: [0.6, 1.0], speed: [8, 13], dir: 'with', spread: 0.2, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('lazyworker.ghost', { kind: 'afterimage', colors: [C.yellow], life: [0.2, 0.3], alphaMax: 0.38 });
}

// ------------------------------------------------------------ poses (on the real player; presentation only)
// the 360: one full visual turn of the body while he rises into the shot (the shot's own pose underneath)
definePose('lazyworker.spin', { in: 0.02, out: 0.08, dur: 0.5, at(p, u, t, o, P) {
  const s = o?.side ?? 1, k = u < 1 ? (1 - Math.cos(Math.PI * u)) / 2 : 1;
  let a = s * TAU * k; a = Math.atan2(Math.sin(a), Math.cos(a));
  P.spin = a;
} });
// the cook: low, both hands out in front at the pan, a little rock
definePose('lazyworker.cook', { in: 0.08, out: 0.14, dur: 0.7, at(p, u, t, o, P) {
  P.crouch = 0.3; P.lf = 0.25; P.nod = 0.3; P.twist = 0.08 * Math.sin(t * 14);
} });

// the aura (q14, fx.md s.18): ATMOSPHERIC STEAM - he runs hot because he does nothing: lazy wisps of steam rise off
// his shoulders, strongest standing still and weakest at a sprint (states inverted on purpose), a faint work-light
// yellow, a soft smear behind the feet. The shared pressure disc, flame tongues and blade trail are gone.
function auraProfile(awake) {
  return {
    id: awake ? 'lazyworker.awake' : 'lazyworker', blend: 2.5, restrain: awake ? 1.5 : 2.1, style: 'lazyworker', palette: C, awakened: awake,
    clocks: { fast: 3, med: 0.6, slow: 0.08, slowDepth: 0.1, expand: 0.04 },
    base: {
      outline: awake ? { cols: [C.yellow, C.pale], thick: [0.2, 0.4], pulse: 0.3, protrude: [1, 1.6], alpha: [0.35, 0.7], add: true }
        : { cols: [C.slate, C.yellow], thick: [0.2, 0.3], pulse: 0.3, protrude: [1, 1.4], alpha: [0.25, 0.5], add: false },
      light: { col: C.yellow, r: [0.9, 1.3], k: [0.03, 0.1] },
    },
    family: [{ type: 'atmospheric', front: 0.35, mist: null, ghost: null,
      smoke: { n: awake ? [2, 4] : [1, 3], rise: [0.5, 0.9], col: '#d8d4c8', w: [0.25, 0.4], life: [0.9, 1.4] },
      light: { col: C.yellow, r: [0.8, 1.1], k: [0.02, 0.07] } }],
    states: { idle: 0.75, walk: 0.5, dribble: 0.4, sprint: 0.2, ability: 0.35, awakened: 0.2 },
    comps: [],
    trail: { style: 'smear', joint: 'feet', cols: [C.pale, C.yellow, C.slate], core: C.pale, width: 0.1, life: 0.3, minSpeed: 8, maxSpeed: 16, k: [0.1, 0.5] },
    react: { takeoff: [{ v: 'lazyworker.floor', scale: 0.5 }], land: [{ v: 'lazyworker.dust', n: 1 }] },
    impacts: {},
  };
}

// ------------------------------------------------------------ pixel helpers (screen pixels)
const px = (c, x, y, col, a = 1, w = 1, h = 1) => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(x, y, w, h); };
function line(c, a, b, col, alpha, w = 1, dash = 0) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
  c.globalAlpha = alpha; c.fillStyle = col;
  for (let i = 0; i <= n; i++) { if (dash && Math.floor(i / dash) % 2) continue; c.fillRect(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n), w, w); }
}
// a tiny pixel burger (7 x 5): bun, lettuce, patty, bun
function drawBurger(c, x, y, a) {
  px(c, x - 2, y - 4, '#e0a050', a, 5, 1); px(c, x - 3, y - 3, '#d89040', a, 7, 1);
  px(c, x - 3, y - 2, C.green, a, 7, 1); px(c, x - 3, y - 1, '#5a2e1a', a, 7, 1); px(c, x - 3, y, '#d89040', a, 7, 1);
  c.globalAlpha = 1;
}
// a frying pan (a dark disc on a handle) with something golden in it
function drawPan(c, P, ang, a) {
  for (let yy = -2; yy <= 2; yy++) for (let xx = -4; xx <= 4; xx++) if (xx * xx / 16 + yy * yy / 4 <= 1) px(c, P.x + xx, P.y + yy, Math.abs(yy) === 2 || Math.abs(xx) === 4 ? C.slate : '#2a2c30', a);
  px(c, P.x - 1, P.y - 1, '#d89040', a, 3, 2);
  const hx = Math.round(Math.cos(ang) * 7), hy = Math.round(Math.sin(ang) * 3);
  line(c, { x: P.x + Math.round(hx * 0.6), y: P.y + Math.round(hy * 0.6) }, { x: P.x + hx, y: P.y + hy }, C.coffee, a, 2);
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
  const say = (p, text, pal = [C.yellow, C.orange], z = 7.5) => { if (!text) return; try { fx.label?.(text, p.pos.x, p.pos.y, z, { pal, follow: p }); } catch { /* */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const mine = (p) => p === anime.player;
  const has = (p, id) => (p.anime?.statuses || []).some((s) => s.id === id);
  const headOf = (p) => (p.J?.head ? p.J.head : { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 5.6 });
  const chestOf = (p) => (p.J?.chest ? p.J.chest : { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 3.6 });

  // (q14) his own live Awakening lights him itself (the sim may be held, so the aura could not hide itself): off then
  const inLive = (p) => { const R = anime.live?.run; return !!R && !R.ov && R.who === p && R.T < R.dur; };
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (inLive(p)) { if (r.au) { r.au.detach?.(true); r.au = null; } continue; }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      r.au?.setLevel?.(awake ? 'max' : (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('lazyworker.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'lazyworker fx sync'); } });

  const ghosts = new Map(), trails = new Set();
  const ghostOn = (p, col, dur, every = 0.05) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every, life: 0.26, alpha: 0.4, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  const SHOT_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.yellow, C.orange], core: '#ffffff', width: 0.05, life: 0.22, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const ballTrail = (ms) => { const ball = anime.world?.balls?.find?.((b) => !b.heldBy) || anime.world?.balls?.[0] || null; if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, SHOT_TRAIL); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  function stopTrails() { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); }
  // short-lived drawings (sim-time): traps (the brackets closing at a point), pans, tethers (ball -> hand)
  const marks = [];
  const mark = (m) => marks.push({ t0: now(), ...m });

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    if (!seen(p)) return;
    switch (e.type) {
      case 'lazyworker:trap':
        if (S === 'pounce') { ghostOn(p, C.yellow, 0.35, 0.04); v3.speedLines(pt(e.at, 1.4), { dir: ang({ x: (e.to?.x ?? 0) - (e.at?.x ?? 0), y: (e.to?.y ?? 0) - (e.at?.y ?? 0) }), n: 7, col: C.orange, core: '#ffffff' }); sfx('lazyworker.dash', p, { v: 0.8 }); }
        else if (S === 'trap') { ghostOff(p); const B = pt(e.ball) || A; mark({ kind: 'trap', at: B, life: 0.35 }); cx.play([{ v: 'lazyworker.flash', n: 1 }, { v: 'lazyworker.spark', n: 6 }], B); sfx('lazyworker.trap', p, { v: 1 }); }
        else if (S === 'miss') { ghostOff(p); cx.play([{ v: 'lazyworker.dust', n: 2 }], A); }
        else if (S === 'shot') { ballTrail(2000); sfx('lazyworker.release', p, { v: 0.7 }); }
        else if (S === 'score') { cx.play([{ v: 'lazyworker.spark', n: 7, z: 1 }], A); sfx('lazyworker.score', p, { v: 0.8 }); }
        break;
      case 'lazyworker:catchMe':
        if (S === 'antic') { cx.play([{ v: 'lazyworker.mote', n: 3, z: HEAD }], A); sfx('lazyworker.yawn', p, { v: 0.5 }); }
        else if (S === 'back' || S === 'side') { cx.play([{ v: 'lazyworker.dust', n: 2 }, { v: 'lazyworker.contact', n: 1 }], A); v3.speedLines(pt(e.at, 1.2), { dir: ang(e.dir), n: 5, col: C.gray, core: C.pale }); sfx('lazyworker.step', p, { v: 0.7 }); }
        else if (S === 'spin') { pose(p, 'lazyworker.spin', e.dur || 0.5, { side: e.side || 1 }); ghostOn(p, C.yellow, 0.5, 0.05); cx.play([{ v: 'lazyworker.ring', n: 1 }, { v: 'lazyworker.streak', n: 4, z: 3 }], A); ballTrail(2200); sfx('lazyworker.spin', p, { v: 0.9 }); }
        else if (S === 'blocked') ghostOff(p);
        else if (S === 'score') { cx.play([{ v: 'lazyworker.spark', n: 8, z: 1 }], A); sfx('lazyworker.score', p, { v: 0.9 }); }
        break;
      case 'lazyworker:cook':
        if (S === 'cook') { pose(p, 'lazyworker.cook', e.dur || 0.7); mark({ kind: 'pan', who: p, life: (e.dur || 0.7) + 0.15 }); cx.play([{ v: 'lazyworker.steam', n: 4, z: CHEST + 0.5 }], A); sfx('lazyworker.sizzle', p, { v: 0.9 }); }
        else if (S === 'burger' || S === 'fries') {
          cx.play([{ v: 'lazyworker.flash', n: 1, z: CHEST }, { v: 'lazyworker.spark', n: 6, z: CHEST }, { v: 'lazyworker.steam', n: 3, z: CHEST + 1 }], A);
          if (mine(p)) say(p, e.toast, S === 'burger' ? [C.yellow, C.orange] : [C.green, C.slate], 8);
          sfx(S === 'burger' ? 'lazyworker.burger' : 'lazyworker.fries', p, { v: 0.9 });
        } else if (S === 'eat') { cx.play([{ v: 'lazyworker.spark', n: 5, z: HEAD + 1 }], A); }
        break;
      case 'lazyworker:nextGame':
        if (S === 'call') { mark({ kind: 'tether', who: p, from: pt(e.ball), life: (e.dur || NEXT.pull) + 0.08 }); sfx('lazyworker.pull', p, { v: 0.9 }); }
        else if (S === 'catch') { cx.play([{ v: 'lazyworker.contact', n: 1, z: CHEST + 1 }, { v: 'lazyworker.spark', n: 4, z: CHEST + 1 }], A); sfx('lazyworker.catch', p, { v: 0.8 }); }
        else if (S === 'toss') { ballTrail(1600); cx.play([{ v: 'lazyworker.streak', n: 3, z: 6 }], { ...A, dir: 0 }); sfx('lazyworker.toss', p, { v: 0.8 }); }
        else if (S === 'score') { cx.play([{ v: 'lazyworker.spark', n: 8, z: 1 }, { v: 'lazyworker.paper', n: 6, z: 3 }], pt(rimAt(layer.engine?.attackHoop?.(p))) || A); sfx('lazyworker.score', p, { v: 0.9 }); }
        break;
      default: break;
    }
  });

  anime.hooks.draw.air.push((c) => {
    try {
      const t = now();
      // the burger over his head while it waits for his shot; the fries' yellow streaks while he runs
      for (const p of anime.world.athletes) {
        if (!isMe(p) || !seen(p)) continue;
        if (has(p, BURGER)) { const H = headOf(p), s = W2S(H.x, H.y, H.z + 1.6 + 0.12 * Math.sin(t * 4)); drawBurger(c, s.x, s.y, 0.95); }
        if (has(p, FRIES)) {
          const sp = Math.hypot(p.vel?.x || 0, p.vel?.y || 0);
          if (sp > 4) { const u = { x: -(p.vel.x) / sp, y: -(p.vel.y) / sp }, ch = chestOf(p); for (let i = 0; i < 3; i++) { const z = ch.z - 1.2 + i * 0.9, a = W2S(ch.x + u.x * 0.6, ch.y + u.y * 0.6, z), b = W2S(ch.x + u.x * (1.6 + i * 0.4), ch.y + u.y * (1.6 + i * 0.4), z); line(c, a, b, i === 1 ? C.yellow : C.green, 0.6); } }
        }
      }
      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i], u = (t - m.t0) / m.life;
        if (u > 1 || u < -0.5 || (m.who && !anime.world.athletes.includes(m.who))) { marks.splice(i, 1); continue; }
        if (m.kind === 'trap') {
          // two square brackets of yellow light closing on the point
          const s = W2S(m.at.x, m.at.y, m.at.z || 0), g = Math.round(9 * (1 - Math.min(1, u * 3))) + 3, k = 1 - Math.max(0, (u - 0.5) / 0.5);
          for (const sd of [-1, 1]) { const x = s.x + sd * g; px(c, x, s.y - 4, C.yellow, k, 1, 9); px(c, x - (sd > 0 ? 2 : 0), s.y - 4, C.yellow, k, 3, 1); px(c, x - (sd > 0 ? 2 : 0), s.y + 4, C.yellow, k, 3, 1); }
        } else if (m.kind === 'pan') {
          const ch = chestOf(m.who), f = m.who.facing ?? 0, k = Math.min(1, u * 8) * Math.min(1, (1 - u) * 6);
          drawPan(c, W2S(ch.x + Math.cos(f) * 0.9, ch.y + Math.sin(f) * 0.9, ch.z - 0.4), f + Math.PI, k);
        } else if (m.kind === 'tether' && m.from) {
          // a dotted line of light from where the ball was to his hand, pulled in
          const ch = chestOf(m.who), a = W2S(m.from.x, m.from.y, m.from.z || 0), b = W2S(ch.x, ch.y, ch.z + 0.8), k = 1 - Math.max(0, (u - 0.7) / 0.3);
          const q = { x: Math.round(a.x + (b.x - a.x) * Math.min(1, u)), y: Math.round(a.y + (b.y - a.y) * Math.min(1, u)) };
          line(c, q, b, C.yellow, 0.75 * k, 1, 3);
          px(c, q.x - 1, q.y - 1, '#ffffff', k, 3, 3);
        }
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'lazyworker air'); }
  });

  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'lazyworker ult'); }

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `lazyworker fx ${type}`); } });
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('lazyworker.punch', e.who, { v: 0.4 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('lazyworker.') && e.who?.isPlayer) sfx('lazyworker.whiff', e.who, { v: 0.35 }); }),
  ];
  sync();
  return { recs, marks, off: () => { ultOff?.(); offCues(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); marks.length = 0; } };
}
void TAU;
