// JACKPOT's AI hints (STYLE-BRIEF s.5, directive section 13; the driver is src/anime/ai). Pure: each want/intent reads
// the view and returns a number / an intent; no randomness, no side effects. Opponents are read only through the view
// (view.them, view.defender, view.seen - perceived after the AI's reaction delay), never q.anime.
// The gambler's tilt (directive 13): more aggressive while a JACKPOT win runs, more careful under the BUST penalty,
// and the Zone's outcome changes what it looks for (YELLOW CARD: shoot from deep; BLUE FLASH / 777: attack).
import { BOUNCE, STEAL, PULL, STUN, DASH } from './config.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const hyp = Math.hypot;
const unit = (x, y) => { const l = hyp(x, y) || 1; return { x: x / l, y: y / l }; };
const has = (v, id) => !!v.state?.statuses?.some((s) => s.id === id);
const win = (v) => has(v, 'jackpot.win');
const bust = (v) => has(v, 'jackpot.lose');
const zoneOut = (v) => (v.state?.zone?.active ? v.state.zone.outcome : null);
const mood = (v) => (win(v) ? 0.2 : 0) - (bust(v) ? 0.15 : 0);
const hasBall = (v) => v.me?.hasBall ?? !!v.p.ball;
const posOf = (q) => q?.pos || q;
const toward = (p, q) => unit(posOf(q).x - p.pos.x, posOf(q).y - p.pos.y);
// the opponents as seen: { p, d } (view.them; the brief's plain `opps` when the extended view isn't there)
const seenOpps = (v) => (v.them?.length ? v.them : (v.opps || []).map((q) => ({ p: q, d: hyp(q.pos.x - v.p.pos.x, q.pos.y - v.p.pos.y) })));
const windowLeft = (v, id) => { for (const s of ['a1', 'a2', 'a3']) { const S = v.state?.slots?.[s]; if (S?.followup?.id === id) return S.followup.left; } return Infinity; };
// a follow-up about to lapse is worth more: use it or lose it
const urgency = (v, id) => { const w = windowLeft(v, id); return Number.isFinite(w) ? clamp01(1 - w / 6) * 0.25 : 0; };

// the defender in front within Bounce's reach
function frontDefender(v) {
  const p = v.p;
  let best = null;
  for (const o of seenOpps(v)) {
    if (o.d > BOUNCE.range || o.d < BOUNCE.minRange || o.p.down) continue;
    const a = Math.atan2(o.p.pos.y - p.pos.y, o.p.pos.x - p.pos.x), off = Math.abs(Math.atan2(Math.sin(a - p.facing), Math.cos(a - p.facing)));
    if (off > BOUNCE.cone) continue;
    if (!best || o.d < best.d) best = o;
  }
  return best;
}
// the best teammate for a pass: the most open one nearer the hoop
function bestMate(v) {
  const us = v.us?.length ? v.us : (v.mates || []).map((q) => ({ p: q, d: hyp(q.pos.x - v.p.pos.x, q.pos.y - v.p.pos.y), open: 5, toHoop: 20 }));
  let best = null, bs = -Infinity;
  for (const m of us) { if (m.d < 3 || m.d > 70) continue; const s = (m.open ?? 5) * 1.5 - (m.toHoop ?? 20) * 0.3; if (s > bs) { bs = s; best = m; } }
  return best;
}
function dashDir(v) {
  const p = v.p, dirs = [];
  if (v.hoop) { const h = toward(p, v.hoop); dirs.push(h, rot(h, 0.45), rot(h, -0.45)); }
  dirs.push({ x: Math.cos(p.facing), y: Math.sin(p.facing) });
  for (const d of dirs) if (!v.dashSafe || v.dashSafe(d, DASH.dist * 0.5)) return d;
  return null;
}
const rot = (d, a) => ({ x: d.x * Math.cos(a) - d.y * Math.sin(a), y: d.x * Math.sin(a) + d.y * Math.cos(a) });

export const AI = {
  'jackpot.luckyBounce': {
    cat: 'move', risk: 0.3,
    want(v) {
      if (!hasBall(v) || v.me?.shooting) return 0;
      const o = frontDefender(v); if (!o) return 0;
      const close = clamp01(1 - (o.d - 2) / (BOUNCE.range - 2));
      const lane = o.between ?? (v.defender?.p === o.p ? v.defender.between : true);
      return clamp01((lane ? 0.55 : 0.3) + close * 0.35 + mood(v));
    },
    intent(v) { const o = frontDefender(v); return o ? { dir: toward(v.p, o.p) } : null; },
    why: 'a defender right in front: bounce it round him and leave him dizzy',
  },
  'jackpot.luckyPass': {
    cat: 'pass', risk: 0.15,
    want(v) { if (!hasBall(v)) return 0; const m = bestMate(v); return m ? clamp01(0.35 + (m.open ?? 0) * 0.05 + urgency(v, 'jackpot.luckyPass')) : 0; },
    intent(v) { const m = bestMate(v); return m ? { dir: toward(v.p, m.p) } : null; },
    why: 'the bounce opened a lane: a pass nobody ordinary can pick off',
  },
  'jackpot.luckyPassSteal': {
    cat: 'pass', risk: 0.15,
    want(v) { if (!hasBall(v)) return 0; const m = bestMate(v); return m ? clamp01(0.45 + (m.open ?? 0) * 0.05 + urgency(v, 'jackpot.luckyPassSteal')) : 0; },
    intent(v) { const m = bestMate(v); return m ? { dir: toward(v.p, m.p) } : null; },
    why: 'cash the steal: a protected outlet that also resets Lucky Bounce',
  },
  'jackpot.jackpotSteal': {
    cat: 'steal', risk: 0.55,
    want(v) {
      if (hasBall(v)) return 0;
      const p = v.p;
      let near = Infinity;
      for (const o of seenOpps(v)) if (o.hasBall ?? !!o.p.ball) near = Math.min(near, o.d);
      if (v.poss === 'loose' || v.poss === 'flight' || (!v.poss && !v.holder)) {
        const b = v.ball; if (b && !b.heldBy) near = Math.min(near, hyp(b.x - p.pos.x, b.y - p.pos.y));
      }
      if (!(near <= STEAL.range)) return 0;
      const k = clamp01(1 - near / STEAL.range);
      return clamp01((win(v) ? 0.75 : 0.25) + k * 0.55 - (bust(v) ? 0.1 : 0));
    },
    intent() { return {}; },
    why: 'the ball is close: track it down (guaranteed while the JACKPOT pays out)',
  },
  'jackpot.luckyDash': {
    cat: 'move', risk: 0.25,
    want(v) { const d = dashDir(v); if (!d) return 0; return clamp01((hasBall(v) ? 0.55 : 0.3) + urgency(v, 'jackpot.luckyDash') + mood(v)); },
    intent(v) { const d = dashDir(v); return d ? { dir: d } : null; },
    why: 'a free burst after the steal: run the floor before they set up',
  },
  'jackpot.luckyStun': {
    cat: 'stun', risk: 0.2,
    want(v) {
      // the stolen-from player is near enough and still in the play
      let o = null;
      for (const x of seenOpps(v)) if (x.d <= STUN.range && (!o || x.d < o.d)) o = x;
      return o ? clamp01(0.5 + (o.d < 12 ? 0.2 : 0) + urgency(v, 'jackpot.luckyStun')) : 0;
    },
    intent() { return {}; },
    why: 'curse the man just robbed so he cannot chase the ball back',
  },
  'jackpot.loadedDice': {
    cat: 'buff', risk: 0.1,
    want(v) { return v.live === false ? 0.15 : 0.45; },
    intent() { return {}; },
    why: 'roll for a free move while awake',
  },
  'jackpot.luckyShot': {
    cat: 'shot', risk: 0.3,
    want(v) {
      if (!hasBall(v) || v.me?.shooting) return 0;
      const d = v.defender?.d ?? 99;
      const open = clamp01((d - 3) / 6);
      return clamp01(0.35 + open * 0.45 + urgency(v, 'jackpot.luckyShot') + (v.score?.late ? 0.15 : 0));
    },
    intent() { return {}; },
    why: 'a sure shot from anywhere: take it when nobody is in the face',
  },
  'jackpot.luckyPull': {
    cat: 'recover', risk: 0.15,
    want(v) {
      if (hasBall(v)) return 0;
      if (v.poss === 'loose' || v.poss === 'flight') return clamp01(0.7 + urgency(v, 'jackpot.luckyPull'));
      const b = v.ball;
      if (b && !b.heldBy && !v.holder) { const d = hyp(b.x - v.p.pos.x, b.y - v.p.pos.y); return d <= PULL.range ? 0.65 : 0; }
      return 0;
    },
    intent() { return {}; },
    why: 'a ball nobody holds: pull it in from anywhere',
  },
  'jackpot.jackpot': {
    cat: 'buff', risk: 0.25,
    want(v) {
      if (v.live === false) return 0;
      // the gamble: early in the Awakening, while it matters; a bit more when behind (tilt is the driver's)
      return clamp01(0.55 + (v.score?.behind ? 0.15 : 0) + (hasBall(v) ? 0.1 : 0));
    },
    intent() { return {}; },
    why: 'pull the lever: 3 in 4 pays out thirty seconds of everything',
  },
  awaken: {
    cat: 'buff',
    want(v) { return hasBall(v) ? 0.75 : 0; },
    intent() { return {}; },
    why: 'ALL IN needs the ball in hand',
  },
  zone: {
    cat: 'buff',
    want(v) { return v.live === false ? 0 : hasBall(v) ? 0.7 : 0.4; },
    intent() { return {}; },
    why: '777: speed, range or both - any of them helps with the ball',
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'jackpot.777': AI.zone };

// what an opposing Jackpot visibly threatens, for the other Styles' AI (seen = the perceived descriptor of q)
export const COUNTER = {
  threats(q, seen, ctx) {
    const out = [];
    const winOn = (seen.statuses || []).some((s) => s.id === 'jackpot.win');
    const running = (seen.running || []).map((r) => r.id || r.ab?.id);
    out.push({ kind: 'steal', r: winOn ? STEAL.range : STEAL.reach + 2, ready: true, live: running.includes('jackpot.jackpotSteal') });
    if (running.includes('jackpot.luckyDash')) out.push({ kind: 'dash', dir: { x: Math.cos(q.facing), y: Math.sin(q.facing) } });
    else if (q.ball) out.push({ kind: 'drive', ready: true });
    if ((seen.statuses || []).some((s) => s.id === 'jackpot.777.range')) out.push({ kind: 'shooter', range: 40 });
    return out;
  },
};

// the gambler (the driver's personality row for jackpot, kept here so the Style owns it)
export const PERSONALITY = { risk: 0.78, tilt: 0.45, patience: 0.3, aggression: 0.6, teamwork: 0.45, hold: 0.35 };

// team modes: how much this Jackpot wants the ball (Lucky Pass / Bounce / Shot ready = more)
export function $wantsBall(v) {
  const ready = (id) => ['a1', 'a2', 'a3'].some((s) => { const S = v.state?.slots?.[s]; return S && (S.followup?.id === id || (S.id === id && S.ready)); });
  return clamp01(0.3 + (ready('jackpot.luckyShot') ? 0.5 : 0) + (ready('jackpot.luckyBounce') ? 0.15 : 0) + (win(v) ? 0.2 : 0));
}
AI.$wantsBall = $wantsBall;
