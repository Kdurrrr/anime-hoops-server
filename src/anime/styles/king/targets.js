// KING's targets (pure reads of the sim; no randomness, no side effects except the rim log): the No Look Pass
// receiver, Flop's runner, Turnover's handler and King's Block's dunker. Shared by index.js (the checks) and ai.js
// (the hints), so the AI asks exactly what the ability will accept.
import { ACT } from '../../play/contracts.js';
import { FINISH_EV } from '../../play/finish.js';
import { FLOP, TURNOVER, KBLOCK, ALLEY } from './config.js';
import { D2, spot, onSideOf, angDiff } from './court.js';
import { playOf } from './play.js';

// the last rim frame of every dunker (a dunk past its rim frame can't be blocked any more), per layer, from the
// moment a KING is equipped
const RIMMED = new WeakMap();
const TRACKED = new WeakSet();
export function trackRims(layer) {
  if (!layer?.bus || TRACKED.has(layer)) return;
  TRACKED.add(layer);
  layer.bus.on(FINISH_EV.RIM, (e) => { if (e.who) RIMMED.set(e.who, layer.now()); });
}
export const rimmedSince = (q, t0) => (RIMMED.get(q) ?? -Infinity) >= t0 - 1e-9;

const mateOk = (p, q, E) => !!q && q !== p && E.sameTeam(q, p) && E.inPlay(q) && !q.down;
// the teammate he is "looking at": the pass highlight of his aim, else the nearest teammate on the court
export function noLookMate(p, E, layer, named = null) {
  if (mateOk(p, named, E)) return named;
  const pl = playOf(layer);
  const h = pl?.pass?.target?.(p);
  if (mateOk(p, h, E)) return h;
  let best = null, bd = Infinity;
  for (const q of E.teammatesOf(p)) {
    if (!mateOk(p, q, E)) continue;
    const d = D2(q.pos, p.pos);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}
// "near the three-point line" for the receiver of a No Look Pass (his own attacking basket)
export function forceSpot(q, E, { min, max }) {
  const s = spot(q, E);
  return !!s && s.front && s.D >= min && s.D <= max;
}
// the enemy holder (Flop and Turnover need the ball on an enemy)
export function enemyHolder(p, E) {
  const H = E.holderOf(p);
  return H && H !== p && !E.sameTeam(H, p) && E.inPlay(H) && !H.down ? H : null;
}
// Flop's contact: an opponent whose body reaches King's while running straight into him
export function flopContact(p, E) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down || q.grounded === false) continue;
    const d = D2(q.pos, p.pos);
    if (d > FLOP.contact || d >= bd) continue;
    const vx = q.vel?.x || 0, vy = q.vel?.y || 0, sp = Math.hypot(vx, vy);
    if (sp < FLOP.minSpeed) continue;
    const toK = Math.atan2(p.pos.y - q.pos.y, p.pos.x - q.pos.x);
    if (Math.abs(angDiff(Math.atan2(vy, vx), toK)) > FLOP.cone) continue;
    if ((vx * Math.cos(toK) + vy * Math.sin(toK)) < FLOP.minSpeed) continue;
    best = q; bd = d;
  }
  return best;
}
// Turnover: the enemy handler on King's side of the court, within range
export function turnoverTarget(p, E) {
  if (p.ball) return { why: TURNOVER.toastBall };
  const H = enemyHolder(p, E);
  if (!H) return { why: TURNOVER.toastNone };
  if (!onSideOf(p, H, E)) return { why: TURNOVER.toastSide };
  if (D2(H.pos, p.pos) > TURNOVER.range) return { why: TURNOVER.toastFar };
  return { q: H };
}
// King's Block: an opponent in a dunk inside the two-point area of the basket he attacks, before his rim frame
export function blockTarget(p, E, layer, t0 = -Infinity) {
  const pl = playOf(layer);
  if (!pl) return null;
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || !pl.actions.is(q, ACT.DUNK) || !q.ball) continue;
    const run = q.play?.runs?.find((r) => r.id === ACT.DUNK && !r.done);
    if (run && rimmedSince(q, Math.max(t0, run.t0 ?? -Infinity))) continue;
    const s = spot(q, E);
    if (!s || s.three) continue;
    const d = D2(q.pos, p.pos);
    if (d > KBLOCK.range || d >= bd) continue;
    best = q; bd = d;
  }
  return best;
}
// where the Self Alley toss goes: the apex point in front of the rim, toward King
export function alleyApex(p, h) {
  const c = h.rimCenter ? h.rimCenter() : h, d = Math.max(1e-6, D2(p.pos, c));
  return { x: c.x + ((p.pos.x - c.x) / d) * ALLEY.apexBack, y: c.y + ((p.pos.y - c.y) / d) * ALLEY.apexBack, z: ALLEY.apexZ };
}
