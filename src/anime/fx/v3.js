// fx/v3.js - fx3: the directive 10 VFX layer (Styles volume III: ACE, STAR, GOLD, THIEF) on top of fx2 (v2.js). It is
// a v2 extension (v2.extend), so everything here draws in fx2's 12 layers with its projection, ball keep-out, pooled
// particles and quality budgets. Presentation only: nothing here is read by the sim, the AI or the rules; every random
// number comes from a seeded presentation stream (prng.js), never Math.random and never a sim stream.
//
//   const v3 = anime.fx.v3;
//   const A = v3.aura(p, 'ace', 'active');          an fx3 aura (profiles3.js) + its motion drives (accel / tear / rise
//   A.setAwakened(true); A.setZone('ace.formless');  / descend); awakened swaps to the richer profile, a Zone adds a
//   A.impact('drive'); A.react('dribble'); A.detach() second (zone) aura
//   v3.impact('star', 'skyLaunch', at, p)           a profile's impact list (profiles3 ids, zone looks, 'aceAwake' ...)
//   v3.passTrail(ball, 'gold') / v3.flameRibbon(p) / v3.meteorTrail(p) / v3.speedLines(at, o) / v3.impactFrame(at, p, o)
//   v3.ghosts(p, o) / v3.falseSilhouette(p, dir, o)   afterimages, false silhouettes (classic afterimage.js)
//   v3.route(p, o) -> { set(points, { eligible }), execute(progress), end() }      ACE's 100% Drive (route.js)
//   v3.cosmic(o) -> { end() }                                                       STAR's Awakening (cosmic.js)
//   v3.backboard(at, o) / v3.skyLeap(stage, p, at?) / v3.devour(p, opponents, o) / v3.mark(q, kind, dur) / v3.glint(p, id)
//   v3.goldenEye(p, ball, stage)                    Gold's awakened V: 'lock' (glint snaps to the ball, a thin gold line
//                                                   pulls it in) and 'catch' (the gold-white absorption burst)
//   v3.cues.register(prefix, fn)                    the per-prefix cue registry (cues.js): borrowed / stolen moves keep
//                                                   their origin's effects, with the right overlay
//   v3.corrupt(acts|profile) / v3.overlayActs(mode) / v3.signatureOf(style)       the stolen overlay (corrupt.js)
// docs/anime/fx.md s.17.
import { profile3, PROFILE3_IDS, ZONE3_IDS, ZONE_LOOK, PAL3, ACCENT3, defineAll3 } from './profiles3.js';
import { MATERIALS, MATERIAL_IDS, defineMat } from './materials.js';
import { corrupt, overlayActs, signatureOf, CORRUPT_PAL } from './corrupt.js';
import { createCues, modeOf } from './cues.js';
import { createRoutes } from './route.js';
import { createCosmic, COSMIC_PAL } from './cosmic.js';
import { dOf, D0 } from './dscale.js';
import { LAYER } from './layers.js';
import { line, ring as ringPx } from './raster.js';
import { dith } from './prims.js';
import { prng } from './prng.js';
import { motionScale } from './quality.js';
import { angDiff, TAU } from './util.js';

export { PROFILE3_IDS, ZONE3_IDS, ZONE_LOOK, PAL3, ACCENT3, MATERIALS, MATERIAL_IDS, defineMat, corrupt, overlayActs, signatureOf, CORRUPT_PAL, modeOf, COSMIC_PAL };

const HEAD = 3.4, CHEST = 2.6, HAND = 1.9;
// pass trails by look (the ball's trail while a Style's pass flies)
const P = PAL3;
export const PASS_TRAILS = {
  ace: { style: 'ribbon', joint: 'ball', cols: [P.ace.core, P.ace.cyan, P.ace.blue, P.ace.cobalt], core: '#ffffff', width: 0.1, life: 0.16, minSpeed: 0, maxSpeed: 1, minDist: 0.1 },
  star: { style: 'flame', joint: 'ball', cols: [P.star.white, P.star.gold, P.star.orange, P.star.red], core: '#ffffff', width: 0.14, life: 0.22, minSpeed: 0, maxSpeed: 1, minDist: 0.1, spawn: { def: 'star.ember', every: 3, chance: 0.8 } },
  gold: { style: 'blade', joint: 'ball', cols: ['#ffffff', P.gold.cream, P.gold.yellow, P.gold.gold], core: '#ffffff', width: 0.07, life: 0.16, minSpeed: 0, maxSpeed: 1, minDist: 0.1 },
  thief: { style: 'torn', joint: 'ball', cols: [P.thief.violet, P.thief.crimson, P.thief.burgundy], core: P.thief.pale, edge: P.thief.edge, width: 0.12, life: 0.2, minSpeed: 0, maxSpeed: 1, minDist: 0.1, blend: 'alpha' },
};
const FLAME_RIBBON = { style: 'flame', joint: 'body', width: 0.3, life: 0.3, minSpeed: 2, maxSpeed: 9 };
const IMPACT_FRAME = {
  ace: { bg: '#081634', silCol: '#EAF7FF', lines: { n: 18, col: '#387FFF', inner: 0.35 } },
  star: { bg: '#21162F', silCol: '#FFF1CF', lines: { n: 18, col: '#FF791B', inner: 0.35 } },
  gold: { bg: '#100E12', silCol: '#FFD746', lines: { n: 16, col: '#E4AA24', inner: 0.4 } },
  thief: { bg: '#000000', silCol: '#F2DFEA', lines: { n: 20, col: '#7530A8', inner: 0.3 } },
};

export function createV3(v2, core, deps = {}) {
  defineAll3();
  const Pr = v2.prims;
  const rng = prng((v2.seed ^ 0x3f3) >>> 0);
  const pt = (p, z = 0) => (p && p.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: headingOf(p), speed: p.vel ? Math.hypot(p.vel.x, p.vel.y) : 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: p.z || 0, dir: p.dir || 0 } : null);
  const headingOf = (p) => (p.vel && Math.hypot(p.vel.x, p.vel.y) > 0.5 ? Math.atan2(p.vel.y, p.vel.x) : p.bodyFacing ?? p.facing ?? 0);
  const burst = (def, x, y, z, o = {}) => v2.burst(def, x, y, z, { rng, ...o, d: o.d || D0 });
  const lookOf = (id) => ZONE_LOOK[id] || id;
  const profOf = (id, awake = false) => (typeof id === 'string' ? profile3(id, { awakened: awake }) : id);

  // ---------------------------------------------------------------- auras (+ motion drives, awakened, zone)
  const wraps = [];
  function aura(p, id, level = 'active', opts = {}) {
    const W = {
      p, id, level, opts, awake: !!opts.awakened, au: null, zone: null, zoneId: null, accent: opts.accent || null, alive: true,
      m: { has: false, sp: 0, h: 0, z: 0, acc: 0, turn: 0, vz: 0, cd: Object.create(null) },
      get K() { return W.au ? W.au.K : 0; },
      get profile() { return W.au ? W.au.prof : null; },
      setLevel(l) { W.level = l; if (W.au) W.au.setLevel(l); if (W.zone) W.zone.setLevel(l); return W; },
      setAwakened(b) { b = !!b; if (b === W.awake) return W; W.awake = b; const old = W.au; W.au = attach(W); if (old) old.detach(); return W; },
      setZone(zid) {
        if (W.zone) { W.zone.detach(); W.zone = null; }
        W.zoneId = zid || null;
        if (!zid) return W;
        let look = lookOf(zid);
        if (look === 'zone.animalistic' && W.id === 'star') look = 'zone.animalisticStar';
        const prof = profile3(look);
        if (!prof) return W;
        W.zone = v2.aura(p, opts.corrupt ? corrupt(prof) : prof, W.level, { observerVisible: opts.observerVisible });
        if (prof.impacts && prof.impacts.on) v2.play(prof.impacts.on, pt(p), p, W.zone);
        return W;
      },
      setAccent(col) { W.accent = col || null; if (W.au) W.au.setAccents(col ? [col] : null); return W; },
      react(name, at) { if (W.au) W.au.react(name, at); return W; },
      pulse(n) { if (W.au) W.au.pulse(n); return W; },
      // the main profile's impacts, then the zone's
      impact(name, at = null, who = p) {
        const a = at || pt(p);
        for (const au of [W.au, W.zone]) { const acts = au && au.prof.impacts && au.prof.impacts[name]; if (acts) { v2.play(acts, a, who, au); return true; } }
        return false;
      },
      detach(now = false) { W.alive = false; if (W.au) W.au.detach(now); if (W.zone) W.zone.detach(now); const i = wraps.indexOf(W); if (i >= 0) wraps.splice(i, 1); return W; },
    };
    W.au = attach(W);
    if (opts.zone) W.setZone(opts.zone);
    wraps.push(W);
    return W;
  }
  function attach(W) {
    let prof = profOf(W.id, W.awake);
    if (!prof) return null;
    if (W.opts.corrupt) prof = corrupt(prof);
    const au = v2.aura(W.p, prof, W.level, { threats: W.opts.threats, observerVisible: W.opts.observerVisible, accents: W.accent ? [W.accent] : null });
    return au;
  }
  // motion drives: accel (speeding up, ft/s^2), tear (heading change at speed, rad/s; minSpeed ft/s), rise / descend
  // (vertical speed, ft/s; descend needs z > minZ D). Each has a cooldown 'every' (s); counts scale by budget v3Drive.
  const scaled = new WeakMap();
  function scaleActs(acts, k) {
    if (k >= 0.999) return acts;
    let e = scaled.get(acts);
    if (!e || e.k !== k) { e = { k, out: acts.map((a) => (a.n ? { ...a, n: Math.max(1, Math.round(a.n * k)) } : a)) }; scaled.set(acts, e); }
    return e.out;
  }
  const MA = { x: 0, y: 0, z: 0, dir: 0, speed: 0 };
  function drives(W, dt) {
    const au = W.au, p = W.p;
    if (!au || !au.alive || !p || !p.pos || dt <= 0) return;
    const m = W.m, vx = p.vel ? p.vel.x : 0, vy = p.vel ? p.vel.y : 0, sp = Math.hypot(vx, vy), h = sp > 0.5 ? Math.atan2(vy, vx) : m.h, z = p.z || 0;
    if (!m.has) { m.has = true; m.sp = sp; m.h = h; m.z = z; return; }
    const acc = (sp - m.sp) / dt, turn = sp > 0.5 ? Math.abs(angDiff(h, m.h)) / dt : 0, vz = p.vz != null ? p.vz : (z - m.z) / dt;
    m.acc = m.acc * 0.5 + acc * 0.5; m.turn = m.turn * 0.5 + turn * 0.5; m.vz = vz;
    m.sp = sp; m.h = h; m.z = z;
    for (const k in m.cd) m.cd[k] -= dt;
    const mo = au.prof.motion;
    if (!mo || !au.visible || au.K < 0.05) return;
    const kq = core.Q.budget.v3Drive ?? 1, d = au.d;
    MA.x = p.pos.x; MA.y = p.pos.y; MA.z = 0; MA.dir = h; MA.speed = sp;
    const fire = (key, spec) => { if ((m.cd[key] || 0) > 0) return; m.cd[key] = spec.every || 0.1; v2.play(scaleActs(spec.acts, kq), MA, p, au); };
    if (mo.accel && m.acc > mo.accel.thr) fire('accel', mo.accel);
    if (mo.tear && sp > (mo.tear.minSpeed || 0) && m.turn > mo.tear.thr) fire('tear', mo.tear);
    if (mo.rise && m.vz > mo.rise.thr) fire('rise', mo.rise);
    if (mo.descend && m.vz < -mo.descend.thr && z > (mo.descend.minZ || 0) * d) fire('descend', mo.descend);
  }

  // ---------------------------------------------------------------- impacts and trails
  function impact(id, name, at, who = null, au = null) {
    const prof = typeof id === 'string' ? profile3(id) : id;
    const acts = prof && prof.impacts && prof.impacts[name];
    if (!acts || !at) return false;
    v2.play(acts, at, who, au || (who && v2.auraOf(who)));
    return true;
  }
  function passTrail(ball, id = 'gold', o = {}) {
    const look = lookOf(id);
    const spec = look === 'zone.goldVision' ? profile3(look).passTrail : PASS_TRAILS[id] || PASS_TRAILS.gold;
    return v2.trail(ball, { ...spec, ...o });
  }
  // a flame ribbon behind an athlete (cols: the Style's palette, hot head first)
  function flameRibbon(p, o = {}) {
    const id = o.id || 'star', pal = PAL3[id] || PAL3.star;
    const cols = o.cols || (id === 'ace' ? [pal.core, pal.cyan, pal.blue, pal.cobalt] : id === 'gold' ? [pal.cream, pal.yellow, pal.gold, pal.bronze] : id === 'thief' ? [pal.pale, pal.violet, pal.crimson, pal.black] : [pal.white, pal.gold, pal.orange, pal.red, pal.maroon]);
    return v2.trail(p, { ...FLAME_RIBBON, cols, core: cols[0], d: dOf(p), ...o });
  }
  // a meteor trail: an outer flame band + a white-hot core thread, both recorded with height (joint 'body' carries z)
  function meteorTrail(p, o = {}) {
    const S = PAL3.star, d = dOf(p);
    const outer = v2.trail(p, { style: 'flame', joint: o.joint || 'body', cols: [S.white, S.gold, S.orange, S.red, S.maroon], core: '#ffffff', width: (o.width || 0.42), life: o.life || 0.4, minSpeed: 0, maxSpeed: 6, minDist: 0.12, d, spawn: { def: 'star.ember', every: 2, chance: 0.8 }, rt: o.rt });
    const inner = v2.trail(p, { style: 'thread', joint: o.joint || 'body', cols: ['#ffffff', S.white, S.gold], core: '#ffffff', width: 0.05, life: (o.life || 0.4) * 0.6, minSpeed: 0, maxSpeed: 6, minDist: 0.12, d, rt: o.rt });
    return { outer, inner, stop() { outer.stop(); inner.stop(); }, get alive() { return outer.alive || inner.alive; } };
  }
  // speed lines: thin streaks around a point (ft), along dir, flowing backward. o { dir, n, col, core, life, len (D), r (D), d }
  const lines = [];
  function speedLines(at, o = {}) {
    if (!at) return null;
    const n = Math.max(2, Math.round((o.n || 10) * (core.Q.budget.v3Drive ?? 1)));
    const L = { x: at.x, y: at.y, z: at.z || 0, dir: o.dir ?? at.dir ?? 0, n, col: o.col || '#ffffff', core: o.core || null, life: o.life || 0.22, len: o.len || 1.6, r: o.r || 1.4, d: o.d || 1, t: 0, seed: (rng() * 0x7fffffff) | 0 };
    lines.push(L);
    if (lines.length > 24) lines.shift();
    return L;
  }
  // an impact frame (classic impact.js): a flat background, the athlete as a solid silhouette, radial lines
  function impactFrame(at, who, o = {}) {
    const base = IMPACT_FRAME[o.id] || IMPACT_FRAME.ace;
    v2.play([{ impact: { dur: o.dur || 0.07, who: 'self', ...base, ...o.frame } }], at || pt(who), who);
  }

  // ---------------------------------------------------------------- afterimages
  const ghostSrc = [];
  function ghosts(p, o = {}) {
    const g = { p, col: o.col || '#1948D2', every: o.every || 0.06, life: o.life || 0.28, alpha: o.alpha ?? 0.55, add: o.add ?? true, dur: o.dur ?? 0, t: 0, acc: 0, alive: true, rt: !!o.rt, stop() { g.alive = false; } };
    ghostSrc.push(g);
    return g;
  }
  function falseSilhouette(p, dir, o = {}) {
    if (!deps.afterimage || !p || !p.J) return false;
    const dist = (o.dist ?? 1.2) * dOf(p);
    deps.afterimage(p, o.col || '#100E12', { life: o.life || 0.35, alpha: o.alpha ?? 0.7, add: !!o.add, dx: Math.cos(dir) * dist, dy: Math.sin(dir) * dist, rt: o.rt });
    if (o.edge !== false) burst(o.def || 'gold.shard', p.pos.x + Math.cos(dir) * dist, p.pos.y + Math.sin(dir) * dist, 0.6 * dOf(p), { n: 2, d: dOf(p) });
    return true;
  }

  // ---------------------------------------------------------------- status marks (Devour, Pillage target)
  const marks = [];
  function mark(q, kind = 'devour', dur = 1.5) {
    if (!q) return null;
    const ex = marks.find((m) => m.q === q && m.kind === kind);
    if (ex) { ex.dur = Math.max(ex.dur, ex.t + dur); return ex; }
    if (marks.length >= (core.Q.budget.v3Marks || 6)) marks.shift();
    const m = { q, kind, dur, t: 0, alive: true };
    marks.push(m);
    return m;
  }
  function unmark(q, kind = null) { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].q === q && (!kind || marks[i].kind === kind)) marks.splice(i, 1); }

  // ---------------------------------------------------------------- set pieces
  // the backboard flash: a white flash, glass-like fragments (gravity, bounce, glint), a ripple and streaks
  function backboard(at, o = {}) {
    if (!at) return;
    v2.play([{ v: 'star.flash', n: 1 }, { v: 'star.ripple', scale: 1.1 }, { v: 'star.glass', n: o.n || 10, dir: 'with', spread: 2 }, { v: 'star.streak', n: 3, dir: 'random' }], { ...at, dir: o.dir ?? at.dir ?? 0 }, o.who || null);
  }
  // Sky Leap: stage 'windup' | 'launch' | 'air' | 'catch' | 'land'
  const SKY = { windup: 'skyWindup', launch: 'skyLaunch', air: 'skyAir', catch: 'skyCatch', land: 'skyLand' };
  function skyLeap(stage, p, at = null) { return impact('star', SKY[stage] || stage, at || pt(p), p); }
  // Devour: the field on Thief, a pull thread from each affected opponent, a mark on each
  function devour(p, opponents = [], o = {}) {
    const look = profile3('zone.devour');
    v2.play(look.impacts.on, pt(p), p);
    const tp = pt(p, CHEST * dOf(p));
    for (const q of opponents) {
      if (!q || !q.pos) continue;
      const at = { ...pt(q), tx: tp.x, ty: tp.y, tz: tp.z };
      v2.play(look.impacts.pull, at, q);
      mark(q, 'devour', o.dur || 2);
    }
  }
  // a thin horizontal glint pair at head height (the directive's "eye" motifs are never drawn as eyes)
  function glint(p, id = 'gold') {
    const def = `${PROFILE3_IDS.includes(id) ? id : 'gold'}.glint`, at = pt(p);
    if (!at) return;
    v2.play([{ v: def, n: 1, dir: 0, z: HEAD }, { v: def, n: 1, dir: Math.PI, z: HEAD }], at, p);
  }
  // Golden Eye (gold.goldenEye): 'lock' = a glint at Gold's head snaps to the ball and a thin gold line pulls it in;
  // 'catch' = the gold-white absorption burst at Gold's hands. ball: { x, y, z } (ft) or the ball object
  function goldenEye(p, ball, stage = 'lock') {
    const at = pt(p);
    if (!at) return false;
    if (stage === 'lock' && ball) { at.tx = ball.x; at.ty = ball.y; at.tz = ball.z || 0; at.dir = Math.atan2(ball.y - at.y, ball.x - at.x); }
    return impact('gold', stage === 'lock' ? 'goldenEyeLock' : 'goldenEye', at, p);
  }

  // ---------------------------------------------------------------- the routes, the backdrop, the cue registry
  const routes = createRoutes(core, {
    prims: Pr, afterimage: deps.afterimage || null,
    impact: (name, at, who) => impact('ace', name, at, who),
    burst: (def, x, y, z, o) => burst(def, x, y, z, o),
  });
  const cosmicL = createCosmic(core, { prims: Pr });
  const cues = createCues({ v2, v3: null, styleOf: deps.styleOf || null, report: deps.report || null });

  // ---------------------------------------------------------------- the v2 extension: update + draw
  const ext = {
    update(dtR, dtS) {
      for (let i = 0; i < wraps.length; i++) {
        const W = wraps[i];
        if (W.au && !W.au.alive) W.au = null;
        drives(W, W.au && W.au.prof.clock === 'real' ? dtR : dtS);
      }
      const B = core.Q.budget;
      for (let i = ghostSrc.length - 1; i >= 0; i--) {
        const g = ghostSrc[i], dt = g.rt ? dtR : dtS;
        g.t += dt;
        if (!g.alive || (g.dur > 0 && g.t > g.dur) || !g.p || !g.p.J) { ghostSrc.splice(i, 1); continue; }
        g.acc -= dt;
        // at most budget v3Ghosts ghosts alive per source: the interval stretches to life / v3Ghosts
        if (g.acc <= 0 && deps.afterimage && B.v3Ghosts > 0) { g.acc = Math.max(g.every, g.life / B.v3Ghosts); deps.afterimage(g.p, g.col, { life: g.life, alpha: g.alpha, add: g.add, rt: g.rt }); }
      }
      for (let i = lines.length - 1; i >= 0; i--) { lines[i].t += dtR; if (lines[i].t > lines[i].life) lines.splice(i, 1); }
      for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; m.t += dtS; if (m.t > m.dur) marks.splice(i, 1); }
      routes.update(dtR, dtS);
      cosmicL.update(dtR, dtS);
    },
    draw(c, L, rigs, front) {
      routes.draw(c, L);
      cosmicL.draw(c, L);
      if (L === LAYER.air && lines.length) drawLines(c);
      if ((L === LAYER.groundAura || L === LAYER.air) && marks.length) drawMarks(c, L);
    },
    counts() { return { v3Auras: wraps.length, v3Routes: routes.count, v3Cosmic: cosmicL.count, v3Lines: lines.length, v3Marks: marks.length, v3Ghosts: ghostSrc.length }; },
    clear() { for (const W of wraps.slice()) W.detach(true); wraps.length = 0; ghostSrc.length = 0; lines.length = 0; marks.length = 0; routes.clear(); cosmicL.clear(); },
  };
  function drawLines(c) {
    Pr.setupProj();
    const S = Pr.S(), ms = motionScale();
    for (const Ln of lines) {
      const f = Ln.t / Ln.life, a = (1 - f) * (1 - f), dx = Math.cos(Ln.dir), dy = Math.sin(Ln.dir), nx = -dy, ny = dx, len = Ln.len * Ln.d * S, R = Ln.r * Ln.d * S;
      const X = Pr.PX(Ln.x), Y = Pr.PY(Ln.y, Ln.z);
      c.globalAlpha = Math.round(a * 8) / 8;
      if (c.globalAlpha <= 0) continue;
      for (let k = 0; k < Ln.n; k++) {
        const h1 = ((Ln.seed + k * 2654435761) >>> 0) / 4294967296, h2 = ((Ln.seed ^ (k * 40503)) >>> 0) % 1000 / 1000;
        const off = (h1 * 2 - 1) * R, back = (0.4 + h2 * 0.8) * R + f * len * 1.4 * ms, l = len * (0.5 + h2 * 0.6) * (1 - f * 0.5);
        const x0 = X + nx * off - dx * back, y0 = Y + (ny * off - dy * back) * 0.6;
        c.fillStyle = k % 3 === 0 && Ln.core ? Ln.core : Ln.col;
        line(c, x0, y0, x0 - dx * l, y0 - dy * l * 0.6, 1);
      }
    }
    c.globalAlpha = 1;
  }
  // a status mark: a broken violet ring + a dark pressure disc at the feet, a small horizontal bar above the head.
  // Observer-honest: a mark on someone the viewer can't see isn't drawn.
  function drawMarks(c, L) {
    Pr.setupProj();
    const S = Pr.S(), ms = motionScale(), T = PAL3.thief;
    for (const m of marks) {
      const q = m.q;
      if (!q || !q.pos || !v2.observerVisible(q)) continue;
      const d = dOf(q), X = Pr.PX(q.pos.x), K = Math.min(1, m.t / 0.12) * Math.min(1, (m.dur - m.t) / 0.25);
      if (K <= 0.02) continue;
      if (L === LAYER.groundAura) {
        const Y = Pr.PY(q.pos.y, 0), r = 0.6 * d * S;
        if (dith(c, T.black, 0.4 * K)) { ringPx(c, X, Y, r * 0.8, r * 0.48, Math.max(2, r * 0.35)); }
        c.globalAlpha = Math.round(0.9 * K * 8) / 8; c.fillStyle = m.kind === 'pillage' ? T.crimson : T.violet;
        const sp = m.t * 1.2 * ms;
        for (let k = 0; k < 5; k++) { const a0 = sp + k * TAU / 5; ringPx(c, X, Y, r, r * 0.6, 1, a0, a0 + TAU / 8); }
      } else {
        const Y = Pr.PY(q.pos.y, (q.z || 0) + (HEAD + 0.7) * d), w = Math.max(3, Math.round(0.35 * d * S));
        c.globalAlpha = Math.round(K * 8) / 8; c.fillStyle = T.black; c.fillRect(Math.round(X - w - 1), Math.round(Y - 1), w * 2 + 3, 3);
        c.fillStyle = m.kind === 'pillage' ? T.crimson : T.violet; c.fillRect(Math.round(X - w), Math.round(Y), w * 2 + 1, 1);
        c.fillStyle = T.pale; c.fillRect(Math.round(X - w + ((m.t * 6 * ms) % (w * 2 + 1))), Math.round(Y), 1, 1);
      }
    }
    c.globalAlpha = 1;
  }
  const off = v2.extend(ext);

  const v3 = {
    core, v2, cues, rng, Q: core.Q,
    // profiles
    profile: (id, opts) => profile3(id, opts), ids: PROFILE3_IDS, zones: ZONE3_IDS, ZONE_LOOK, PAL: PAL3, ACCENT: ACCENT3,
    // auras
    aura, auras: wraps, auraOf: (p) => { for (let i = wraps.length - 1; i >= 0; i--) if (wraps[i].p === p && wraps[i].alive) return wraps[i]; return null; },
    impact, play: (acts, at, who) => v2.play(acts, at, who), burst,
    // trails, lines, frames, afterimages
    passTrail, flameRibbon, meteorTrail, speedLines, impactFrame, ghosts, falseSilhouette,
    // set pieces
    route: (p, o) => routes.route(p, o), cosmic: (o) => cosmicL.cosmic(o), backboard, skyLeap, devour, mark, unmark, glint, goldenEye,
    // the stolen overlay
    corrupt: (b, o) => corrupt(b, { v2, ...o }), overlayActs, signatureOf, modeOf,
    // per frame state
    counts: ext.counts, clear: ext.clear, detach: off,
    get marks() { return marks; }, get lines() { return lines; },
  };
  cues.setV3(v3);
  return v3;
}
