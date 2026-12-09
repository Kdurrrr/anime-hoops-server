// fx/aura3.js - fx2 auras: three simultaneous timescales (directive 08 s.4.4), D-relative geometry, path trails and
// observer-honest visibility. An fx2 aura COMPOSES the classic aura (aura.js) for what it already does well - the
// silhouette outline (Layer B), flame tongues (Layer C) and floor light - and adds its own layers on top, all driven by
// one deterministic prng stream per aura.
//
//   const au = v2.aura(p, 'emperor' | profile, 'active', { threats: () => [opp], observerVisible: (q) => canSee(me, q) })
//   au.setLevel('awakened'); au.react('steal', { x, y, z, dir }); au.pulse(0.5); au.setAccents(['#22e978'])
//   au.detach(); au.K (live intensity 0..1); au.visible; au.clocks { fast, med, slow, hue }; au.trail; au.base
//
// Clocks (every one from value noise on the aura's own seed, so no two auras pulse together):
//   fast  ~8-16 Hz: spark emission jitter, outline flicker (the classic outline's k), rapid energy fluctuation
//   med   ~0.7-2 Hz: flame/ribbon curvature, mist turbulence, local pulses (comp.clock 'med')
//   slow  ~0.07-0.2 Hz: overall intensity breathing (slowDepth), ground pattern rotation, broad expansion, colour drift
//         (hue: 0..1 over clocks.hue.period seconds, fed to the trail tint and comp colour ramps)
//
// Profile (fx2): {
//   id, blend (1/s level blending), restrain (rate ~ K^restrain: >1 keeps idle auras quiet), clock 'sim'|'real',
//   clocks { fast, med, slow (Hz), slowDepth, expand, hue { period, amount } },
//   base   a classic aura profile (outline, tongues, light, ...) or null; lengths scale with D,
//   comps  [{ type, layer, detail, minK, clock, ... }]   (types below),
//   trail  pathtrail.js opts + k [lo, hi] (width by intensity),
//   react  { name: [action...] }   footPlant / hardStop / takeoff / land fire automatically (visible, K >= 0.05)
//   impacts { name: [action...] }  v2.impact(profile, name, at, who)
//   family  aurafam.js families (flame / electric / organic / spatial / geometric / atmospheric), drawn by the base
//   states  the state machine's shares (aurastate.js) or false; role 'primary' | 'zone' (a profile with zone: true is
//           a Zone accent: compose.js gives it a share of the budget, at most ZONE_CAP)
// }
// Request 14 s.13: the intensity follows the athlete (aurastate.js) under the Style's level; the classic base is
// driven straight from it (its own state machine is off and it shares this aura's state, so its families see the same
// activation / ability / expire).
// Components (r and every length in D; [lo, hi] = lerped by intensity K):
//   emit         { def, rate, at: feet|body|chest|head|shoulders|arms|hands|ball|ring, r, z, clock, speedRate, accent }
//   pressureDisc { r, col, density }                        a dithered pressure region under the feet (layer shadow)
//   arcs         { n, r, span, spin, w, cols, alpha }       incomplete arcs, each on its own radius and spin
//   marks        { n, r, len, spin, col, shape: tick|tri|diamond }   thin rotating geometric markings
//   frame        { sides, r, spin, col, alpha, phase }      a rotating polygon frame
//   ring         { period, r0, r1, w, col, n }              slowly expanding rings
//   bands        { n, r, w, span, spin, col, z }            heavy curved energy bands that wrap the body (behind/front)
//   threads      { rate, max, reach, life, col, core, range }   thin lines that dart toward nearby threats
//   reflect      { def, every: [lo, hi] s, accent }        an occasional reflection silhouette (a distort prim)
import { dOf, D0 } from './dscale.js';
import { prng, seedOf, noise1 } from './prng.js';
import { LAYER, layerIndex } from './layers.js';
import { DEFS, jointAt, dith } from './prims.js';
import { motionScale } from './quality.js';
import { line, ring as ringPx, crescent, disc, poly, tri, diamond, mix } from './raster.js';
import { LEVELS } from './aura.js';
import { createAuraState, readAthlete, stepAuraState, stateCfg } from './aurastate.js';
import { isZoneRole, ZONE_CAP } from './compose.js';
import { V, TAU, clamp, approach, pt } from './util.js';

const LV = (l) => (typeof l === 'number' ? l : LEVELS[l] ?? 0);
const TYPES = { emit: 0, pressureDisc: 1, arcs: 2, marks: 3, frame: 4, ring: 5, bands: 6, threads: 7, reflect: 8 };

// a classic aura profile with its lengths (feet) scaled by s (= D / D0): tongues, light radius
function scaleBase(b, s) {
  if (!b || Math.abs(s - 1) < 0.02) return b;
  const sc = (v) => (typeof v === 'number' ? v * s : Array.isArray(v) ? v.map((x) => x * s) : v);
  const out = { ...b };
  if (b.tongues) out.tongues = (Array.isArray(b.tongues) ? b.tongues : [b.tongues]).map((t) => ({ ...t, len: sc(t.len ?? [1, 2]) }));
  if (b.light) out.light = { ...b.light, r: sc(b.light.r ?? 2.5) };
  return out;
}

export function createAuras3(core, m) {
  const list = [];
  const Q = pt();
  let made = 0;

  function attach(p, prof, level = 'active', opts = {}) {
    const d = opts.d || dOf(p);
    const seed = seedOf(m.seed(), p && p.name, prof.id, made++);
    const a = {
      p, prof, opts, d, target: LV(level), k: 0, K: 0, boost: 0, t: 0, seed, rng: prng(seed), alive: true, dying: false, visible: true,
      clocks: { fast: 0, med: 0, slow: 0, hue: 0 }, accents: opts.accents || null, threats: opts.threats || null,
      acc: new Float32Array((prof.comps || []).length), nextReflect: 0,
      th: [], sp: 0, sMax: 0, dir: 0, planted: [true, true], air: false, cd: 0,
      S: createAuraState(), role: isZoneRole(prof) ? 'zone' : prof.role || 'primary', grants: { ability: 1, ultimate: 1, awakening: 1 },
      get state() { return this.S.state; },
      base: null, trail: null, ev: { x: 0, y: 0, z: 0, dir: 0, speed: 0 },
      get level() { return this.target; },
      setLevel(l) { this.target = LV(l); return this; },
      react(name, at) { react(this, name, at, false); return this; },
      pulse(n = 0.4) { this.boost = Math.min(1, this.boost + n); if (this.base) this.base.pulse(n); return this; },
      flash(col = '#ffffff', dur = 0.15) { if (this.base) this.base.flash(col, dur); return this; },
      setAccents(cols) { this.accents = cols && cols.length ? cols : null; return this; },
      setThreats(fn) { this.threats = fn; return this; },
      detach(now = false) { if (now) this.alive = false; else { this.target = 0; this.dying = true; } return this; },
    };
    a.nextReflect = a.rng.range(1, 3);
    const fam = prof.family || (prof.base && prof.base.family) || null;
    if ((prof.base || fam) && opts.base !== false && m.classic) {
      a.base = m.classic(p, { ...scaleBase(prof.base || {}, d / D0), family: fam, id: `${prof.id}.base`, clock: prof.clock, blend: prof.blend ?? 3, states: false, role: 'base' }, 0);
      if (a.base) a.base.S = a.S;
    }
    if (prof.trail && opts.trail !== false) a.trail = m.trails.trail(p, { ...prof.trail, owner: a, d, rt: prof.clock === 'real', observerVisible: opts.observerVisible });
    list.push(a);
    return a;
  }
  const of = (p) => { for (let i = list.length - 1; i >= 0; i--) if (list[i].p === p && list[i].alive && !list[i].dying) return list[i]; return null; };

  // explicit reactions always play (a Style calls them from bus events); automatic ones need a visible, lit aura
  function react(a, name, at, auto = true) {
    const acts = a.prof.react && a.prof.react[name];
    if (!acts) return;
    if (!a.visible || (auto && a.K < 0.05)) return;
    let ev = at;
    if (!ev) { ev = a.ev; ev.x = a.p.pos ? a.p.pos.x : 0; ev.y = a.p.pos ? a.p.pos.y : 0; ev.z = 0; ev.dir = a.dir; ev.speed = a.sp; }
    m.play(acts, ev, a.p, a);
  }

  function visibleOf(a) {
    const f = a.opts.observerVisible || m.observerVisible;
    return !f || !a.p || !a.p.J ? true : f(a.p) !== false;
  }

  function update(dtR, dtS) {
    const B = core.Q.budget;
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i], pr = a.prof, p = a.p, dt = pr.clock === 'real' ? dtR : dtS;
      if (!a.alive || (a.dying && a.k < 0.01)) { teardown(a); list.splice(i, 1); continue; }
      if (dt === 0) continue;
      a.t += dt;
      const C = pr.clocks || {};
      // ---- the three timescales
      const ck = a.clocks, ms = motionScale();
      ck.fast = noise1(a.seed, a.t * (C.fast ?? 12) * ms);
      ck.med = noise1(a.seed + 1, a.t * (C.med ?? 1.5));
      ck.slow = 0.6 * Math.sin(a.t * TAU * (C.slow ?? 0.12) + (a.seed & 63)) + 0.4 * noise1(a.seed + 2, a.t * (C.slow ?? 0.12) * 0.7);
      ck.hue = C.hue ? ((a.t / (C.hue.period || 8)) % 1) : 0;
      a.k = approach(a.k, a.target, pr.blend ?? 3, dt);
      a.boost *= Math.exp(-5 * dt);
      const kl = a.k * (1 - (C.slowDepth ?? 0.2) * (0.5 - 0.5 * ck.slow));
      const Ks = stateK(a, kl, dt);
      a.K = clamp(Ks + a.boost, 0, 1);
      a.visible = visibleOf(a);
      // ---- the classic base follows (and hides with the athlete: nothing of it may reveal a hidden player)
      if (a.base) {
        if (!a.visible) { a.base.k = 0; a.base.target = 0; if (a.base.ol) a.base.ol.k = 0; }
        else {
          a.base.target = a.base.k = a.dying && pr.states === false ? 0 : Ks;
          if (a.base.ol) a.base.ol.k = clamp(a.base.K * (1 + 0.18 * ck.fast), 0, 1);
        }
      }
      if (a.trail) {
        a.trail.on = a.visible;
        a.trail.widthMul = a.K < 0.05 ? 0 : V(pr.trail.k ?? [0.3, 1], a.K);
        a.trail.tint = C.hue ? (0.5 + 0.5 * Math.sin(ck.hue * TAU)) * (C.hue.amount ?? 0.3) / 0.3 : 0;
      }
      if (!p || !p.pos) continue;
      motion(a, dt);
      if (!a.visible || a.K < 0.02) { a.th.length = 0; continue; }
      const rk = Math.pow(a.K, pr.restrain ?? 1);
      const comps = pr.comps || [];
      for (let j = 0; j < comps.length; j++) {
        const c = comps[j];
        if ((c.detail ?? 0) > B.v2Detail || a.K < (c.minK ?? 0)) continue;
        const ty = TYPES[c.type];
        if (ty === 0) {                                               // emit
          const D = typeof c.def === 'string' ? DEFS.get(c.def) : c.def;
          if (!D) continue;
          const mod = c.clock === 'fast' ? 1 + 0.6 * ck.fast : c.clock === 'med' ? 1 + 0.45 * ck.med : 1 + 0.2 * ck.slow;
          a.acc[j] += V(c.rate, rk) * Math.max(0, mod) * (1 + Math.min(1, a.sp / 18) * (c.speedRate ?? 0.5)) * B.v2Rate * dt;
          while (a.acc[j] >= 1) { a.acc[j] -= 1; emit(a, c, D); }
        } else if (ty === 7) {                                        // threads toward threats
          a.acc[j] += V(c.rate, rk) * dt;
          while (a.acc[j] >= 1) { a.acc[j] -= 1; spawnThread(a, c); }
        } else if (ty === 8) {                                        // reflection silhouette now and then
          a.nextReflect -= dt * (0.5 + a.K);
          if (a.nextReflect <= 0) {
            a.nextReflect = a.rng.pick(c.every || [2.5, 4]);
            const cols = c.accent && a.accents ? [mix(a.accents[a.rng.int(a.accents.length)], c.col || '#FFD34E', 0.3)] : undefined;
            m.prims.burst(c.def, p.pos.x, p.pos.y, 0, { n: 1, anchor: p, owner: a, rng: a.rng, d: a.d, cols });
          }
        }
      }
      // threads age out
      for (let k = a.th.length - 1; k >= 0; k--) { const t = a.th[k]; t.age += dt; if (t.age >= t.life || !t.q || !t.q.pos) a.th.splice(k, 1); }
    }
  }
  // the state machine (aurastate.js) and the composition (compose.js); kl = the eased level with the slow breathing
  function stateK(a, kl, dt) {
    const pr = a.prof, p = a.p, cm = m.compose || null;
    if (p) readAthlete(a.S, p);
    if (pr.states === false) return kl;
    const g = a.grants;
    if (cm && p && a.role === 'primary') { g.ability = cm.grant(p, 'ability'); g.ultimate = cm.grant(p, 'ultimate'); g.awakening = cm.grant(p, 'awakening'); }
    let K = stepAuraState(a.S, stateCfg(pr, a.role), dt, a.target, kl, a.dying, g);
    if (a.role === 'zone') {
      K = Math.min(ZONE_CAP, K * (cm && p ? cm.grant(p, 'zone') : 1));
      if (cm && p && !a.dying) cm.request(p, 'zone', K);
    } else if (cm && p && !a.dying && a.role === 'primary') {
      cm.request(p, 'primary', kl * a.S.mul + a.S.lift); cm.request(p, 'ability', a.S.reqAbility); cm.request(p, 'ultimate', a.S.reqUltimate); cm.request(p, 'awakening', a.S.reqAwakened);
    }
    return K;
  }
  const EO = { n: 1, anchor: null, owner: null, rng: null, d: 1, dir: 0, cols: undefined, r: undefined, z: 0, layer: undefined };
  function emit(a, c, D) {
    const p = a.p;
    EO.anchor = p; EO.owner = a; EO.rng = a.rng; EO.d = a.d; EO.dir = a.sp > 1 ? a.dir : (p.facing || 0); EO.layer = c.layer;
    EO.cols = c.accent && a.accents ? [a.accents[a.rng.int(a.accents.length)], c.col || '#ffffff'] : c.cols;
    EO.r = undefined; EO.z = 0;
    if (c.at === 'ring') {
      const ang = a.rng() * TAU, R = V(c.r ?? 1, a.K) * a.d * (1 + (a.prof.clocks?.expand ?? 0.1) * a.clocks.slow);
      if (D.attract) EO.r = 0;                  // fx3 inward defs carry their own spawn ring: the comp's ring replaces it
      m.prims.spawnOne(D, p.pos.x + Math.cos(ang) * R, p.pos.y + Math.sin(ang) * R * 0.85, a.rng.pick(c.z || [0.3, 2]) * a.d, EO, a.rng);
      return;
    }
    m.prims.emitAt(D, p, c.at || 'body', EO, a.rng, 1);
  }
  function spawnThread(a, c) {
    if (a.th.length >= (c.max ?? 3)) return;
    const list2 = a.threats ? a.threats(a.p) : m.athletes ? m.athletes() : null;
    if (!list2 || !list2.length) return;
    const range = (c.range ?? 18), p = a.p;
    let best = null, bd = 1e9;
    for (const q of list2) {
      if (!q || q === p || !q.pos) continue;
      if (m.observerVisible && q.J && m.observerVisible(q) === false) continue;    // never point at someone hidden
      const dd = Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      if (dd < range && dd < bd + a.rng() * 4) { best = q; bd = dd; }
    }
    if (!best) return;
    a.th.push({ q: best, age: 0, life: a.rng.pick(c.life || [0.15, 0.3]), reach: a.rng.pick(c.reach || [0.5, 0.85]), seed: (a.rng() * 1e6) | 0, c });
  }
  // automatic motion reactions (footPlant, hardStop, takeoff, land), from the athlete's real motion
  function motion(a, dt) {
    const p = a.p, vx = p.vel ? p.vel.x : 0, vy = p.vel ? p.vel.y : 0, sp = Math.hypot(vx, vy);
    if (sp > 0.5) a.dir = Math.atan2(vy, vx);
    a.cd = Math.max(0, a.cd - dt);
    if (p.feet) for (let i = 0; i < p.feet.length && i < 2; i++) { const pl = !!p.feet[i].planted; if (pl && !a.planted[i] && a.sp > 3) react(a, 'footPlant', footAt(a, p.feet[i])); a.planted[i] = pl; }
    a.sMax = Math.max(sp, a.sMax - 20 * dt);                     // a recent top speed, decaying 20 ft/s per second
    if (a.sMax > 10 && sp < 3.5 && a.cd <= 0) { a.cd = 0.4; a.sMax = 0; react(a, 'hardStop'); }
    const air = (p.z || 0) > 0.4;
    if (air !== a.air) { react(a, air ? 'takeoff' : 'land'); a.air = air; }
    a.sp = sp;
  }
  function footAt(a, f) { const ev = a.ev; ev.x = f.x ?? a.p.pos.x; ev.y = f.y ?? a.p.pos.y; ev.z = 0; ev.dir = a.dir; ev.speed = a.sp; return ev; }

  function teardown(a) {
    if (a.base) a.base.detach(true);
    if (a.trail) a.trail.stop();
    m.prims.clear(a);
    a.base = a.trail = null; a.th.length = 0;
  }

  // ---------------------------------------------------------------- drawing: the geometric components
  function draw(c, L, rigs = null, front = false) {
    if (!list.length) return;
    const B = core.Q.budget, P2 = m.prims;
    let set = false;
    for (let i = 0; i < list.length; i++) {
      const a = list[i], pr = a.prof, p = a.p;
      if (!a.visible || a.K < 0.02 || !p || !p.pos) continue;
      if ((L === LAYER.lower || L === LAYER.bodyAura) && (!rigs || rigs.indexOf(p) < 0)) continue;
      const comps = pr.comps || [];
      for (let j = 0; j < comps.length; j++) {
        const cp = comps[j], ty = TYPES[cp.type];
        if (ty === 0 || ty === 8 || (cp.detail ?? 0) > B.v2Detail || a.K < (cp.minK ?? 0)) continue;
        const CL = layerIndex(cp.layer || (ty === 1 ? 'shadow' : ty === 6 ? 'bodyAura' : ty === 7 ? 'air' : 'groundAura'));
        if (ty === 6 ? !(L === LAYER.bodyAura) : CL !== L) continue;
        if (!set) { set = true; P2.setupProj(); c.setTransform(1, 0, 0, 1, 0, 0); }
        drawComp(c, a, cp, ty, front);
      }
    }
    if (set) { c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  }
  function drawComp(c, a, cp, ty, front) {
    const P2 = m.prims, S = P2.S(), p = a.p, K = a.K, ck = a.clocks, ms = motionScale(), d = a.d;
    const X = P2.PX(p.pos.x), Y = P2.PY(p.pos.y, 0), ex = 1 + (a.prof.clocks?.expand ?? 0.08) * ck.slow;
    const rot = (spin) => a.t * (spin ?? 0) * TAU * ms + ck.slow * 0.3;
    const al = (v) => Math.round(clamp(V(v ?? 1, K), 0, 1) * 8) / 8;
    c.globalCompositeOperation = cp.add ? 'lighter' : 'source-over';
    switch (ty) {
      case 1: {                                                         // pressureDisc
        const r = V(cp.r, K) * d * S * ex * (1 + 0.06 * ck.med);
        if (dith(c, cp.col, V(cp.density ?? [0.3, 0.6], K))) disc(c, X, Y, r, r * 0.6);
        if (cp.col2 && dith(c, cp.col2, V(cp.density ?? [0.3, 0.6], K) * 0.5)) disc(c, X, Y, r * 0.6, r * 0.36);
        break;
      }
      case 2: {                                                         // arcs: incomplete, each its own radius + spin
        const n = cp.n || 3, w = Math.max(1, Math.round((cp.w ?? 0.05) * d * S)), cols = cp.cols || ['#ffffff'];
        c.globalAlpha = al(cp.alpha);
        for (let k = 0; k < n; k++) {
          const r = V(cp.r, K) * d * S * ex * (1 + 0.13 * k), dirn = k % 2 ? -1 : 1;
          const a0 = rot(cp.spin) * dirn * (1 + 0.35 * k) + (k / n) * TAU, span = V(cp.span ?? 1.4, K) * (0.7 + 0.3 * Math.sin(a.seed + k * 1.7));
          c.fillStyle = mix(cols[k % cols.length], cols[(k + 1) % cols.length], ck.hue * 0.5);
          crescent(c, X, Y, r, r * 0.6, w, a0, a0 + span);
        }
        break;
      }
      case 3: {                                                         // marks: rotating ticks / triangles
        const n = cp.n || 12, r = V(cp.r, K) * d * S * ex, len = Math.max(1, (cp.len ?? 0.08) * d * S), r0 = rot(cp.spin);
        c.globalAlpha = al(cp.alpha ?? [0.4, 0.9]); c.fillStyle = cp.col;
        for (let k = 0; k < n; k++) {
          const an = r0 + (k / n) * TAU, ca = Math.cos(an), sa = Math.sin(an);
          if (cp.shape === 'tri') tri(c, X + ca * (r + len), Y + sa * (r + len) * 0.6, X + Math.cos(an - 0.06) * r, Y + Math.sin(an - 0.06) * r * 0.6, X + Math.cos(an + 0.06) * r, Y + Math.sin(an + 0.06) * r * 0.6);
          else if (cp.shape === 'diamond') diamond(c, X + ca * r, Y + sa * r * 0.6, 1, 1);
          else line(c, X + ca * r, Y + sa * r * 0.6, X + ca * (r + len), Y + sa * (r + len) * 0.6, 1);
        }
        break;
      }
      case 4: {                                                         // frame: a rotating polygon
        const r = V(cp.r, K) * d * S * ex;
        c.globalAlpha = al(cp.alpha ?? [0.3, 0.7]); c.fillStyle = cp.col;
        poly(c, X, Y, r, r * 0.6, cp.sides || 4, rot(cp.spin) + (cp.phase || 0), Math.max(1, Math.round((cp.w ?? 0.02) * d * S)));
        break;
      }
      case 5: {                                                         // ring: slow expanding rings
        const n = cp.n || 1, per = cp.period || 1.6;
        for (let k = 0; k < n; k++) {
          const ph = ((a.t / per) + k / n) % 1, e = 1 - (1 - ph) * (1 - ph), r = (cp.r0 ?? 0.4) * d * S + (V(cp.r1 ?? 1.4, K) - (cp.r0 ?? 0.4)) * d * S * e;
          c.globalAlpha = Math.round((1 - ph) * al(cp.alpha) * 8) / 8; c.fillStyle = cp.col;
          if (c.globalAlpha > 0) ringPx(c, X, Y, r, r * 0.6, Math.max(1, Math.round((cp.w ?? 0.05) * d * S * (1 - ph * 0.6))));
        }
        break;
      }
      case 6: {                                                         // bands around the body: back half / front half
        const n = cp.n || 2, w = Math.max(1, Math.round((cp.w ?? 0.08) * d * S)), Yb = P2.PY(p.pos.y, (cp.z ?? 0.5) * d);
        c.globalAlpha = al(cp.alpha ?? [0.5, 1]);
        for (let k = 0; k < n; k++) {
          const r = V(cp.r, K) * d * S * ex * (1 + 0.18 * k), a0 = rot(cp.spin) * (k % 2 ? -1 : 1) + k * 2.1, span = cp.span ?? 2.2;
          // screen angles in (0, PI) are below the centre: in front of the body
          for (let s = 0; s < 2; s++) {
            const lo = a0 + s * Math.PI, aa = ((lo % TAU) + TAU) % TAU, isFront = aa < Math.PI;
            if (isFront !== front) continue;
            c.fillStyle = s ? cp.col : (cp.col2 || cp.col);
            crescent(c, X, Yb - k * 2, r, r * 0.45, w, lo, lo + span / 2);
          }
        }
        break;
      }
      case 7: {                                                         // threads toward threats
        const ch = jointAt(p, 'chest', a.rng, Q) ? Q : null;
        if (!ch) break;
        const sx = P2.PX(ch.x), sy = P2.PY(ch.y, ch.z);
        for (const t of a.th) {
          if (t.c !== cp) continue;
          const q = t.q, f = t.age / t.life, grow = Math.min(1, f * 4) * t.reach;
          const tx = P2.PX(q.pos.x), ty2 = P2.PY(q.pos.y, (q.d && q.d.chestZ) || 4.2);
          const ex2 = sx + (tx - sx) * grow, ey2 = sy + (ty2 - sy) * grow;
          const kx = sx + (ex2 - sx) * 0.55 + ((t.seed % 7) - 3), ky = sy + (ey2 - sy) * 0.55 - ((t.seed >> 3) % 5 - 2);
          c.globalAlpha = Math.round((1 - f) * 8) / 8; c.fillStyle = cp.col;
          line(c, sx, sy, kx, ky, 1); line(c, kx, ky, ex2, ey2, 1);
          c.fillStyle = cp.core || '#ffffff'; diamond(c, ex2, ey2, 1, 1);
        }
        break;
      }
      default: break;
    }
    c.globalAlpha = 1;
  }

  return {
    attach, of, update, draw, list,
    get count() { return list.length; },
    clear() { for (const a of list) teardown(a); list.length = 0; },
  };
}
