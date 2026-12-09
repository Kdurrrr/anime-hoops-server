// Reading the opponents' Styles and playing against them (docs/anime/ai.md s.6).
//
// threatsOf(B, seenOpp)    what an opponent VISIBLY threatens, as this AI athlete perceives it:
//     field    { x, y, r, z1 }      a defensive volume (Hands Up): keep the ball and the drive out of it
//     steal    { r, ready, live }   a reach for the ball around him (a ballCarrier ability that looks ready, or one
//                                   he has just started)
//     drive    { ready }            a dash with the ball he can still use
//     dash     { dir }              a dash he is doing now
//     shooter  { range }            extended range (a Zone or status that lifts shotRange / shotSkill, or a ready
//                                   sure-shot ability): pick him up further out
//   From the Style's ai.js COUNTER.threats(q, seen, view) when it has one, else read from the Style's public kit
//   (ability metadata), his seen statuses and his seen running abilities. Cooldowns are estimates (perceive.js).
//
// adjust(B, input)          the AI athlete's frame input, nudged - INPUTS ONLY (never a position, a velocity, the
//                           ball): `protect` near a steal threat, `dir` steered around a seen field, an early closeout
//                           on an extended-range shooter, the drive lane cut off on a seen dash (and a cushion vs a
//                           ready one). Never while the gate controls the body (stun, dash, scripted shot or pass).
//                           Directive 08 (A10): with the ball in my own sphere (EMPEROR's Defense) I steer out of it.
//                           (A cushion off EMPEROR's 'ankle' threat was tried and dropped: backing off a handler let
//                           him hold the ball 13 s in play-qa.pageAI1v1.) Shots and passes are never taken out of the
//                           engine brains' input (a one-shot 'shot' move removed stalls AIBrain: qa.pairings1v1); the
//                           shot-catcher read (Snatch, Reach) lives in the B:Z brain (ai/play/brain.js catcher()).
import { getStyle } from '../core/style.js';
import { getAbility, entryIds } from '../core/ability.js';
import { ARC } from './view.js';

const hyp = Math.hypot;
const unit = (x, y) => { const l = hyp(x, y) || 1; return { x: x / l, y: y / l }; };
const SHOT_KEYS = ['shotRange', 'shotVmax'];

// the abilities q's Style publicly has right now (its base kit, plus the awakened kit once the Awakening is seen)
function kitOf(q, seenQ) {
  const S = getStyle(seenQ.style);
  if (!S) return [];
  // (directive 08: a slot may be a context table { onBall, offBall }: both of its moves are public)
  const ids = Object.values(S.slots || {}).flatMap(entryIds);
  if (seenQ.awaken && S.awakening?.slots) ids.push(...Object.values(S.awakening.slots).flatMap(entryIds));
  return [...new Set(ids.filter(Boolean))];
}

export function createDefense(ctx) {
  const { layer } = ctx, E = layer.engine;

  function genericThreats(B, o) {
    const q = o.p, out = [];
    if (!o.style) return out;
    for (const s of o.statuses) {
      if (s.cat === 'field') {
        const d = s.data || {};
        out.push({ kind: 'field', who: q, x: d.x ?? q.pos.x, y: d.y ?? q.pos.y, r: d.r ?? d.radius ?? 7, z1: d.z1 ?? 12, src: s.id });
      }
      for (const k of Object.keys(s.caps || {})) {
        const e = s.caps[k];
        if ((SHOT_KEYS.includes(k) || k.startsWith('shotSkill')) && ((e.mul ?? 1) > 1.01 || (e.add ?? 0) > 0)) { out.push({ kind: 'shooter', who: q, range: ARC + 6 + 8 * Math.max(0, (e.mul ?? 1) - 1) * 4, src: s.id }); break; }
      }
    }
    for (const r of o.running) {
      const f = r.ab.field || r.ab.ai?.field;
      if (f) out.push({ kind: 'field', who: q, x: q.pos.x, y: q.pos.y, r: f.r ?? 7, z1: f.z1 ?? 12, src: r.id });
      const k = r.ab.target?.kind;
      if (k === 'direction' && q.ball) { const L = o.lagged; out.push({ kind: 'dash', who: q, dir: r.dir || (L ? unit(L.vx, L.vy) : unit(q.vel.x, q.vel.y)), src: r.id }); }
      if (k === 'ballCarrier') out.push({ kind: 'steal', who: q, r: (r.ab.target.range ?? 6) + 1, live: true, ready: true, src: r.id });
    }
    for (const id of kitOf(q, o)) {
      const ab = getAbility(id); if (!ab) continue;
      const k = ab.target?.kind, cd = ctx.per.cdGuess(B, o, id);
      if (k === 'ballCarrier') out.push({ kind: 'steal', who: q, r: Number.isFinite(ab.target.range) ? ab.target.range : 6, ready: cd <= 0.5, src: id });
      else if (k === 'direction' && ab.requires?.ball !== 'none') out.push({ kind: 'drive', who: q, ready: cd <= 0.5, src: id });
      else if (k === 'opposingBasket' && ab.requires?.ball === 'own' && cd <= 0.5 && !out.some((x) => x.kind === 'shooter')) out.push({ kind: 'shooter', who: q, range: ARC + 3, soft: true, src: id });
    }
    return out;
  }

  function threatsOf(B, o, game) {
    const H = ctx.hintsFor(o.style);
    if (H?.COUNTER?.threats) {
      // (the COUNTER contract reads seen.cdGuess[id]: this observer's ESTIMATE of q's cooldown left, from the uses it saw)
      const seen = o.cdGuess ? o : { ...o, cdGuess: new Proxy({}, { get: (_, id) => (typeof id === 'string' ? ctx.per.cdGuess(B, o, id) : undefined) }) };
      try { return (H.COUNTER.threats(o.p, seen, { layer, engine: E, game, t: layer.now() }) || []).map((x) => ({ who: o.p, ...x })); }
      catch (e) { ctx.report(e, `${o.style} COUNTER.threats`); }
    }
    return genericThreats(B, o);
  }

  // a threat this athlete simply doesn't notice (seeded, per threat, re-decided every 2 s): the misread rate
  function noticed(B, th) {
    const key = `${th.who?.name}|${th.kind}|${th.src || ''}`, t = layer.now();
    let m = B.misread.get(key);
    if (!m || t > m.until) { m = { until: t + 2, miss: B.rng.next() < ctx.diff.misread }; B.misread.set(key, m); }
    return !m.miss;
  }

  // ------------------------------------------------------------ the frame's input, nudged
  function adjust(B, inp, threats) {
    const p = B.p, k = ctx.diff.defend;
    if (!inp || !k || !threats.length) return null;
    let out = null, notes = [];
    const set = (f) => { out = out || { ...inp }; f(out); };
    const dir0 = inp.dir || { x: 0, y: 0 }, mag = hyp(dir0.x, dir0.y);
    const myHolder = E.holderOf(p), offense = !!myHolder && E.sameTeam(myHolder, p), hoopD = threats[0].who?.pos ? E.attackHoop(threats[0].who) : null;

    for (const th of threats) {
      if (!noticed(B, th)) continue;
      const q = th.who, dq = q ? hyp(q.pos.x - p.pos.x, q.pos.y - p.pos.y) : 99;
      // ---- a steal threat: protect the dribble
      // (in his reach and either going for it - seen - or closing on me; not while I'm flying at the rim)
      const closing = q ? ((p.pos.x - q.pos.x) * q.vel.x + (p.pos.y - q.pos.y) * q.vel.y) / (dq || 1) > 3 : false;
      if (th.kind === 'steal' && p.ball && !p.move?.shot && !inp.protect && dq < Math.min(th.r, 6) + 0.5
          && (th.live || (th.ready && ((closing && dq < 4.5) || dq < 3))) && Math.hypot(p.vel.x, p.vel.y) < 14) {
        set((o) => { o.protect = true; }); notes.push('protect');
      }
      // ---- a field: the ball and the drive go around it, not into it
      if (th.kind === 'field' && offense && mag > 0.2) {
        const fx = th.x - p.pos.x, fy = th.y - p.pos.y, fd = hyp(fx, fy), ux = dir0.x / mag, uy = dir0.y / mag;
        if (fd < th.r && p.ball) {                                 // inside it with the ball: out, the near way
          const o2 = unit(-fx, -fy);
          set((o) => { o.dir = unit(ux + o2.x * 0.9 * k, uy + o2.y * 0.9 * k); }); notes.push('out of field');
        } else if (fd >= th.r) {
          const a = Math.max(0, Math.min(7, fx * ux + fy * uy)), cx = p.pos.x + ux * a - th.x, cy = p.pos.y + uy * a - th.y;
          if (a > 0 && hyp(cx, cy) < th.r + 1) {                    // the path enters it within 7 ft: round the near side
            const side = Math.sign(fx * uy - fy * ux) || 1, tx = -uy * side, ty = ux * side;
            set((o) => { const n = unit(ux + tx * 1.2 * k, uy + ty * 1.2 * k); o.dir = { x: n.x * mag, y: n.y * mag }; }); notes.push('round field');
          }
        }
      }
      if (offense || p.ball || !q) continue;
      const hoop = E.attackHoop(q) || hoopD;
      if (!hoop) continue;
      const onBall = q.ball && !E.teammatesOf(p).some((m) => hyp(m.pos.x - q.pos.x, m.pos.y - q.pos.y) < dq - 0.5);
      // ---- an extended-range shooter: close out early, from further out than the AIBrain would
      if (th.kind === 'shooter' && onBall && !th.soft) {
        const hd = hyp(hoop.x - q.pos.x, hoop.y - q.pos.y);
        if (hd <= th.range && hd > 14 && dq > 4.5) {
          const u = unit(hoop.x - q.pos.x, hoop.y - q.pos.y), spot = { x: q.pos.x + u.x * 3.5, y: q.pos.y + u.y * 3.5 };
          const t = unit(spot.x - p.pos.x, spot.y - p.pos.y), w = 0.65 * k;
          set((o) => { o.dir = unit(dir0.x * (1 - w) + t.x * w, dir0.y * (1 - w) + t.y * w); o.sprint = true; o.walk = false; }); notes.push('closeout');
        }
      }
      // ---- a dash he is doing now: cut the lane off, don't chase his back
      if (th.kind === 'dash' && q.ball && (onBall || dq < 12)) {
        const d = th.dir || unit(q.vel.x, q.vel.y), ahead = { x: q.pos.x + d.x * 8, y: q.pos.y + d.y * 8 };
        const tgt = { x: (ahead.x + hoop.x) / 2 * 0.4 + ahead.x * 0.6, y: (ahead.y + hoop.y) / 2 * 0.4 + ahead.y * 0.6 };
        const t = unit(tgt.x - p.pos.x, tgt.y - p.pos.y), w = 0.75 * k;
        set((o) => { o.dir = unit(dir0.x * (1 - w) + t.x * w, dir0.y * (1 - w) + t.y * w); o.sprint = true; o.walk = false; }); notes.push('cut off dash');
      }
      // ---- a ready dash with the ball: a step of cushion so the first burst doesn't go by
      if (th.kind === 'drive' && th.ready && onBall && dq < 3) {
        const u = unit(hoop.x - p.pos.x, hoop.y - p.pos.y);
        set((o) => { const d = o.dir || dir0; o.dir = { x: d.x + u.x * 0.5 * k, y: d.y + u.y * 0.5 * k }; }); notes.push('cushion');
      }
    }
    if (out) B.defend = { t: layer.now(), notes };
    return out;
  }

  return { threatsOf, adjust, genericThreats };
}
