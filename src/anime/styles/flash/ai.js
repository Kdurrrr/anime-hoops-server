// FLASH AI hints (brief s.5; directive s.13 "Flash AI"). The driver (A10) adds reaction time, difficulty, personality and
// the counterplay read, and calls layer.activate. Everything here is pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { DASH, QUICK, SHOOT, WON } from './config.js';
import { unit, fwdOf, rgtOf, angleBetween, threeLineDist, inHalfOf } from './court.js';

const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const DASH_LEN = DASH.speed * (DASH.accel * DASH.accelK + DASH.burst + DASH.decel * DASH.decelK);   // ~14.5 ft
// where a Dash really ends: the drive's ~14.5 ft plus the plant's carry (the body brakes from 22 ft/s to its own speed):
// measured ~17.9 ft in tests/flash.test.js dashOnBall / fpsIndependence
const DASH_REACH = DASH_LEN + 3.4;
const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);

// does a straight dash from p along dir stay inside the legal area, and how close does anyone come to the line?
function lane(v, dir, len = DASH_LEN) {
  const p = v.p, E = v.engine, B = E.bounds(), end = { x: p.pos.x + dir.x * len, y: p.pos.y + dir.y * len };
  const inside = end.x > B.x0 + 2 && end.x < B.x1 - 2 && end.y > B.y0 + 2 && end.y < B.y1 - 2;
  let clear = Infinity;
  for (const q of oppsOf(v)) {
    const rx = q.pos.x - p.pos.x, ry = q.pos.y - p.pos.y, along = rx * dir.x + ry * dir.y;
    if (along < 0 || along > len + 2) continue;
    clear = Math.min(clear, Math.abs(rx * -dir.y + ry * dir.x));
  }
  return { inside, clear, end };
}
// awakened with the ball: a Dash direction whose end lands on the 3-point line (SHOOT! unlocks there), any way round -
// toward the hoop preferred, never out of bounds, into a body or a Hands Up. null if none.
function arcDash(v, h) {
  const p = v.p;
  let best = null, bestS = -Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, dir = { x: Math.cos(a), y: Math.sin(a) };
    const L = lane(v, dir, DASH_REACH);
    if (!L.inside || L.clear < 2.5 || threeLineDist(L.end.x, L.end.y, h) > DASH.threeNear * 0.6 || !inHalfOf(L.end.x, h)) continue;
    if (!dashOk(v, dir, DASH_REACH) || lockFieldNear(v, L.end)) continue;
    const toH = unit(h.x - p.pos.x, h.y - p.pos.y), sc = dir.x * toH.x + dir.y * toH.y + Math.min(L.clear, 8) * 0.05;
    if (sc > bestS) { bestS = sc; best = dir; }
  }
  return best;
}
// a defensive field (LOCK Hands Up) near a point: only through what the driver lets the AI see (view.inField), never
// an opponent's own state (hidden information)
const lockFieldNear = (v, pt) => (typeof v.inField === 'function' ? !!v.inField(pt.x, pt.y) : false);
// the driver's own dash check when it has one (bounds, fields, bodies), else ours
const dashOk = (v, dir, len) => (typeof v.dashSafe === 'function' ? v.dashSafe(dir, len) !== false : lane(v, dir, len).inside);

export const AI = {
  'flash.dash': {
    cat: 'move', risk: 0.2,
    why: 'attack an open lane, run to the arc for SHOOT!, recover on defense, close on a shooter, chase a loose ball',
    want(v) {
      const p = v.p, E = v.engine, h = v.hoop || E.attackHoop(p);
      if (!h || !p.grounded) return 0;
      const toH = unit(h.x - p.pos.x, h.y - p.pos.y), dist = v.dist ?? D2(p.pos, h);
      if (p.ball) {
        // awakened: a dash that ends on the arc unlocks SHOOT!
        if (p.anime?.awaken.active && v.state?.slots?.a1?.followup?.id !== 'flash.shoot' && arcDash(v, h)) return 0.75;
        if (dist < 14) return 0;                                   // already there: finish instead
        const L = lane(v, toH);
        if (!L.inside || !dashOk(v, toH, DASH_LEN) || lockFieldNear(v, L.end)) return 0;   // never into a wall or a Hands Up
        return L.clear > 4 ? 0.6 : L.clear > 2.5 ? 0.3 : 0;
      }
      const H = v.holder;
      if (H && !E.sameTeam(H, p)) {
        const myHoop = E.attackHoop(H), dMe = D2(p.pos, myHoop), dHim = D2(H.pos, myHoop);
        if (H.move?.shot && D2(p.pos, H.pos) > 7 && D2(p.pos, H.pos) < 18) return 0.8;   // the "Dashblock": close on a shooter
        if (dHim + 4 < dMe && D2(p.pos, H.pos) > 8) return 0.65;                            // beaten: recover
        return 0;
      }
      const loose = E.looseBalls?.() || [];
      if (!H && loose.length) { const b = loose[0], d = D2(p.pos, b); if (d > 7 && d < 20) return 0.55; }
      return 0;
    },
    intent(v) {
      const p = v.p, E = v.engine, h = v.hoop || E.attackHoop(p), H = v.holder;
      if (p.ball && h && p.anime?.awaken.active) { const d = arcDash(v, h); if (d) return { dir: d }; }
      if (p.ball && h) return { dir: unit(h.x - p.pos.x, h.y - p.pos.y) };
      if (H && !E.sameTeam(H, p)) {
        const myHoop = E.attackHoop(H);
        const tgt = H.move?.shot ? H.pos : { x: (H.pos.x * 2 + myHoop.x) / 3, y: (H.pos.y * 2 + myHoop.y) / 3 };
        return { dir: unit(tgt.x - p.pos.x, tgt.y - p.pos.y) };
      }
      const b = (E.looseBalls?.() || [])[0];
      if (b) return { dir: unit(b.x - p.pos.x, b.y - p.pos.y) };
      return null;
    },
  },

  'flash.quickstep': {
    cat: 'move', risk: 0.3,
    why: 'cross a defender who is square on you, back out when crowded, Eurostep at the rim',
    want(v) {
      const p = v.p, E = v.engine, h = v.hoop || E.attackHoop(p);
      if (!p.ball || !p.grounded || p.move?.shot || p.pickedUp || !h) return 0;
      const F = fwdOf(p.bodyFacing), opps = oppsOf(v), dist = v.dist ?? D2(p.pos, h);
      const close = opps.filter((q) => D2(q.pos, p.pos) < 6 && !q.down);
      // at the rim with a defender near: the Eurostep into the layup
      if (dist <= QUICK.rimRange && dist >= QUICK.rimMin && close.length) return 0.7;
      // two on me: the back dribble buys space
      if (close.length >= 2) return 0.6;
      const d = close[0];
      if (!d) return 0;
      // a defender in front and square on me: the crossover
      const r = { x: d.pos.x - p.pos.x, y: d.pos.y - p.pos.y };
      if (angleBetween(F, r) > QUICK.ankleCone || angleBetween(fwdOf(d.facing), { x: -r.x, y: -r.y }) > QUICK.ankleFacing) return 0.1;
      // and room to go (never a burst into the sideline)
      const B = E.bounds(), R = rgtOf(p.bodyFacing), lat = r.x * R.x + r.y * R.y, s = lat > 0 ? -1 : 1;
      const end = { x: p.pos.x + (F.x * 0.57 + R.x * s * 0.82) * 9, y: p.pos.y + (F.y * 0.57 + R.y * s * 0.82) * 9 };
      if (end.x < B.x0 + 1.5 || end.x > B.x1 - 1.5 || end.y < B.y0 + 1.5 || end.y > B.y1 - 1.5) return 0.15;
      return D2(d.pos, p.pos) < 4.5 ? 0.65 : 0.4;
    },
    intent(v) {
      const p = v.p, E = v.engine, h = v.hoop || E.attackHoop(p), opps = oppsOf(v);
      const dist = v.dist ?? D2(p.pos, h);
      if (dist <= QUICK.rimRange && dist >= QUICK.rimMin) return { dir: unit(h.x - p.pos.x, h.y - p.pos.y) };
      const F = fwdOf(p.bodyFacing), R = rgtOf(p.bodyFacing);
      const close = opps.filter((q) => D2(q.pos, p.pos) < 6 && !q.down).sort((a, b) => D2(a.pos, p.pos) - D2(b.pos, p.pos));
      if (close.length >= 2) return { dir: { x: -F.x, y: -F.y } };
      const d = close[0];
      if (!d) return {};
      const lat = (d.pos.x - p.pos.x) * R.x + (d.pos.y - p.pos.y) * R.y, s = lat > 0 ? -1 : 1;
      return { dir: { x: R.x * s, y: R.y * s } };                 // across, away from his side
    },
  },

  'flash.shoot': {
    cat: 'shot', risk: 0.2,
    why: 'SHOOT! is open (a Dash ended at the arc): take the guaranteed look unless a hand is right there',
    want(v) {
      const p = v.p, E = v.engine, h = v.hoop || E.attackHoop(p);
      if (!p.ball || !h || D2(p.pos, h) > SHOOT.range) return 0;
      const close = oppsOf(v).filter((q) => D2(q.pos, p.pos) < 3.5 && !q.down).length;
      return close ? 0.5 : 0.95;
    },
    intent() { return {}; },
  },

  'flash.alreadyWon': {
    cat: 'steal', risk: 0.4,
    why: 'the one awakened steal: the carrier is in our half, on the ground, holding it - and threatening the rim',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (!H || E.sameTeam(H, p) || !H.grounded || H.move?.shot) return 0;
      const hq = E.attackHoop(H);
      if (!hq || !inHalfOf(H.pos.x, hq) || !inHalfOf(p.pos.x, hq)) return 0;
      const d = D2(p.pos, H.pos);
      if (d > WON.range) return 0;
      const threat = D2(H.pos, hq);
      return threat < 16 ? 0.9 : threat < 26 ? 0.6 : 0.3;
    },
    intent() { return {}; },
  },

  awaken: {
    why: 'I AM SPEED: awaken when live and in the play (resets Dash and Quickstep; opens SHOOT! and the steal)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!E.isLive?.() || p.down) return 0;
      const H = v.holder;
      if (p.ball) return 0.7;
      if (H && !E.sameTeam(H, p) && inHalfOf(H.pos.x, E.attackHoop(H)) && D2(H.pos, p.pos) < WON.range) return 0.8;
      return 0.3;
    },
    intent() { return {}; },
  },

  zone: {
    why: 'SPEED DRIBBLE pays only with the ball: turn it on when you are handling',
    want(v) { return v.p.ball ? 0.8 : 0.1; },
    intent() { return {}; },
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'flash.speedDribble': AI.zone };

// what the driver should fear from a Flash opponent it has seen (A10's COUNTER contract): a Dash is a burst any way
// (ready when its cooldown guess says so), a Quickstep is a drive at the man guarding him, and an awakened Flash in
// your half can take the ball off you from range (I HAVE ALREADY WON)
export const COUNTER = {
  threats(q, seen = {}, ctx = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    out.push({ kind: 'dash', dir: { x: Math.cos(q.facing), y: Math.sin(q.facing) }, ready: ready('flash.dash') });
    if (q.ball) out.push({ kind: 'drive', ready: ready('flash.quickstep') });
    if (seen.awaken) out.push({ kind: 'steal', r: WON.range, ready: ready('flash.alreadyWon'), live: true });
    return out;
  },
};
// FLASH's temperament (invented): aggressive, impatient, takes risks going to the rim, keeps the ball
export const PERSONALITY = { risk: 0.65, tilt: 0.4, patience: 0.3, aggression: 0.8, teamwork: 0.4, hold: 0.6 };
