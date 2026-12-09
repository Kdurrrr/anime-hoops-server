// The `view` a Style's AI hints read (STYLE-BRIEF s.5, extended; docs/anime/ai.md s.2). Built once per decision for
// one AI athlete. Everything in it is either the athlete's own state, the public game state (score, possession,
// positions), or what this athlete has PERCEIVED of the others (perceive.js: after its reaction delay; cooldowns of
// others estimated, never read). Hints must be pure: no randomness, no side effects - they read, they don't touch.
//
// The brief's fields (unchanged):  p, layer, engine, game, state (layer.state(p)), opps, mates (athletes), holder,
//                                  ball, hoop (the one p attacks), dist (p to it, ft), t (sim s)
// Added:
//   live, phase                    the ball is live (abilities' default requirement); the match phase
//   poss                           'me' | 'team' | 'opp' | 'loose' | 'flight' | 'none'; offense / defense booleans
//   defHoop                        the hoop p protects (1v1: the same hoop as `hoop`)
//   me                             { pos, vel, speed, facing, hasBall, dribbling, shooting, airborne, down, stamina 0..1,
//                                    half, hoopAng (rad off the facing), inPaint, beyondArc, edge (ft to the legal edge) }
//   defender                       the opponent nearest p { p, d, between (in the lane to the hoop), ang } | null
//   mark                           the opponent p guards (the carrier if p is the nearest to him, else the nearest)
//   them / us                      per opponent / teammate: { p, d, toHoop, hasBall, open, style, running (seen),
//                                  statuses (seen), zone, awaken, lagged (body as seen `react` s ago) }
//   seen(q)                        that descriptor for anyone;  cdGuess(q, abilityId) estimated cooldown left (s)
//   threats, fields                what the opponents visibly threaten (defend.js): [{ kind, who, x, y, r, ... }]
//   score                          { me, them, diff, to, behind, ahead, late 0..1 } | null
//   time                           { t, shotClock | null, awakenLeft, zoneLeft, readyFor: { slot: s since ready } }
//   mood                           -1..1: own visible buffs minus debuffs (a Zone outcome, a penalty)
//   personality, difficulty        (index.js / personality.js)
//   d(a, b), openness(q), laneOpen(from, dir, len, width), dashSafe(dir, dist), inField(x, y), recent(win, filter)
// Directive 08 (A10):
//   opps / them / defender / mark  only the opponents p's team can SEE (core/visibility.js); a hidden one is in
//   hidden                         [{ p, at, vel, age }]: his last known spot and velocity (perceive.js), age in s
//   canSee(q)                      visibility for p's team;  laneOpen also treats a fresh last-known spot as a body
//   sphere / me.sphere             a sphere debuff on me (EMPEROR's Defense) { x, y, r, z1, inside } | null; it is in
//                                  `fields` too (own: true), so lanes and shot lines avoid it
import { COURT } from '../../config.js';

const MID_X = COURT.x + COURT.w / 2;
export const ARC = 22.5;
export const GHOST_AGE = 2.5;                  // (s) a hidden opponent's last known spot is trusted this long (adaptation)                       // (ft) roughly the three-point line from the rim
const hyp = (x, y) => Math.hypot(x, y);
const D = (a, b) => hyp((a.pos || a).x - (b.pos || b).x, (a.pos || a).y - (b.pos || b).y);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function buildView(ctx, B) {
  const { layer, per } = ctx, E = layer.engine, p = B.p, t = layer.now();
  const game = ctx.getMatch ? ctx.getMatch() : E.match, state = layer.state(p);
  // (directive 08 §8.3) an opponent hidden from p's team is not in `opps` / `them`: the hints never read his body. What
  // p knows of him is `hidden`: where he was last seen, his velocity then, how long ago (perceive.js lastKnown)
  const canSee = (q) => !per?.canSee || per.canSee(B, q);
  const allOpps = E.opponentsOf(p).filter((q) => E.inPlay(q));
  const opps = allOpps.filter(canSee), mates = E.teammatesOf(p).filter((q) => E.inPlay(q));
  const hidden = [];
  for (const q of allOpps) {
    if (canSee(q)) continue;
    const k = per.lastKnown?.(q);
    if (k) hidden.push({ p: q, at: { x: k.x, y: k.y }, vel: { x: k.vx, y: k.vy }, age: t - k.t });
  }
  const holder = E.holderOf(p);
  const balls = E.gameBalls();
  const ball = holder?.ball || balls[0] || null;
  const hoop = E.attackHoop(p);
  const defHoop = (opps[0] && E.attackHoop(opps[0])) || E.defendHoop(p);
  const dist = hoop ? hyp(hoop.x - p.pos.x, hoop.y - p.pos.y) : Infinity;
  const live = E.isLive();
  const flight = balls.find((b) => !b.heldBy && b.shot && !b.shot.judged) || null;
  const poss = holder ? (holder === p ? 'me' : E.sameTeam(holder, p) ? 'team' : 'opp') : flight ? 'flight' : balls.length ? 'loose' : 'none';

  // ------------------------------------------------------------ me
  const B0 = E.bounds(), speed = hyp(p.vel.x, p.vel.y);
  const toHoop = hoop ? { x: (hoop.x - p.pos.x) / (dist || 1), y: (hoop.y - p.pos.y) / (dist || 1) } : { x: 0, y: 0 };
  const me = {
    pos: p.pos, vel: p.vel, speed, facing: p.facing, hasBall: !!p.ball, dribbling: !!p.move?.dribble, shooting: !!p.move?.shot,
    airborne: !p.grounded, down: !!p.down, stamina: p.fatigue?.energy ?? 1, half: E.half(p), toHoop,
    hoopAng: hoop ? Math.abs(wrap(Math.atan2(toHoop.y, toHoop.x) - p.facing)) : 0,
    inPaint: !!hoop && dist < 9 && Math.abs(p.pos.y - hoop.y) < 8, beyondArc: dist > ARC,
    edge: Math.min(p.pos.x - B0.x0, B0.x1 - p.pos.x, p.pos.y - B0.y0, B0.y1 - p.pos.y),
  };

  // ------------------------------------------------------------ the others, as perceived
  const react = B.react0 ?? 0.3;
  const seenCache = new Map();
  const seen = (q) => {
    let s = seenCache.get(q);
    if (!s) {
      s = per.seen(B, q);
      const st = layer.styleOf(q);
      s.style = st ? st.id : null;
      s.lagged = per.lagged(q, react, B);                   // (a hidden athlete: his last known sample)
      seenCache.set(q, s);
    }
    return s;
  };
  const openOf = (q, against) => { let od = 99; for (const o of against) od = Math.min(od, D(o, q)); return od; };
  const them = opps.map((q) => {
    const h = E.attackHoop(q);
    return { ...seen(q), d: D(p, q), toHoop: h ? hyp(h.x - q.pos.x, h.y - q.pos.y) : Infinity, hasBall: !!q.ball, open: openOf(q, [p, ...mates]) };
  });
  const us = mates.map((q) => ({ ...seen(q), d: D(p, q), toHoop: hoop ? hyp(hoop.x - q.pos.x, hoop.y - q.pos.y) : Infinity, hasBall: !!q.ball, open: openOf(q, opps) }));
  let defender = null;
  for (const o of them) if (!defender || o.d < defender.d) defender = o;
  if (defender) {
    const q = defender.p, along = hoop ? (q.pos.x - p.pos.x) * toHoop.x + (q.pos.y - p.pos.y) * toHoop.y : 0;
    const side = hoop ? Math.abs((q.pos.x - p.pos.x) * toHoop.y - (q.pos.y - p.pos.y) * toHoop.x) : 99;
    defender = { p: q, d: defender.d, between: along > 0 && along < dist && side < 3.5, ang: Math.abs(wrap(Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x) - p.facing)) };
  }
  let mark = null;
  if (holder && !E.sameTeam(holder, p)) {
    const mine = D(p, holder), closer = mates.some((m) => D(m, holder) < mine - 0.5);
    if (!closer) mark = { p: holder, d: mine };
  }
  if (!mark && them.length) { const o = them.reduce((a, b) => (b.d < a.d ? b : a)); mark = { p: o.p, d: o.d }; }

  // ------------------------------------------------------------ score, time, mood
  const score = scoreOf(E, p, game);
  const rec = p.anime;
  const shotClock = game?.tg?.shotClock ?? null;
  const time = { t, shotClock: Number.isFinite(shotClock) ? shotClock : null, awakenLeft: rec?.awaken?.active ? rec.awaken.left : 0, zoneLeft: rec?.zone?.active ? rec.zone.left : 0, readyFor: { ...B.readyFor } };
  let mood = 0;
  for (const s of rec?.statuses || []) { if (s.source === 'engine') continue; if (s.cat === 'buff' || s.cat === 'immune') mood += 1; else if (s.cat === 'debuff' || s.cat === 'slow') mood -= 1; }
  mood = Math.max(-1, Math.min(1, mood / 2));

  // ------------------------------------------------------------ threats (what the opponents visibly threaten)
  const threats = [];
  for (const o of them) for (const th of ctx.threatsOf(B, o, game)) threats.push(th);
  // a debuff field on ME (EMPEROR's Defense sphere: my shots and passes die inside it) counts as a field too, so the
  // lanes, the shot line and the dash checks keep the ball out of it
  const sphere = ownSphere(rec, p);
  me.sphere = sphere;
  if (sphere) threats.push({ kind: 'field', who: null, x: sphere.x, y: sphere.y, r: sphere.r, z1: sphere.z1, own: true, src: sphere.src });
  const fields = threats.filter((x) => x.kind === 'field');

  const view = {
    p, layer, engine: E, game, state, opps, mates, holder, ball, hoop, dist, t,
    live, phase: E.phase(), poss, offense: poss === 'me' || poss === 'team', defense: poss === 'opp', defHoop,
    me, defender, mark, them, us, seen, threats, fields, score, time, mood, hidden, sphere,
    canSee,
    personality: B.persona, difficulty: ctx.diffName, style: rec?.style?.id || null,
    // another Style's hint for an ability (COPYCAT judging a move it could borrow by its origin's own rule)
    hint: (styleId, key) => { const h = ctx.hintsFor?.(styleId)?.AI?.[key]; return h && typeof h.want === 'function' ? h : null; },
    cdGuess: (q, abId) => per.cdGuess(B, seen(q), abId),
    recent: (win, filter) => per.recent(B, win, filter),
    d: D,
    openness: (q) => openOf(q, E.sameTeam(q, p) ? opps : [p, ...mates]),
    // no opponent within `width` ft of the segment from -> from + dir * len
    laneOpen(from, dir, len = 10, width = 3) {
      const f = from.pos || from, l = hyp(dir.x, dir.y) || 1, ux = dir.x / l, uy = dir.y / l;
      for (const q of opps) {
        const rx = q.pos.x - f.x, ry = q.pos.y - f.y, a = rx * ux + ry * uy;
        if (a < -0.5 || a > len + 1) continue;
        if (Math.abs(rx * uy - ry * ux) < width) return false;
      }
      // a hidden opponent stands where he was last seen (a fresh sighting only: after GHOST_AGE s he could be anywhere)
      for (const g of hidden) {
        if (g.age > GHOST_AGE) continue;
        const rx = g.at.x - f.x, ry = g.at.y - f.y, a = rx * ux + ry * uy;
        if (a < -0.5 || a > len + 1) continue;
        if (Math.abs(rx * uy - ry * ux) < width + 1) return false;
      }
      for (const F of fields) {
        const rx = F.x - f.x, ry = F.y - f.y, a = Math.max(0, Math.min(len, rx * ux + ry * uy));
        if (hyp(f.x + ux * a - F.x, f.y + uy * a - F.y) < F.r) return false;
      }
      // (directive 10) a seen interceptor (an awakened GOLD, Golden Eye looking ready) reads a pass from further off -
      // only where it can: Golden Eye needs the play layer's pass flights (the Styles-only page refuses it)
      for (const X of (layer.play && !layer.play.disposed ? threats : [])) {
        if (X.kind !== 'intercept' || X.ready === false || !X.who) continue;
        const rx = X.who.pos.x - f.x, ry = X.who.pos.y - f.y, a = rx * ux + ry * uy;
        if (a < -0.5 || a > len + 1) continue;
        if (Math.abs(rx * uy - ry * ux) < Math.max(width, X.lane ?? width)) return false;
      }
      return true;
    },
    // a dash this way, this far, stays inside the legal area (and out of a seen field)
    dashSafe(dir, distFt = 10, margin = 2) {
      const l = hyp(dir.x, dir.y) || 1, x = p.pos.x + (dir.x / l) * distFt, y = p.pos.y + (dir.y / l) * distFt, Bd = E.bounds();
      if (x < Bd.x0 + margin || x > Bd.x1 - margin || y < Bd.y0 + margin || y > Bd.y1 - margin) return false;
      for (const F of fields) if (hyp(x - F.x, y - F.y) < F.r) return false;
      return true;
    },
    inField: (x, y) => fields.some((F) => hyp(x - F.x, y - F.y) < F.r),
  };
  return view;
}

// EMPEROR's Defense sphere (or any status that carries data.sphere { x, y, r, z1 }) on p: my own status, so I know it
// (the sphere is drawn for its target). -> { x, y, r, z1, inside, src } | null
export function ownSphere(rec, p) {
  for (const s of rec?.statuses || []) {
    const S = s?.data?.sphere;
    if (!S || !Number.isFinite(S.x)) continue;
    return { x: S.x, y: S.y, r: S.r ?? 9, z1: S.z1 ?? 12, inside: hyp(p.pos.x - S.x, p.pos.y - S.y) <= (S.r ?? 9), src: s.id };
  }
  return null;
}
// a segment a -> b crosses the circle (x, y, r)
export function segHitsCircle(a, b, c, r) {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
  const u = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / L2));
  return hyp(a.x + dx * u - c.x, a.y + dy * u - c.y) < r;
}

// my side's and their side's points, the target, how late it is (0 = start, 1 = someone needs one basket)
export function scoreOf(E, p, game = E.match) {
  if (!game?.score) return null;
  let me, them, to;
  if ('opponent' in game && 'human' in game) {
    const home = p === game.human;
    me = home ? game.score.human : game.score.ai; them = home ? game.score.ai : game.score.human; to = game.rules?.to ?? 11;
  } else if (game.teamOf) {
    const k = game.teamOf(p); if (k < 0) return null;
    me = game.score[k]; them = game.score[1 - k]; to = game.rules?.to ?? 21;
  } else return null;
  const left = Math.min(to - me, to - them);
  return { me, them, diff: me - them, to, behind: me < them, ahead: me > them, late: Math.max(0, Math.min(1, 1 - (left - 2) / Math.max(1, to - 2))) };
}

export { D as dist2d, wrap as wrapAngle, MID_X };
