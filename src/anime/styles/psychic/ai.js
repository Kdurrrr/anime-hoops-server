// PSYCHIC AI hints (request 11 §24, §30: "chooses appropriate teleport destinations, passes and defensive targets").
// The driver adds reaction time, difficulty and personality and calls layer.activate. Pure: no randomness, no side
// effects. With the ball: the Ordinary Shot from deep when the shot is free (never from where an ordinary jumper is
// the better play), the Teleport Pass to a mate who is open and closer to the rim; off the ball: Teleport toward the
// rim when he is far from the play (the destination is checked before he goes), Confusion on the man guarding the
// ball's lane; awakened: Self Pass to beat a man in front, Blitz through a carrier in his path, True Power on a close
// carrier on his attacking half.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { SHOT, TELE, TPASS, CONF, BLITZ, SELF, TRUE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, toRim, opponentInFront, fwdOf, angleBetween } from './court.js';
import { PROT } from '../../play/contracts.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const matesOf = (v) => (v.mates || v.engine?.teammatesOf?.(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
const look = (p) => fwdOf(p.bodyFacing ?? p.facing ?? 0);
const enemyHolder = (v, r) => { const H = v.holder; return H && !v.engine.sameTeam(H, v.p) && D2(H.pos, v.p.pos) <= r ? H : null; };
// the nearest opponent's distance to a point
const nearest = (v, pt) => oppsOf(v).reduce((m, q) => Math.min(m, D2(q.pos, pt)), Infinity);
// a mate worth the teleport pass: free hands, open (nobody within 5 ft) and closer to the rim than the ball
function openMate(v) {
  const p = v.p, dMe = rimDist(p, v.engine);
  let best = null, bs = -Infinity;
  for (const q of matesOf(v)) {
    if (q.ball || D2(q.pos, p.pos) > TPASS.r) continue;
    const open = nearest(v, q.pos), dq = rimDist(q, v.engine);
    if (open < 5 || dq > dMe - 4) continue;
    const s = open - dq * 0.3;
    if (s > bs) { bs = s; best = q; }
  }
  return best;
}

export const PLAY_ONLY = ['psychic.ordinaryShot', 'psychic.teleport', 'psychic.teleportPass', 'psychic.confusion', 'psychic.blitz', 'psychic.selfPass', 'psychic.truePower'];

export const AI = {
  'psychic.ordinaryShot': {
    cat: 'shot', risk: 0.1,
    why: 'deep and nobody on him: the effortless high shot from the logo (ability blocks cannot touch it) - inside the arc a plain shot is better',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0;
      const d = rimDist(p, v.engine);
      if (d > SHOT.maxD || d < 23) return 0;
      const free = nearest(v, p.pos);
      return free >= 7 ? 0.7 : free >= 4 ? 0.35 : 0;
    },
    intent() { return {}; },
  },
  'psychic.teleport': {
    cat: 'move', risk: 0.05,
    why: 'off the ball and far from the play: blink toward the rim (only where the landing spot is open and inside the lines)',
    want(v) {
      const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0;
      const f = look(p), F = toRim(p, v.engine);
      if (angleBetween(f, F) > 0.6) return 0;          // he only blinks the way he faces: toward the rim
      const land = v.engine.clampToBounds(p.pos.x + f.x * TELE.dist, p.pos.y + f.y * TELE.dist, 1.5);
      if (D2(land, p.pos) < TELE.dist * 0.6) return 0;  // the lines would eat most of it
      const mateHas = v.holder && v.engine.sameTeam(v.holder, p);
      return mateHas && rimDist(p, v.engine) > 26 && nearest(v, land) > 6 ? 0.4 : 0;
    },
    intent() { return {}; },
  },
  'psychic.teleportPass': {
    cat: 'pass', risk: 0.05,
    why: 'a mate open and closer to the rim: the ball is in his hands at once - nothing to intercept',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0;
      const q = openMate(v); if (!q) return 0;
      const pressed = nearest(v, p.pos) < 5;
      return pressed ? 0.7 : 0.4;
    },
    intent(v) { const q = openMate(v); return q ? { aim: Math.atan2(q.pos.y - v.p.pos.y, q.pos.x - v.p.pos.x) } : {}; },
  },
  'psychic.confusion': {
    cat: 'control', risk: 0.05,
    why: 'the man guarding the ball handler or his lane: four seconds of inverted steps (never the carrier himself)',
    want(v) {
      const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0;
      const f = look(p);
      for (const q of oppsOf(v)) {
        if (q.ball) continue;
        const d = D2(q.pos, p.pos);
        if (d > CONF.r || angleBetween(f, { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }) > CONF.cone) continue;
        if ((q.anime?.statuses || []).some((s) => s.id === 'psychic.confused')) continue;
        const H = v.holder;
        if (H && v.engine.sameTeam(H, p) && D2(q.pos, H.pos) < 9) return 0.55;      // he guards our ball
        if (H && !v.engine.sameTeam(H, p) && D2(q.pos, H.pos) < 14) return 0.3;     // a helper for their ball
      }
      return 0;
    },
    intent() { return {}; },
  },
  'psychic.blitz': {
    cat: 'steal', risk: 0.15,
    why: 'awakened: the enemy carrier right in his slide path - knock him up, take it and fly to the rim',
    want(v) {
      const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0;
      const H = enemyHolder(v, BLITZ.dist); if (!H || playOf(v).protect.has(H, PROT.BALL)) return 0;
      return angleBetween(look(p), { x: H.pos.x - p.pos.x, y: H.pos.y - p.pos.y }) < 0.35 ? 0.8 : 0;
    },
    intent(v) { const H = v.holder; return H ? { aim: Math.atan2(H.pos.y - v.p.pos.y, H.pos.x - v.p.pos.x) } : {}; },
  },
  'psychic.selfPass': {
    cat: 'move', risk: 0.1,
    why: 'awakened with the ball and a man in front: toss it past him and teleport to catch it',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0;
      const F = toRim(p, v.engine), blocker = opponentInFront(p, v.engine, F, { range: 8, cone: 0.7 });
      if (!blocker) return 0;
      const land = v.engine.clampToBounds(p.pos.x + F.x * SELF.dist, p.pos.y + F.y * SELF.dist, 1.5);
      return nearest(v, land) > 4 ? 0.6 : 0;
    },
    intent(v) { const F = toRim(v.p, v.engine); return { aim: Math.atan2(F.y, F.x) }; },
  },
  'psychic.truePower': {
    cat: 'steal', risk: 0.05,
    why: 'awakened, the enemy carrier close on our attacking half: pull him in, take it and fly in for three',
    want(v) {
      const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0;
      if (rimDist(p, v.engine) > TRUE.sideD) return 0;
      const H = enemyHolder(v, TRUE.r - 2);
      return H && !playOf(v).protect.has(H, PROT.BALL) ? 0.85 : 0;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'a deep shooter: he wants it anywhere past the arc',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !H || !v.engine.sameTeam(H, p) || v.me?.half === 'defend') return 0; return v.me ? genericWantsBall(v) : 0; },
    intent: () => ({}),
  },
  awaken: {
    why: 'YO, BUDDY! needs the ball and sends him to center court: take it on offense, before a deep Ordinary Shot',
    want(v) { const p = v.p; if (!live(v) || !p.ball) return 0; return nearest(v, p.pos) > 5 ? 0.7 : 0.3; },
    intent() { return {}; },
  },
  zone: {
    why: 'ORDINARY: shorter cooldowns and an extra dribble - turn it on before a run of moves',
    want(v) { const p = v.p; return p.ball ? 0.5 : 0.2; },
    intent() { return {}; },
  },
};
export const ZONES = { 'psychic.ordinary': AI.zone };

// what the driver should fear from a Psychic it can see (the counters):
//   Ordinary Shot   close out early and jump with it while it is still rising: ability blocks don't work on it
//   Teleport Pass   deny the open mate, not the lane (nothing travels through the lane)
//   Confusion       stay off his line of sight; it can't touch the man with the ball
//   Blitz           awakened: don't stand in his path with the ball - pass it before he slides
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'shot', ready: ready('psychic.ordinaryShot'), range: SHOT.maxD, jumpOnly: true });
      out.push({ kind: 'pass', ready: ready('psychic.teleportPass'), range: TPASS.r, noLane: true });
    } else {
      out.push({ kind: 'control', ready: ready('psychic.confusion'), range: CONF.r });
      if (seen.awaken) out.push({ kind: 'steal', range: BLITZ.dist }, { kind: 'steal', range: TRUE.r });
    }
    return out;
  },
  closeOut: 23,
  avoidLine: CONF.r,
};
// PSYCHIC's temperament (adaptation): calm, unbothered, a passer first
export const PERSONALITY = { risk: 0.45, tilt: 0.05, patience: 0.8, aggression: 0.4, teamwork: 0.8, hold: 0.4 };
