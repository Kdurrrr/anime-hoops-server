// fx/aura.js - the layered aura engine (spec 5.1, Layers A-F). A profile is a plain data object (a Style writes its
// own); attach it to an athlete and set a level. Levels blend over time; every layer reads the athlete's real motion
// (speed, acceleration, hard stops, planted feet, the dribble's bounce) every frame.
//
//   const au = fx.aura(p, PROFILE, 'active')      levels: 'off' 'hint' 'active' 'awakened' 'max' (or 0..1)
//   au.setLevel('awakened');  au.react('steal', { x, y, z, dir });  au.pulse(0.5);  au.flash('#fff', 0.15);  au.detach()
//
// Profile (every number may be [atLowIntensity, atFullIntensity], lerped by the aura's intensity k):
//   blend 4 (1/s level blending), clock 'sim'|'real', pulse { rate, depth } (breathing), flicker 0..1 (instability)
//   ground   [component...]  Layer A, drawn under the bodies. Components: { type, ...params }
//            'disc'      { r, col, density, stretch }                   a dithered energy pool, smeared backward
//            'flameRing' { r, teeth, jag, cols: [line, fill], w, spin, density }   a jagged ring of flame teeth
//            'arcs'      { r, n, span, spin, col, w }                   rotating arc fragments
//            'glyph'     { glyph, r, spin, col, n, alpha }              ticks / reticle / hexring / star / constellation / card / seven / dice
//            'hexgrid'   { r, cell, col, alpha }                        a hex floor grid under the feet
//            'pressure'  { r0, r1, n, rate, col, w }                    heavy bands expanding outward
//            'pulse'     { r, rate, col, w }                            a ring breathing out at intervals
//            'streaks'   { n, len, col }                                floor streaks thrown backward when fast
//            'crackle'   { rate, len, n, cols }                         lightning crawling out from the feet
//   light    { col, r, k }   floor energy light into the light buffer
//   outline  { cols: [outer, inner], thick, pulse, protrude, alpha, add }                        Layer B
//   tongues  (one spec or an array of them, e.g. bright flames over a darker, wider under-layer)
//            { variant: 'flame'|'pressure'|'electric'|'geometric', rate, max, len, w, life, cols: [core, mid, outer],
//              rise, bend, spread, curl, stretch, h: [lo, hi] (fraction of height), front 0.55 (scale in front of
//              the body, 0 = only behind), add }        Layer C
//   particles [{ preset, rate, at: 'feet'|'body'|'ring'|'head'|'hands'|'ball', r, z, layer: 'body'|'air'|'ground' }]  D
//   trail    { joint, cols, width, life, k: [lo, hi] (width x by intensity), breakPreset, ... trails.js opts }  E
//   afterimage { col, minK, every, minSpeed, life, alpha, add }
//   bolts    { rate, r, cols, w, life, branches }    electric arcs around the body
//   react    { footPlant, bounce, accel, hardStop, takeoff, land, steal, ankle, block, release, dunk, zoneOn,
//              awakenOn, ...any name: [action...] }                                              Layer F
//            actions (fx.play): { burst, n, dir }, { ring: {...} }, { pulses: {...} }, { decal: kind, ... },
//            { bolt }, { crawl: {...} }, { arcs: n }, { glow: {...} }, { impact: {...} }, { shake }, { text, as },
//            { sfx }, { afterimage: col }, { pulse: 0.5 }, { flash: col }, any with at: seconds (delay), chance
//   family   { type: flame|electric|organic|spatial|geometric|atmospheric, ...params } or an array (aurafam.js)
//   states   the state machine's shares (aurastate.js) or false (K = the eased level, the old behaviour)
//   bendGain how far the motion springs lean this aura (1)       role 'primary' (default) | 'zone' (compose.js)
//
// Request 14 s.13/14: every frame the aura reads the athlete (aurastate.js: idle / walk / sprint / dribble, ability,
// ultimate, awakened, activation, expire) and eases its intensity under the Style's level; its tongues and families
// bend with the motion springs; a Zone-role aura is a secondary accent (compose.js: its share of the budget, at most
// ZONE_CAP). Randomness: one prng stream per aura (prng.js), never Math.random.
import { Pool } from './pool.js';
import { prng, seedOf } from './prng.js';
import { createAuraState, readAthlete, stepAuraState, stateCfg, createBend, stepBend } from './aurastate.js';
import { famSpecs, createFamily, updateFamily, drawFamily, drawFamilyGround } from './aurafam.js';
import { isZoneRole, ZONE_CAP } from './compose.js';
import { motionScale } from './quality.js';
import { line, ring as ringPx, crescent, pattern, disc, star4 } from './raster.js';
import { drawGlyph } from './shapes.js';
import { glowDisc } from './glow.js';
import { curve, at } from './curves.js';
import { V, TAU, clamp, approach, hash, anchorAt, pt } from './util.js';

export const LEVELS = { off: 0, hint: 0.25, active: 0.55, awakened: 0.8, max: 1 };
const VARIANT = { flame: 0, pressure: 1, electric: 2, geometric: 3 };
const FLAME = curve('flame'), HEAVY = curve('heavy');
const GX = new Float32Array(64), GY = new Float32Array(64);
const DEF_T = ['#ffffff', '#22e978', '#087a47'];

export function createAuras(core, m) {
  const list = [];
  const tongues = new Pool(() => ({ owner: null, spec: null, ang: 0, h: 0, len: 1, w: 2, age: 0, life: 0.5, seed: 0, v: 0, ox: 0, oy: 0 }), 96);
  const P = pt();
  const LV = (l) => (typeof l === 'number' ? l : LEVELS[l] ?? 0);
  let made = 0;
  const C = () => m.compose || null;

  function attach(p, prof, level = 'active') {
    const rng = prng(seedOf(p && p.name, prof && prof.id, made++));
    const a = {
      p, prof, target: LV(level), k: 0, boost: 0, alive: true, t: rng() * 10, K: 0, seedR: (rng() * 1e6) | 0, dying: false, rng,
      S: createAuraState(), bend: createBend(), fam: null, role: 'primary', grants: { ability: 1, ultimate: 1, awakening: 1 },
      sp: 0, spPrev: 0, accS: 0, sMax: 0, dir: 0, stretch: 0, expand: 0, planted: [true, true], ballZ: 0, ballDesc: false, grounded: true,
      cd: { footPlant: 0, accel: 0, hardStop: 0, bounce: 0 }, tg: [], tAcc: [], bAcc: 0, cAcc: 0, pAcc: [], pOpt: [],
      ol: null, tr: null, ai: null, ev: { x: 0, y: 0, z: 0, dir: 0, speed: 0 },
      get level() { return this.target; },
      setLevel(l) { this.target = LV(l); return this; },
      react(name, payload) { react(this, name, payload, false); return this; },
      pulse(n = 0.4) { this.boost = Math.min(1, this.boost + n); return this; },
      flash(col = '#ffffff', dur = 0.15) { if (this.ol) this.ol.flash(col, dur); return this; },
      setProfile(pr) { teardown(this); this.prof = pr; setup(this); return this; },
      get state() { return this.S.state; },
      detach(now = false) { if (now) { this.alive = false; } else { this.target = 0; this.dying = true; } return this; },
    };
    setup(a);
    list.push(a);
    return a;
  }
  function setup(a) {
    const pr = a.prof;
    a.role = isZoneRole(pr) ? 'zone' : pr.role || 'primary';
    const fs = famSpecs(pr);
    a.fam = fs ? fs.map((s, i) => { const F = createFamily(s, (a.seedR + i * 7919) >>> 0); F.emitGhost = (col, o) => { if (m.afterimages && a.p && a.p.J) m.afterimages.afterimage(a.p, col, o); }; return F; }) : null;
    a.pAcc.length = 0; a.pOpt.length = 0;
    a.tg = Array.isArray(pr.tongues) ? pr.tongues : pr.tongues ? [pr.tongues] : [];
    a.tAcc = a.tg.map(() => 0);
    for (const e of pr.particles || []) { a.pAcc.push(0); a.pOpt.push({ n: 1, anchor: a.p, owner: a, layer: e.layer || 'body', r: e.spread ?? undefined, rt: pr.clock === 'real' }); }
    if (pr.outline) a.ol = m.outlines.outline(a.p, pr.outline);
    if (pr.trail) a.tr = m.trails.trail(a.p, { joint: 'body', rt: pr.clock === 'real', ...pr.trail });
    if (pr.afterimage) { a.ai = m.afterimages.afterimages(a.p, { ...pr.afterimage, rt: pr.clock === 'real' }); a.ai.on = false; }
  }
  function teardown(a) {
    if (a.ol) a.ol.stop();
    if (a.tr) a.tr.stop();
    if (a.ai) a.ai.stop();
    a.ol = a.tr = a.ai = null;
    tongues.killWhere((q) => q.owner === a);
    for (let i = 0; i < tongues.n; i++) if (tongues.items[i].owner === a) tongues.items[i].owner = null;
    m.particles.clear(a);
  }
  // auto (motion-detected) reactions need a visible aura; explicit ones (a Style's steal, awakenOn) always play
  function react(a, name, payload, auto = true) {
    const acts = a.prof.react && a.prof.react[name];
    if (!acts || (auto && a.K < 0.05)) return;
    let ev = payload;
    if (!ev) { anchorAt(a.p, 'feet', P); ev = a.ev; ev.x = P.x; ev.y = P.y; ev.z = 0; ev.dir = a.dir; ev.speed = a.sp; }
    m.play(acts, ev, a.p, a);
  }

  // ---------------------------------------------------------------- update
  function update(dtR, dtS) {
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i], pr = a.prof, p = a.p, d = pr.clock === 'real' ? dtR : dtS;
      if (!a.alive || (a.dying && a.k < 0.01)) { teardown(a); list.splice(i, 1); continue; }
      if (d === 0) continue;
      a.t += d;
      a.k = approach(a.k, a.target, pr.blend ?? 4, d);
      a.boost *= Math.exp(-5 * d);
      let K = stateK(a, d);
      if (pr.pulse) K *= 1 - (pr.pulse.depth ?? 0.2) * (0.5 + 0.5 * Math.sin(a.t * TAU * (pr.pulse.rate ?? 1)));
      if (pr.flicker && a.rng() < pr.flicker * 0.35) K *= 0.45;
      a.K = K;
      if (!p.pos) continue;
      motion(a, d);
      stepBend(a.bend, p.vel ? p.vel.x : 0, p.vel ? p.vel.y : 0, d, pr.bendGain ?? 1, motionScale());
      if (a.fam) for (let f = 0; f < a.fam.length; f++) updateFamily(a.fam[f], a, d, core);
      if (a.ol) a.ol.k = K;
      if (a.tr) a.tr.widthMul = K < 0.05 ? 0 : V(pr.trail.k ?? [0.3, 1], K);
      if (a.ai) a.ai.on = K >= (pr.afterimage.minK ?? 0.5);
      if (K < 0.02) continue;
      const B = core.Q.budget;
      // Layer C: tongues
      for (let ti = 0; ti < a.tg.length; ti++) {
        const tg = a.tg[ti];
        a.tAcc[ti] += V(tg.rate ?? [4, 14], K) * (1 + Math.min(1, a.sp / 18) * (tg.speedRate ?? 0.6)) * d;
        const cap = Math.min(B.tongues, Math.round(V(tg.max ?? [3, 12], K)));
        let live = 0; for (let j = 0; j < tongues.n; j++) if (tongues.items[j].spec === tg && tongues.items[j].owner === a) live++;
        while (a.tAcc[ti] >= 1) { a.tAcc[ti] -= 1; if (live < cap) { spawnTongue(a, tg, K); live++; } }
      }
      // Layer D: ambient particles
      const ps = pr.particles;
      if (ps) for (let j = 0; j < ps.length; j++) {
        const e = ps[j];
        a.pAcc[j] += V(e.rate, K) * d;
        while (a.pAcc[j] >= 1) { a.pAcc[j] -= 1; if (spawnAt(a, e, P)) m.particles.burst(e.preset, P.x, P.y, P.z, a.pOpt[j]); }
      }
      // electric arcs around the body
      if (pr.bolts) { a.bAcc += V(pr.bolts.rate, K) * d; while (a.bAcc >= 1) { a.bAcc -= 1; m.lightning.arcs(p, pr.bolts); } }
      // crackle components: lightning crawling from the feet
      if (pr.ground) for (const g of pr.ground) if (g.type === 'crackle') {
        a.cAcc += V(g.rate, K) * d;
        while (a.cAcc >= 1) { a.cAcc -= 1; m.lightning.crawl(p.pos.x, p.pos.y, { n: g.n || 1, len: V(g.len ?? 1.6, K), cols: g.cols, dir: a.sp > 4 ? a.dir + Math.PI : undefined, fan: 1.6 }); }
      }
    }
    for (let i = tongues.n - 1; i >= 0; i--) {
      const q = tongues.items[i], a = q.owner;
      const d = a && a.prof.clock === 'real' ? dtR : dtS;
      q.age += d;
      if (!a || !a.alive || q.age >= q.life) { q.owner = null; q.spec = null; tongues.kill(i); }
    }
  }
  // the state machine (aurastate.js) under the Style's level, the composition grants (compose.js), the boost on top
  function stateK(a, d) {
    const pr = a.prof, p = a.p, cm = C();
    if (p) readAthlete(a.S, p);
    if (pr.states === false) return clamp(a.k + a.boost, 0, 1);
    const g = a.grants;
    if (cm && p && a.role === 'primary') { g.ability = cm.grant(p, 'ability'); g.ultimate = cm.grant(p, 'ultimate'); g.awakening = cm.grant(p, 'awakening'); }
    let K = stepAuraState(a.S, stateCfg(pr, a.role), d, a.target, a.k, a.dying, g);
    if (a.role === 'zone') {
      K = Math.min(ZONE_CAP, K * (cm && p ? cm.grant(p, 'zone') : 1));
      if (cm && p && !a.dying) cm.request(p, 'zone', K);
    } else if (cm && p && !a.dying && a.role === 'primary') {
      cm.request(p, 'primary', a.k * a.S.mul + a.S.lift); cm.request(p, 'ability', a.S.reqAbility); cm.request(p, 'ultimate', a.S.reqUltimate); cm.request(p, 'awakening', a.S.reqAwakened);
    }
    return clamp(K + a.boost, 0, 1);
  }
  const JL = ['hipC', 'chest', 'head', 'shC'];
  function spawnAt(a, e, out) {
    const p = a.p, J = p.J;
    const rnd = a.rng, R = rnd.pick;
    switch (e.at || 'feet') {
      case 'body': { const j = (J && J[JL[(rnd() * JL.length) | 0]]) || null; if (!j) return false; out.x = j.x + (rnd() - 0.5) * 1.2; out.y = j.y + (rnd() - 0.5) * 0.8; out.z = j.z + (j === J.head ? 0.5 : 0); return true; }
      case 'ring': { const an = rnd() * TAU, r = R(e.r ?? 1.4); out.x = p.pos.x + Math.cos(an) * r; out.y = p.pos.y + Math.sin(an) * r * 0.7; out.z = R(e.z ?? [0, 4]); return true; }
      case 'head': if (!J || !J.head) return false; out.x = J.head.x + (rnd() - 0.5) * 0.8; out.y = J.head.y; out.z = J.head.z + 0.8 + rnd() * 0.6; return true;
      case 'hands': { const h = J && J.hand && J.hand[rnd() < 0.5 ? -1 : 1]; if (!h) return false; out.x = h.x; out.y = h.y; out.z = h.z; return true; }
      case 'ball': { const b = p.ball; if (!b) return false; out.x = b.x; out.y = b.y; out.z = b.z; return true; }
      default: { const an = rnd() * TAU, r = Math.sqrt(rnd()) * R(e.r ?? 0.9); out.x = p.pos.x + Math.cos(an) * r; out.y = p.pos.y + Math.sin(an) * r * 0.7; out.z = R(e.z ?? [0, 0.3]); return true; }
    }
  }
  function spawnTongue(a, tg, K) {
    const q = tongues.get();
    if (!q) return;
    q.owner = a; q.spec = tg; q.v = VARIANT[tg.variant || 'flame'] ?? 0;
    // around the body, biased to the trailing side when moving
    const rnd = a.rng, R = rnd.pick;
    let ang = rnd() * TAU;
    if (a.sp > 6 && rnd() < 0.6) ang = a.dir + Math.PI + (rnd() - 0.5) * 2.2;
    q.ang = ang; q.h = R(tg.h ?? [0.1, 0.85]); q.len = R(tg.len ? [V(tg.len, K) * 0.6, V(tg.len, K)] : [1, 2]);
    q.w = V(tg.w ?? [2, 3], K) * (0.7 + rnd() * 0.5); q.age = 0; q.life = R(tg.life ?? [0.35, 0.7]); q.seed = (rnd() * 1e6) | 0;
    q.ox = (rnd() - 0.5) * 0.4; q.oy = (rnd() - 0.5) * 0.3;
  }
  function motion(a, d) {
    const p = a.p, v = p.vel || P, sp = Math.hypot(v.x || 0, v.y || 0);
    a.spPrev = a.sp; a.sp = sp;
    if (sp > 2) a.dir = Math.atan2(v.y, v.x);
    const acc = (sp - a.spPrev) / d;
    a.accS = approach(a.accS, acc, 18, d);
    for (const k in a.cd) a.cd[k] -= d;
    a.sMax = Math.max(sp, a.sMax - 32 * d);
    a.stretch = approach(a.stretch, clamp((sp - 3) / 17, 0, 1) * (a.accS > 4 ? 1.25 : 1), 7, d);
    a.expand *= Math.exp(-4.5 * d);
    const R0 = a.prof.react || {};
    const ev = a.ev;
    // hard stop: was fast a moment ago, nearly still now
    if (a.sMax > 11.5 && sp < a.sMax * 0.32 && a.cd.hardStop <= 0) {
      a.cd.hardStop = 0.45; a.expand = 1; a.sMax = sp;
      if (R0.hardStop) { ev.x = p.pos.x; ev.y = p.pos.y; ev.z = 0; ev.dir = a.dir; ev.speed = sp; react(a, 'hardStop', ev); }
    }
    if (a.accS > 28 && sp > 6 && a.cd.accel <= 0) {
      a.cd.accel = 0.5;
      if (R0.accel) { ev.x = p.pos.x; ev.y = p.pos.y; ev.z = 0; ev.dir = a.dir; ev.speed = sp; react(a, 'accel', ev); }
    }
    // feet planting
    const F = p.feet;
    if (F) for (let i = 0; i < F.length && i < 2; i++) {
      const pl = !!F[i].planted;
      if (pl && !a.planted[i] && sp > (R0.footPlantMin ?? 5) && a.cd.footPlant <= 0 && R0.footPlant) {
        a.cd.footPlant = 0.07; ev.x = F[i].x; ev.y = F[i].y; ev.z = 0; ev.dir = a.dir; ev.speed = sp; react(a, 'footPlant', ev);
      }
      a.planted[i] = pl;
    }
    // the dribble's bounce: the held ball's height turning from falling to rising near the floor
    const b = p.ball;
    if (b) {
      const z = b.z || 0, rising = z > a.ballZ + 1e-4;
      if (rising && a.ballDesc && a.ballZ < 1.3 && R0.bounce && a.cd.bounce <= 0) { a.cd.bounce = 0.12; ev.x = b.x; ev.y = b.y; ev.z = 0; ev.dir = a.dir; ev.speed = sp; react(a, 'bounce', ev); }
      a.ballDesc = z < a.ballZ - 1e-4; a.ballZ = z;
    }
    const g = p.grounded !== false;
    if (g !== a.grounded) { ev.x = p.pos.x; ev.y = p.pos.y; ev.z = 0; ev.dir = a.dir; ev.speed = sp; react(a, g ? 'land' : 'takeoff', ev); }
    a.grounded = g;
  }

  // ---------------------------------------------------------------- drawing (ctx in camera transform)
  const posed = (p) => !!(p.J && p.J.hip && p.J.chest);
  // (q14) a live cinematic can slide the body on the floor (its render proxy stands on its own point, the athlete
  // never moves): the aura is drawn shifted by the same amount, so it stays on the body (0, 0 when not slid)
  const SL = { x: 0, y: 0 };
  function slideOf(p) {
    SL.x = 0; SL.y = 0;
    const q = core.rigOf ? core.rigOf(p) : p;
    if (q && q !== p && q.pos && p.pos && q.pos !== p.pos) { SL.x = (q.pos.x - p.pos.x) * core.PPF; SL.y = (q.pos.y - p.pos.y) * core.PPF; }
    return SL.x !== 0 || SL.y !== 0;
  }
  const shift = (c, l, on) => { if (!on) return; c.save(); c.translate(SL.x, SL.y); if (l) { l.save(); l.translate(SL.x, SL.y); } };
  const unshift = (c, l, on) => { if (!on) return; c.restore(); if (l) l.restore(); };
  function drawGround(c, l) {
    const PPF = core.PPF, gq = core.Q.budget.ground;
    for (const a of list) {
      const K = a.K, p = a.p;
      if (K < 0.02 || !posed(p)) continue;
      const sl = slideOf(p); shift(c, l, sl);
      try { groundOne(c, l, a, K, p, PPF, gq); } finally { unshift(c, l, sl); }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  function groundOne(c, l, a, K, p, PPF, gq) {
    {
      const X = Math.round(p.pos.x * PPF), Y = Math.round(p.pos.y * PPF), pr = a.prof;
      if (pr.light && l && core.Q.budget.glow) { const r = V(pr.light.r ?? 2.5, K) * PPF * (1 + a.expand * 0.4); glowDisc(l, X, Y, r, r * 0.6, pr.light.col, V(pr.light.k ?? [0.2, 0.6], K)); }
      if (a.fam) for (let f = 0; f < a.fam.length; f++) drawFamilyGround(a.fam[f], c, l, a, core);
      if (!pr.ground) return;
      for (const g of pr.ground) {
        if (g.detail && g.detail > gq) continue;
        groundComp(c, a, g, X, Y, K);
      }
    }
  }
  function groundComp(c, a, g, X, Y, K) {
    const PPF = core.PPF, sq = g.squash ?? 0.6, t = a.t, st = a.stretch, ex = a.expand, dir = a.dir;
    const bx = -Math.cos(dir) * st, by = -Math.sin(dir) * st;     // backward unit * stretch
    c.globalCompositeOperation = g.add === false ? 'source-over' : 'lighter';
    c.globalAlpha = Math.round(clamp(V(g.alpha ?? 1, K), 0, 1) * 8) / 8;
    switch (g.type) {
      case 'disc': {
        const r = V(g.r ?? 1.2, K) * PPF * (1 + ex * 0.5), s = g.stretch ?? 0.6;
        const f = pattern(g.col || '#087a47', V(g.density ?? [0.15, 0.4], K));
        if (!f) break;
        c.fillStyle = f;
        disc(c, X + bx * r * s * 0.6, Y + by * r * s * 0.6 * sq, r * (1 + st * s * 0.5 * Math.abs(Math.cos(dir))), r * sq * (1 + st * s * 0.5 * Math.abs(Math.sin(dir))));
        break;
      }
      case 'flameRing': {
        const teeth = g.teeth || 9, n = Math.min(32, teeth * 2), R0 = V(g.r ?? 1.3, K) * PPF * (1 + ex * 0.6), jag = V(g.jag ?? 0.35, K), spin = (g.spin ?? 0.8) * t;
        const tick = (t * (g.rate ?? 12)) | 0;
        for (let i = 0; i < n; i++) {
          const th = spin + (i / n) * TAU, back = Math.max(0, -Math.cos(th - dir)) * st * (g.stretch ?? 1.2);
          const rr = R0 * (1 + back) * (i & 1 ? 1 - jag * 0.5 : 1 + jag * hash(a.seedR + i * 7 + tick * 31));
          GX[i] = X + Math.cos(th) * rr; GY[i] = Y + Math.sin(th) * rr * sq;
        }
        const cols = g.cols || ['#22e978', '#087a47'];
        if (cols[1]) { const f = pattern(cols[1], V(g.density ?? [0.15, 0.35], K)); if (f) { c.fillStyle = f; disc(c, X + bx * R0 * 0.4, Y + by * R0 * 0.4 * sq, R0 * (1 + st * 0.5), R0 * sq * (1 + st * 0.3)); } }
        c.fillStyle = cols[0];
        for (let i = 0; i < n; i++) line(c, GX[i], GY[i], GX[(i + 1) % n], GY[(i + 1) % n], g.w || 1);
        break;
      }
      case 'arcs': {
        const r = V(g.r ?? 1.6, K) * PPF * (1 + ex * 0.5), nA = g.n || 3, span = g.span ?? 0.7, rot = (g.spin ?? 1.2) * t;
        c.fillStyle = g.col || '#ffc84d';
        for (let i = 0; i < nA; i++) { const a0 = rot + (i / nA) * TAU; ringPx(c, X + bx * r * 0.3, Y + by * r * 0.3 * sq, r, r * sq, g.w || 1, a0, a0 + span); }
        break;
      }
      case 'glyph': {
        const r = V(g.r ?? 1.6, K) * PPF * (1 + ex * 0.4);
        c.fillStyle = g.col || '#a1ffdc';
        drawGlyph(c, g.glyph || 'ticks', X, Y, r, sq, (g.spin ?? 0.4) * t, g.n || 12, g.seed || 7);
        break;
      }
      case 'hexgrid': {
        const r = V(g.r ?? 1.8, K) * PPF * (1 + ex * 0.6);
        c.fillStyle = g.col || '#a44dff';
        drawGlyph(c, 'hexgrid', X, Y, r, sq, 0, g.cell || 5, 1);
        break;
      }
      case 'pressure': {
        const r0 = V(g.r0 ?? 0.8, K) * PPF, r1 = V(g.r1 ?? 2.6, K) * PPF * (1 + ex * 0.5), nB = g.n || 3, rate = g.rate ?? 0.6;
        for (let i = 0; i < nB; i++) {
          const ph = (t * rate + i / nB) % 1, r = r0 + (r1 - r0) * at(HEAVY, ph) * 1, f = pattern(g.col || '#5b28d7', (1 - ph) * V(g.density ?? [0.35, 0.8], K));
          if (!f) continue;
          c.fillStyle = f;
          ringPx(c, X, Y, r, r * sq, g.w || 2);
        }
        break;
      }
      case 'pulse': {
        const ph = (t * (g.rate ?? 1.2)) % 1, r = V(g.r ?? 1.6, K) * PPF * (0.6 + 0.6 * ph);
        c.globalAlpha = Math.round(c.globalAlpha * (1 - ph) * 8) / 8;
        c.fillStyle = g.col || '#ffffff';
        ringPx(c, X, Y, r, r * sq, g.w || 1);
        break;
      }
      case 'streaks': {
        if (st < 0.15) break;
        const n = g.n || 4, L = V(g.len ?? 2.2, K) * PPF * st;
        c.fillStyle = g.col || '#ffd52a';
        for (let i = 0; i < n; i++) {
          const off = ((i + 0.5) / n - 0.5) * 1.4 * PPF, jit = hash(a.seedR + i + ((t * 20) | 0) * 7) * 0.6 + 0.4;
          const sx = X - Math.sin(dir) * off, sy = Y + Math.cos(dir) * off * sq;
          line(c, sx, sy, sx - Math.cos(dir) * L * jit, sy - Math.sin(dir) * L * jit * sq, 1);
        }
        break;
      }
      default: break;
    }
  }
  // Layer C tongues, behind (front=false) or in front of the bodies in rigs
  function drawTongues(c, rigs, front) {
    const PPF = core.PPF, HZ = core.HZ;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.fam || a.K < 0.03 || (rigs && rigs.indexOf(a.p) < 0) || !posed(a.p)) continue;
      const sl = slideOf(a.p); shift(c, null, sl);
      try { for (let f = 0; f < a.fam.length; f++) drawFamily(a.fam[f], c, a, core, front); } finally { unshift(c, null, sl); }
    }
    for (let i = 0; i < tongues.n; i++) {
      const q = tongues.items[i], a = q.owner;
      if (!a || a.K < 0.02 || (rigs && rigs.indexOf(a.p) < 0) || !posed(a.p)) continue;
      if ((Math.sin(q.ang) > 0) !== front) continue;
      const tg = q.spec, p = a.p, K = a.K, cols = tg.cols || DEF_T;
      const H = (p.d && p.d.H) || 6.4, life = q.age / q.life;
      const rx = (tg.r ?? 0.85), sp = Math.min(1, a.bend.mag);
      const bx = p.pos.x + Math.cos(q.ang) * rx + q.ox, by = p.pos.y + Math.sin(q.ang) * rx * 0.6 + q.oy, bz = Math.max(0, p.z || 0) + q.h * H * 0.9;
      // the motion springs (aurastate.js): roots lean back while running, tips lag, both swing on after a stop
      const bg = (tg.bend ?? 1) * 1.25, vx = a.bend.x * bg, vy = a.bend.y * bg, tvx = a.bend.tx * bg, tvy = a.bend.ty * bg;
      const spread = tg.spread ?? 0.5, ox = Math.cos(q.ang) * spread, oy = Math.sin(q.ang) * spread * 0.6;
      c.globalCompositeOperation = tg.add === false ? 'source-over' : 'lighter';
      // in front of the body tongues are shorter, thinner and fainter (the body and clothes stay readable)
      const fk = front ? (tg.front ?? 0.55) : 1, alpha = front ? 0.5 + 0.3 * fk : 1;
      if (fk <= 0) continue;
      const sl = slideOf(p); shift(c, null, sl);
      try { switch (q.v) {
        case 0: {                                                                    // flame: rising, curling, tapered
          const L = q.len * fk * at(FLAME, life) * (1 + (tg.stretch ?? 0.8) * sp) * (0.6 + 0.4 * K), rise = tg.rise ?? 1, curl = tg.curl ?? 1;
          const N = 6;
          for (let pass = 0; pass < 3; pass++) {
            if (pass === 2 && core.Q.budget.trailLayers < 2) break;
            c.fillStyle = cols[2 - pass]; c.globalAlpha = Math.round(alpha * (pass === 0 ? 0.6 : 1) * 8) / 8;
            let px = 0, py = 0;
            for (let k = 0; k <= N; k++) {
              const s = k / N;
              if (pass === 2 && s > 0.6) break;
              const wob = Math.sin(s * Math.PI * 1.6 * curl + q.seed * 0.01 + q.age * 9) * 0.35 * s * L;
              const lx = vx + (tvx - vx) * s, ly = vy + (tvy - vy) * s;
              const x = bx + (ox + lx) * L * s + wob, y = by + (oy + ly) * L * s, z = bz + rise * L * s * 1.1;
              const X = x * PPF, Y = (y - z * HZ) * PPF;
              const w = Math.max(1, Math.round(q.w * (front ? 0.7 : 1) * (1 - s) ** 0.7 + (pass === 0 ? 1 : pass === 2 ? -1 : 0)));
              if (k > 0) line(c, px, py, X, Y, w);
              px = X; py = Y;
            }
          }
          break;
        }
        case 1: {                                                                    // pressure: a heavy band pushing outward
          const ph = at(HEAVY, life), r = (rx + q.len * ph * fk) * PPF, span = 0.7 + q.len * 0.25, z = Math.max(0, p.z || 0) + q.h * H * 0.5;
          const X = p.pos.x * PPF, Y = (p.pos.y - z * HZ) * PPF;
          c.globalAlpha = Math.round(alpha * (1 - life * 0.7) * 8) / 8;
          c.fillStyle = cols[2]; crescent(c, X, Y, r + 1, (r + 1) * 0.55, q.w + 1, q.ang - span / 2, q.ang + span / 2);
          c.fillStyle = cols[1]; crescent(c, X, Y, r, r * 0.55, Math.max(1, q.w - 1), q.ang - span / 2, q.ang + span / 2);
          if (q.w >= 3) { c.fillStyle = cols[0]; ringPx(c, X, Y, r - 1, (r - 1) * 0.55, 1, q.ang - span / 4, q.ang + span / 4); }
          break;
        }
        case 2: {                                                                    // electric: a jagged discharge, re-shaped every 40 ms
          const L = q.len * fk * (1 + sp), tick = (q.age * 25) | 0, N = 5;
          let px = bx * PPF, py = (by - bz * HZ) * PPF;
          c.globalAlpha = Math.round(alpha * 8) / 8;
          for (let pass = 0; pass < 2; pass++) {
            c.fillStyle = pass ? cols[0] : cols[1];
            px = bx * PPF; py = (by - bz * HZ) * PPF;
            for (let k = 1; k <= N; k++) {
              const s = k / N, j1 = (hash(q.seed + k * 13 + tick * 101) - 0.5) * 0.9, j2 = (hash(q.seed + k * 29 + tick * 57) - 0.5) * 0.6;
              const x = bx + (ox * 1.5 + vx) * L * s + j1, y = by + (oy * 1.5 + vy) * L * s, z = bz + (tg.rise ?? 0.4) * L * s + j2;
              const X = x * PPF, Y = (y - z * HZ) * PPF;
              line(c, px, py, X, Y, pass ? 1 : k < 3 ? 2 : 1);
              px = X; py = Y;
            }
          }
          break;
        }
        default: {                                                                   // geometric: a fine ray ending in a star node
          const L = q.len * at(FLAME, life) * (0.7 + 0.3 * K), rot = q.ang + (tg.spin ?? 0.3) * q.age;
          const ex = bx + Math.cos(rot) * spread * L + vx * L, ey = by + Math.sin(rot) * spread * L * 0.6 + vy * L, ez = bz + (tg.rise ?? 0.6) * L;
          const X0 = bx * PPF, Y0 = (by - bz * HZ) * PPF, X1 = ex * PPF, Y1 = (ey - ez * HZ) * PPF;
          c.globalAlpha = Math.round(alpha * (life > 0.8 ? (1 - life) * 5 : 1) * 8) / 8;
          c.fillStyle = cols[1]; line(c, X0, Y0, X1, Y1, 1);
          c.fillStyle = cols[0]; star4(c, X1, Y1, q.w >= 2.5 ? 2 : 1); c.fillRect(Math.round(X0), Math.round(Y0), 1, 1);
          break;
        }
      } } finally { unshift(c, null, sl); }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  return {
    attach, update, drawGround, drawTongues, react,
    list, of: (p) => list.find((a) => a.p === p && a.alive && !a.dying) || null,
    get count() { return list.length; }, get tongues() { return tongues.n; },
    clear() { for (const a of list) teardown(a); list.length = 0; },
  };
}
