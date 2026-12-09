// The dunk impact (A08, directive 09 §18-19.4, §23; docs/anime/MP-PLAN.md "Contracts fixed now: the dunk impact";
// docs/anime/play-dunk-impact.md). The authoritative, deterministic gameplay side of a destructive dunk: no drawing,
// no sound (A09 builds those from the event).
//
// When: the frame a dunk is judged made - shoot.js's SHOOT_EV.SCORED for a rec of kind 'dunk' (claimed once per rec
// by play.ball.claimScore, so the event goes out exactly once; a blocked or cancelled dunk never scores, so it never
// has an impact). Every dunk of the play layer goes through finish.js's ACT.DUNK - Space, and every Style's dunk
// (GIANT's Post Dunk / Contact Dunk / Nothing Against Me, Posterizer dunks, PHANTOM OOP's finish, EMPEROR's Ultimate
// Layup and FLASH's Eurostep when they finish as a dunk, COPYCAT's Copy Chain and borrowed moves) - so this one
// listener covers them all. The score itself is AnimeMatch's (the world's judged event): nothing here scores.
//
// What: classify() turns the dunk's source (finish.js stamps rec.play.dunk at the gather and the rim frame: the
// running abilities, a reservation, a Zone, the Awakening, the approach speed) into { kind, tier, intensity }
// (parity dunk.source / base / oop / speed / awaken / zone / styleBias). resolve() finds who it reaches (parity
// dunk.tier radius, dunk.falloff, dunk.knock*): athletes on the court within the radius, not the dunker, not down,
// not in a cinematic, not being slid by another system, not in someone else's reservation, not immune to knockback;
// opponents in full, teammates per dunk.knock.friendly. Each gets a tier, a distance and a duration from the falloff, and a destination clamped to the
// court (turned along a wall when a corner would eat the push) and kept clear of every other body and destination.
// Then play.ragdoll.hit() each (quiet), the event, and the ragdoll starts.
//
//   install(play) -> play.impacts
//     recent() -> [impact]           the impacts of the last parity dunk.crater.life seconds (late joiners)
//     classify(who, src) -> { kind, tier, intensity, style, originStyle, source }
//     resolve(who, at, cls, { dir, seed }) -> affected list (no side effects: tests and tools)
//     log (every impact this game), count
// Event IMPACT_EV.DUNK 'play:dunk.impact' - the contract's payload:
//   { id, t, tick, who, hoop, pos, dir, kind, tier, intensity, style, originStyle, radius, seed,
//     affected: [{ who, tier, dir, dist, to, dur, from, friendly, cosmetic }], speed, awakened, source }
import { P } from '../parity/index.js';
import { ACT, CAUSE, norm } from './contracts.js';
import { SHOOT_EV, rimOf } from './shoot.js';
import { movedBy } from './ragdoll.js';

export const IMPACT_EV = Object.freeze({ DUNK: 'play:dunk.impact' });
const EPS = 1e-9;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rot = (u, a) => ({ x: u.x * Math.cos(a) - u.y * Math.sin(a), y: u.x * Math.sin(a) + u.y * Math.cos(a) });
// a uint32 from a seed and a salt (the victims' own seeds: the same impact always gives the same ones)
export function mix32(seed, salt) {
  let h = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function install(play) {
  const world = play.world, layer = play.layer, E = play.engine;
  const now = () => play.now();
  const log = [];
  let seq = 0;
  const seen = new WeakSet();

  // ---------------------------------------------------------------- what kind of dunk
  function classify(who, src = null) {
    const S = src || {}, order = P('dunk.tierOrder');
    const abil = S.abilities || [];
    let pick = null, origin = null;
    for (const e of P('dunk.source')) {
      const a = abil.find((x) => x.id === e.id);
      if (a) { pick = e; origin = a.origin || null; break; }
      if (S.reservation?.kind === e.id) { pick = e; origin = S.reservation.style && S.reservation.style !== S.style ? S.reservation.style : null; break; }
      if (S.zone === e.id) { pick = e; break; }
    }
    const base = pick || (S.oop ? P('dunk.oop') : P('dunk.base'));
    let tier = base.tier, i = base.i;
    // the approach speed: a sprinting ordinary dunk is a power dunk; speed adds intensity
    const V = P('dunk.speed'), sp = S.speed || 0;
    if (tier === 'ordinary' && sp >= V.power - EPS) tier = 'power';
    i += V.k * clamp((sp - V.from) / Math.max(EPS, V.full - V.from), 0, 1);
    // the Awakening: one tier up (capped), more intensity
    if (S.awakened) {
      const A = P('dunk.awaken'), cap = order.indexOf(A.cap), cur = order.indexOf(tier);
      if (cur < cap) tier = order[Math.min(cap, cur + A.up)];
      i += A.i;
    }
    if (S.zone) i += P('dunk.zone');
    const style = S.style ?? layer.styleOf?.(who)?.id ?? null;
    i += P('dunk.styleBias')[origin || style] || 0;
    return { kind: base.kind, tier, intensity: +clamp(i, 0, 1).toFixed(4), style, originStyle: origin, source: pick ? pick.id : null };
  }

  // ---------------------------------------------------------------- who it reaches, and where they go
  function eligible(q, who) {
    if (q === who) return 'dunker';
    if (!E.inPlay(q)) return 'not in play';
    if (q.down || play.actions.is(q, ACT.ANKLE)) return 'down';
    if ((q.anime?.statuses || []).some((s) => s.cat === 'cine' && s.left > 0)) return 'cinematic';
    if (movedBy(q)) return 'displaced';
    const R = play.reserve?.of?.(q);
    if (R && R.by !== who) return 'reserved';
    if (play.protect.immune(q, CAUSE.KNOCKBACK)) return 'immune';
    return null;
  }
  // the destination: clamped inside the court; a push a wall or corner would eat turns along it; then the nearest
  // spot clear of every other body (their destinations if they move) - rings of 16 directions, 0.4 ft apart
  function destination(q, u, L, bodies) {
    const m = P('dunk.knock.margin'), sep = P('dunk.knock.minSep'), RD = P('dunk.knock.redirect');
    const go = (a) => { const v = rot(u, a); const T = E.clampToBounds(q.pos.x + v.x * L, q.pos.y + v.y * L, m); return { T, len: Math.hypot(T.x - q.pos.x, T.y - q.pos.y), a }; };
    let best = go(0);
    for (let k = 1; k <= RD.tries && best.len < L * RD.min; k++) {
      for (const s of [1, -1]) { const c = go(s * k * RD.step); if (c.len > best.len + 1e-6) best = c; }
    }
    const free = (c) => bodies.every((b) => Math.hypot(b.x - c.x, b.y - c.y) >= sep - 1e-6);
    if (free(best.T)) return best.T;
    for (let r = 0.4; r <= 8 + 1e-9; r += 0.4) {
      for (let k = 0; k < 16; k++) {
        const a = Math.atan2(u.y, u.x) + (k / 16) * Math.PI * 2;
        const c = E.clampToBounds(best.T.x + Math.cos(a) * r, best.T.y + Math.sin(a) * r, m);
        if (free(c)) return c;
      }
    }
    return best.T;
  }
  // (spec { radius, top } and friendly { mode, mul, maxTier } replace the dunk's tables: the made-shot wave, shotwave.js)
  function resolve(who, at, cls, { dir = null, seed = 0, spec = null, friendly: fr = null } = {}) {
    const T = spec || P('dunk.tier')[cls.tier], R = T.radius, Fo = P('dunk.falloff'), K = P('dunk.knock'), KK = P('dunk.knock.k');
    const vOrder = P('dunk.victimOrder'), top = Math.max(0, vOrder.indexOf(T.top)), FR = fr || P('dunk.knock.friendly');
    const cand = [];
    world.athletes.forEach((q, idx) => {
      if (eligible(q, who)) return;
      const d = Math.hypot(q.pos.x - at.x, q.pos.y - at.y);
      if (d > R + EPS) return;
      const friendly = E.sameTeam(who, q);
      if (friendly && FR.mode === 'none') return;
      cand.push({ q, d, idx, friendly });
    });
    cand.sort((a, b) => a.d - b.d || a.idx - b.idx);
    // the bodies a destination keeps clear of: everyone where they stand, a victim at its destination once placed
    const pos = new Map(world.athletes.map((q) => [q, { x: q.pos.x, y: q.pos.y }]));
    const out = [];
    cand.forEach((c, n) => {
      const q = c.q;
      let s = Math.pow(clamp(1 - c.d / Math.max(EPS, R), 0, 1), Fo.exp);
      const steps = s >= Fo.steps[0] - EPS ? 0 : s >= Fo.steps[1] - EPS ? 1 : 2;
      let ti = Math.max(0, top - steps);
      let cosmetic = false;
      if (c.friendly && FR.mode !== 'full') {
        if (FR.mode === 'cosmetic') { cosmetic = true; ti = 0; }
        else { s *= FR.mul; ti = Math.min(ti, Math.max(0, vOrder.indexOf(FR.maxTier))); }
      }
      const tier = vOrder[ti], k = clamp(KK.s * s + KK.i * cls.intensity, 0, 1), KT = K[tier];
      const L = cosmetic ? 0 : KT.dist[0] + (KT.dist[1] - KT.dist[0]) * k;
      const dur = KT.dur[0] + (KT.dur[1] - KT.dur[0]) * (cosmetic ? 0 : k);
      // away from the impact point; dead centre (on top of the rim spot): the dunk's own direction, else a seeded one
      let u = norm(q.pos.x - at.x, q.pos.y - at.y);
      if (!u.x && !u.y) u = dir && (dir.x || dir.y) ? norm(dir.x, dir.y) : rot({ x: 1, y: 0 }, (mix32(seed, 977 + n) / 4294967296) * Math.PI * 2);
      const bodies = [];
      for (const [b, p] of pos) if (b !== q) bodies.push(p);
      const to = L > 0 ? destination(q, u, L, bodies) : { x: q.pos.x, y: q.pos.y };
      pos.set(q, to);
      const dist = Math.hypot(to.x - q.pos.x, to.y - q.pos.y);
      out.push({ who: q, tier, dir: { x: +u.x.toFixed(5), y: +u.y.toFixed(5) }, dist: +dist.toFixed(4), to: { x: to.x, y: to.y }, dur: +dur.toFixed(4), from: { x: q.pos.x, y: q.pos.y }, friendly: c.friendly, cosmetic, s: +s.toFixed(4), seed: mix32(seed, n) });
    });
    return out;
  }

  // ---------------------------------------------------------------- the frame a dunk is judged made
  function onScored(e) {
    const rec = e?.rec;
    if (play.disposed || !rec || rec.anime !== 'dunk' || seen.has(rec)) return;
    seen.add(rec);
    const src = rec.play?.dunk || null, who = e.who || rec.by || src?.who || null;
    const hoop = rec.hoop || (who ? play.attackHoop(who) : null);
    if (!who || !hoop) return;
    const c = rimOf(hoop), pos = { x: c.x, y: c.y };
    const cls = classify(who, src);
    const from = src?.from || null;
    let dir = from ? norm(c.x - from.x, c.y - from.y) : { x: 0, y: 0 };
    if (!dir.x && !dir.y) dir = { x: -(hoop.dir || 1), y: 0 };
    const seed = Math.floor(play.rng(who, 'dunk.impact').next() * 4294967296) >>> 0;
    const radius = P('dunk.tier')[cls.tier].radius;
    const plan = resolve(who, pos, cls, { dir, seed });
    const id = ++seq;
    const affected = [];
    for (const a of plan) {
      const r = play.ragdoll.hit(a.who, { by: who, tier: a.tier, dir: a.dir, to: a.to, dur: a.dur, seed: a.seed, cosmetic: a.cosmetic, impact: id, quiet: true });
      if (r.ok) affected.push({ who: a.who, tier: a.tier, dir: a.dir, dist: a.dist, to: a.to, dur: a.dur, from: a.from, friendly: a.friendly, cosmetic: a.cosmetic });
    }
    const t = now();
    const ev = {
      id, t, tick: Math.floor(t * 60 + 1e-6), who, hoop, pos, dir: { x: +dir.x.toFixed(5), y: +dir.y.toFixed(5) },
      kind: cls.kind, tier: cls.tier, intensity: cls.intensity, style: cls.style, originStyle: cls.originStyle, radius, seed, affected,
      speed: src?.speed != null ? +src.speed.toFixed(3) : null, awakened: !!src?.awakened, source: cls.source,
      // (directive 10: the Phantom x Star reaction's dunk draws both colours - fx/dunk reads combo)
      combo: cls.source === 'star-phantom' ? 'phantom' : (src?.combo ?? null),
    };
    log.push(ev); if (log.length > 256) log.shift();
    play.emit(IMPACT_EV.DUNK, ev);
    for (const a of affected) play.ragdoll.announce(a.who);
  }
  const off = play.bus.on(SHOOT_EV.SCORED, onScored);

  return {
    recent() { const life = P('dunk.crater.life'), t = now(); return log.filter((e) => t - e.t <= life + EPS && t >= e.t - EPS); },
    classify, resolve, log,
    get count() { return seq; },
    reset() { log.length = 0; seq = 0; },
    dispose() { off(); },
  };
}
