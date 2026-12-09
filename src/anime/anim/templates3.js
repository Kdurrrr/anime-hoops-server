// anim/templates3.js - volume III cinematic templates (Agent 09, directive 10 s.5.3, s.6-9, s.11; docs/anime/anim.md
// s.13). The four Style agents call these from their styles/<id>/cine.js.
//
// THE RULE (stronger than vol II): every def built here is a PRESENTATION timeline (def.presentation: true). The SIM
// runs the move (the Style's sim code: positions, the ball, the score, the knockdowns, the reservations, the holds it
// needs) and publishes events with exact positions; the timeline only frames it: camera, darkening, poses on the
// bodies the sim moves, speed lines, smears, impact frames, the title, the fx / sfx cues. It has no logic event, it
// reserves nobody, calls no sim callback and moves no body, not even when it ends. So it is safe on the room's page
// director, on a single-player page, at any quality, skipped or not, and a late joiner can start it half-way.
// The ultimates hold nothing: play goes on while they present (directive s.5.3: no server pause for a cosmetic
// cinematic). Only the Awakenings hold, and their length is the room's AWAKEN_HOLD (AWAKEN3 below).
//
// Driven by sim events:
//   - start: build the def with { startAt: seconds since the sim started the move } (0 on time, more for a joiner);
//   - the sim's moments: def.gates (e.g. 'board', 'catch', 'rim', 'theft'): the picture waits at that point until the
//     Style calls tl.open(name) on the sim's event (or jumps forward to it when the sim got there first);
//   - phases: def.phases [{ name, at, dur }]; seekPhase(tl, name) jumps forward to a phase (a missed event, a rejoin);
//   - interrupt: tl.cancel('sim cancel') on the sim's cancel event: poses end at once, the camera is released, nothing
//     else to undo (it never touched the sim).
// cineSync(director) keeps the running ones by key (the sim's transaction / event id) and does all of that.
//
//   awakening3(id, who, o)                              'ace' | 'star' | 'gold' | 'thief' (pixel cutscene: anim/hd/scenes3.js)
//   tooEasy({ by, defender, hoop })                     ACE: 7 escalating crossovers + the leap over the defender
//   hundredPlan({ by, route, ok, maxT })                ACE 100% Drive planning: the route ghost preview of the body
//   hundredRun({ by, route, eligible, hoop, runDur })   ACE 100% Drive execution along the committed route
//   missile({ by, hoop }) / aceFade({ by, hoop })       ACE: the unconventional releases, framed
//   meteorStrike({ by, hoop }) / selfOop({ by, hoop })  STAR: backboard self-pass + airborne catch + dunk
//   starDrive({ star, mate, hoop, mode })               STAR: 'pass' (the opening pass) | 'finish' (return pass, under-leg dunk)
//   reaction3({ phantom, star, hoop, pace })            PHANTOM x STAR chemical reaction
//   imBetter({ by, defenders, hoop })                   GOLD: challenge, deception, control, gather, reverse dunk, destruction
//   goldenEye({ by, at })                               GOLD: the glint, the lunge, the snatch
//   itsMine({ by, victim, moveCol })                    THIEF: observation, blackout, appearance, theft, reveal
// Common options: style (palette card: { id, title, col, dark, light, eye }), eventId (sfx/fx dedup key), startAt,
// alive() (false cancels), pace, fxPrefix, liftH (an artificial jump arch in ft for the air poses: only where the sim
// does not elevate the body; default none: the sim's p.z), onEnd.
import { pointOf } from './timeline.js';
import { chainEvents, segmentDur, TOO_EASY_SEGMENTS } from './dribble3.js';
import './poses3.js';

// ---------------------------------------------------------------- palettes (directive s.6.2, s.7.2, s.8.2, s.9.2; art direction: `adaptation`)
export const PAL3 = Object.freeze({
  ace: { cobalt: '#1948d2', blue: '#387fff', cyan: '#ccedff', navy: '#081634', indigo: '#252063', core: '#eaf7ff' },
  star: { red: '#f23839', orange: '#ff791b', gold: '#ffc94a', core: '#fff1cf', maroon: '#4a1425', space: '#21162f' },
  gold: { gold: '#e4aa24', yellow: '#ffd746', cream: '#fff0b5', bronze: '#6d4310', black: '#100e12', amber: '#f6a61b' },
  thief: { black: '#100e16', burgundy: '#4e1029', crimson: '#8b1748', violet: '#7530a8', pale: '#f2dfea' },
  phantom: { col: '#54d8f1', dark: '#0c1a2a', light: '#a7e8ff', core: '#e6faff' },
});
export const CARDS3 = Object.freeze({
  ace: { id: 'ace', title: 'THE BEST OF THE BEST', col: PAL3.ace.cobalt, dark: PAL3.ace.navy, light: PAL3.ace.cyan, eye: PAL3.ace.core },
  star: { id: 'star', title: 'THE BRIGHTEST STAR', col: PAL3.star.red, dark: PAL3.star.maroon, light: PAL3.star.gold, eye: PAL3.star.core },
  gold: { id: 'gold', title: 'ON A DIFFERENT LEVEL', col: PAL3.gold.gold, dark: PAL3.gold.black, light: PAL3.gold.cream, eye: PAL3.gold.yellow },
  thief: { id: 'thief', title: 'USURPATION', col: PAL3.thief.violet, dark: PAL3.thief.black, light: PAL3.thief.pale, eye: PAL3.thief.pale },
});

// ---------------------------------------------------------------- the Awakenings' lengths (the room's AWAKEN_HOLD; A07 owns net/hold.js)
// name = the timeline's name = the HD scene's name = the Awakening's `cine` id the Style declares (hold.js keys on it)
export const AWAKEN3 = Object.freeze({
  ace: { cine: 'ace.bestOfTheBest', hold: 3.2, phases: [['quiet', 0.45], ['shadow', 0.5], ['dribbles', 0.6], ['compress', 0.6], ['burst', 0.5], ['return', 0.55]] },
  star: { cine: 'star.brightestStar', hold: 3.3, phases: [['quiet', 0.4], ['inferno', 0.55], ['celestial', 0.65], ['prepare', 0.6], ['impact', 0.55], ['return', 0.55]] },
  gold: { cine: 'gold.differentLevel', hold: 3.3, phases: [['dark', 0.5], ['lines', 0.6], ['dribbles', 0.65], ['still', 0.5], ['impact', 0.55], ['return', 0.5]] },
  thief: { cine: 'thief.usurpation', hold: 3.3, phases: [['hush', 0.45], ['symbols', 0.65], ['fracture', 0.65], ['collapse', 0.5], ['impact', 0.5], ['return', 0.55]] },
});
export const AWAKEN_HOLD3 = Object.freeze(Object.fromEntries(Object.values(AWAKEN3).map((a) => [a.cine, a.hold])));

// the directive / lead windows each template's total length must sit in (s; tests check them)
export const WINDOWS3 = Object.freeze({
  awakenAce: [3.15, 3.25], awakenStar: [3.25, 3.35], awakenGold: [3.25, 3.35], awakenThief: [3.25, 3.35],
  tooEasy: [3.3, 4.8], imBetter: [3.0, 4.2], itsMine: [1.4, 2.4], meteorStrike: [2.2, 3.2], selfOop: [2.3, 3.4],
  starDrivePass: [0.5, 1.0], starDriveFinish: [1.6, 2.6], hundredRun: [2.4, 4.2], reaction3: [3.0, 7.5], goldenEye: [0.6, 1.1],
  missile: [0.8, 1.4], aceFade: [1.2, 1.8],
});

// ---------------------------------------------------------------- building blocks
const refuse = (why) => ({ ok: false, why });
const okP = (p) => !!(p && p.pos);
const rimOf = (hoop) => ({ x: hoop.x, y: hoop.y, z: 10 });
const boardOf = (hoop) => ({ x: hoop.x - (hoop.dir || 1) * 1.25, y: hoop.y, z: 11.5 });
// a sequence of named phases on authored time; every cue carries the def's dedup key
function Seq(name, o, card) {
  const S = { name, o, st: card, t: 0, ev: [], phases: [], gates: [], pace: o.pace || 1, prefix: o.fxPrefix || card.id };
  S.P = (x) => x * S.pace;
  S.add = (e) => { S.ev.push(e); return S; };
  S.cue = (cueName, at, extra = {}) => {
    const key = `${o.eventId ?? name}:${cueName}`;
    S.ev.push({ type: 'fx', name: `${S.prefix}.${cueName}`, ...extra, at, key });
    S.ev.push({ type: 'sfx', name: `${S.prefix}.${cueName}`, ...extra, at, key });
  };
  S.phase = (pname, dur, fn) => { const d = S.P(dur), t0 = S.t; S.phases.push({ name: pname, at: t0, dur: d }); fn?.(t0, d); S.t += d; return S; };
  S.gate = (gname, at, max = 0.8) => { S.gates.push({ name: gname, at, max }); return S; };
  S.def = (cast, lead, extra = {}) => ({
    name, presentation: true, cast, lead, ball: false, restore: 'none', dur: S.t, events: S.ev, phases: S.phases, gates: S.gates,
    startAt: o.startAt || 0, valid: o.alive ? () => !!o.alive() : undefined, onEnd: o.onEnd, eventId: o.eventId ?? null, vol: 3, ...extra,
  });
  return S;
}
const pose = (who, name, at, pdur, opts) => ({ type: 'pose', who, name, at, pdur, opts });
const air = (o, extra = {}) => (Number.isFinite(o.liftH) ? { h: o.liftH, ...extra } : extra);
// a phase start (authored s) of a built def, for seekPhase / mid-join
export const phaseStart = (def, name) => def?.phases?.find((p) => p.name === name)?.at ?? null;
export const phaseAt = (def, t) => { let cur = null; for (const p of def?.phases || []) if (t >= p.at - 1e-9) cur = p.name; return cur; };

// strip any def to a presentation one (a vol II template's def, for a room page: no logic, no reservation, no body moved)
const LOGIC = new Set(['commit', 'resolve', 'score', 'ask', 'ball', 'path', 'place']);
export function presentOnly(def, { holds = true } = {}) {
  if (!def || !def.events) return def;
  return { ...def, presentation: true, ball: false, sim: {}, restore: 'none', events: def.events.filter((e) => !LOGIC.has(e.type) && (holds || e.type !== 'hold')) };
}

// ================================================================ AWAKENINGS (pixel cutscenes: the HD scene draws them)
// One hold over the whole length (= AWAKEN_HOLD): the room's hold and the page's picture are the same span. The
// pixel-court shots below are what shows without the HD layer (cineHD off); the scene (scenes3.js) draws the art.
export function awakening3(id, who, o = {}) {
  const A = AWAKEN3[id], card = { ...CARDS3[id], ...(o.style || {}) };
  if (!A) return refuse(`no awakening '${id}'`);
  if (!okP(who)) return refuse('no athlete');
  const S = Seq(A.cine, o, card), P = PAL3[id];
  const total = A.phases.reduce((s, [, d]) => s + d, 0) * S.pace;
  S.add({ type: 'hold', at: 0, dur: total });
  S.add({ type: 'letterbox', at: 0, dur: total, ease: 0.2 });
  S.add({ type: 'focus', on: 'self', at: 0, ease: 0.35, release: false });
  for (const [name, dur] of A.phases) {
    S.phase(name, dur, (t0, d) => {
      S.cue(`awaken.${name}`, t0, { col: card.col });
      if (name === 'return') S.add({ type: 'restoreCamera', at: t0 + d * 0.3, ease: 0.5 });
    });
  }
  // the pixel-court fallback: darkening, the glint, the impact frame, the title (each Style its own beat)
  const ph = (n) => S.phases.find((x) => x.name === n);
  const imp = ph('burst') || ph('impact'), peak = ph('compress') || ph('prepare') || ph('still') || ph('collapse');
  S.add({ type: 'vignette', col: card.dark, alpha: 0.7, at: 0, dur: imp.at + imp.dur });
  S.add({ type: 'dim', around: 'self', alpha: id === 'thief' ? 0.6 : 0.45, r: 60, at: 0, dur: imp.at });
  S.add({ type: 'glint', who: 'self', col: card.eye, len: 20, at: peak.at, dur: peak.dur });
  S.add({ type: 'speedlines', center: 'self', col: card.dark, n: 30, at: peak.at, dur: peak.dur, q: 'medium' });
  S.add({ type: 'impact', frames: id === 'gold' ? ['white', P.black, card.col] : id === 'star' ? ['white', P.core, card.col] : ['white', '#000000', card.col], fd: 0.04, at: imp.at, dur: 0.12 });
  S.add({ type: 'impulse', dy: 6, at: imp.at });
  S.add({ type: 'titleCard', text: card.title, bar: card.col, at: imp.at + 0.08, dur: total - imp.at - 0.08 });
  if (o.pose !== false) S.add(pose('self', id === 'gold' ? 'lowStance' : id === 'thief' ? 'gatherPower' : 'lowStance', 0, Math.max(0.5, peak.at)));
  if (id === 'ace' || id === 'gold') addAll(S, chainEvents('self', id === 'ace' ? ['aceLean', 'crossLR', 'aceBehind'] : ['crossLR', 'btwLegs', 'spin'], ph('dribbles').at, { pace: S.pace }).events);
  const def = S.def({ self: who }, 'self', { kind: 'awakening', style: card, hold: total, cols: o.cols || null });
  return def;
}
// (helper: the vol II-style chain for S.add with several events)
function addAll(S, list) { for (const e of list) S.add(e); }

// ================================================================ ACE: TOO EASY
export function tooEasy(o = {}) {
  const by = o.by, d = o.defender, hoop = o.hoop;
  if (!okP(by)) return refuse('no attacker');
  if (!okP(d) || d === by) return refuse('no defender');
  if (!hoop) return refuse('no hoop');
  const card = { ...CARDS3.ace, title: 'TOO EASY', ...(o.style || {}) }, P = PAL3.ace, S = Seq('ace.tooEasy', o, card), rim = rimOf(hoop);
  S.phase('lock', 0.3, (t) => {
    S.add({ type: 'widen', on: 'self', b: 'def', at: t, ease: 0.3, release: false });
    S.add({ type: 'vignette', col: P.navy, alpha: 0.55, at: t, dur: 3.3 * S.pace });
    S.add({ type: 'dim', around: 'self', alpha: 0.3, r: 70, at: t, dur: 2.6 * S.pace });
    S.add({ type: 'glint', who: 'self', col: P.core, len: 16, at: t + S.P(0.05), dur: S.P(0.25) });
    S.cue('tooEasy.lock', t);
  });
  // seven crossovers, each faster and louder than the last
  const K = [1.05, 1.0, 0.95, 0.92, 0.9, 0.85, 1.0];
  TOO_EASY_SEGMENTS.forEach((sg, i) => {
    const lvl = (i + 1) / 7;
    S.phase(`x${i + 1}`, segmentDur(sg.id) * K[i], (t, dur) => {
      S.add(pose('self', `drib.${sg.id}`, t, dur, { side: sg.side, amp: 0.9 + 0.25 * lvl }));
      S.add(pose('def', 'defShuffle', t + dur * 0.2, dur * 0.9, { side: (i % 2 ? 1 : -1), amp: 0.7 + 0.4 * lvl }));
      S.add({ type: 'motionlines', who: 'self', col: i < 2 ? P.blue : i < 5 ? P.cobalt : P.cyan, n: 3 + i, len: 2.5 + i * 0.8, at: t, dur });
      if (i >= 1) S.add({ type: 'smear', who: 'self', col: i < 4 ? P.blue : P.cyan, parts: i < 4 ? ['ball'] : ['ball', 'hands'], copies: i < 4 ? 1 : 3, at: t, dur });
      if (i >= 3) S.add({ type: 'impulse', dx: i % 2 ? 2 : -2, at: t + dur * 0.5 });
      if (i >= 4) S.add({ type: 'speedlines', center: 'self', col: P.navy, n: 14 + i * 3, at: t, dur, q: 'medium' });
      S.cue('tooEasy.cross', t, { beat: i, level: lvl, afterimage: i >= 3, col: P.blue });
      if (i === 6) {
        S.add({ type: 'impact', frames: ['black', P.cobalt, 'white'], fd: 0.03, at: t + dur * 0.55, dur: 0.1 });
        S.add({ type: 'zoom', on: 'self', k: 2, at: t + dur * 0.55, dur: S.P(1.2) });
        S.cue('tooEasy.compress', t + dur * 0.55, { col: P.cobalt });
      }
    });
  });
  S.phase('takeoff', 0.25, (t, d) => {
    S.add(pose('self', 'gatherBall', t, d));
    S.add({ type: 'focus', on: 'self', at: t, ease: 0.2, release: false });
    S.cue('tooEasy.takeoff', t, { col: P.cobalt });
  });
  S.phase('leap', 0.55, (t, d) => {
    S.add(pose('self', 'leapOverDunk', t, d + S.P(0.25), air(o, { at: rim })));
    S.add(pose('def', 'flinch', t, d + S.P(0.4), { at: 'self' }));
    S.add({ type: 'motionlines', who: 'self', col: P.cyan, n: 11, len: 8, at: t, dur: d });
    S.add({ type: 'smear', who: 'self', col: P.cyan, parts: ['ball', 'hands', 'feet'], copies: 3, at: t, dur: d + S.P(0.25) });
    S.cue('tooEasy.leap', t, { col: P.blue, over: 'def' });
    S.gate('rim', t + d);
  });
  S.phase('slam', 0.25, (t) => {
    S.add({ type: 'impact', frames: ['white', P.navy, P.cobalt], fd: 0.04, at: t, dur: 0.12 });
    S.add({ type: 'impulse', dy: 8, at: t });
    S.cue('tooEasy.slam', t, { col: P.cobalt });
    S.add({ type: 'titleCard', text: card.title, bar: P.cobalt, at: t + S.P(0.1), dur: S.P(0.65) });
  });
  S.phase('after', 0.5, (t, d) => { S.add({ type: 'restoreCamera', at: t + d * 0.4, ease: 0.5 }); });
  return S.def({ self: by, def: d }, 'self', { style: card });
}

// ================================================================ ACE: 100% DRIVE (planning + execution)
// planning: the sim holds the match in its planning state (A07); this only shows it: the court hushed, the route as
// the body's ghost along it, the endpoint lit when it qualifies. Ends when the Style cancels it (commit / timeout).
export function hundredPlan(o = {}) {
  const by = o.by;
  if (!okP(by)) return refuse('no athlete');
  const card = { ...CARDS3.ace, title: '100% DRIVE', ...(o.style || {}) }, P = PAL3.ace, S = Seq('ace.hundredPlan', o, card), maxT = o.maxT ?? 4.3;
  S.phase('open', 0.25, (t) => {
    S.add({ type: 'letterbox', at: t, dur: S.P(maxT + 0.45), ease: 0.2 });
    S.add({ type: 'focus', on: 'self', at: t, ease: 0.35, release: false });
    S.add({ type: 'dim', alpha: 0.35, at: t, dur: S.P(maxT + 0.45) });
    S.add({ type: 'glint', who: 'self', col: P.core, len: 14, at: t, dur: S.P(0.3) });
    S.cue('hundred.plan', t, { col: P.blue });
  });
  S.phase('plan', maxT, (t, d) => {
    S.add({ type: 'routeGhost', who: 'self', route: o.route, ok: o.ok, col: P.blue, okCol: P.core, n: 4, at: t, dur: d });
    if (o.caption !== false) S.add({ type: 'caption', text: o.caption || 'STEER YOUR ROUTE', at: t, dur: d });
  });
  S.phase('close', 0.2);
  return S.def({ self: by }, 'self', { style: card });
}
// execution: the route as a ribbon (A08's cue 'hundred.ribbon'), afterimages, flashes at the sharp turns (their time
// along the route, from its length), the finish when the endpoint qualified, a plain stop when it did not
export function hundredRun(o = {}) {
  const by = o.by, hoop = o.hoop, pts = o.route || [];
  if (!okP(by)) return refuse('no athlete');
  if (pts.length < 2) return refuse('no route');
  const card = { ...CARDS3.ace, title: '100% DRIVE', ...(o.style || {}) }, P = PAL3.ace, S = Seq('ace.hundred', o, card);
  const runDur = o.runDur ?? 2.4, L = pts.reduce((s, q, i) => (i ? s + Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) : 0), 0) || 1;
  S.phase('go', 0.15, (t) => {
    S.add({ type: 'impact', frames: [P.core, P.navy], fd: 0.03, at: t, dur: 0.06, q: 'medium' });
    S.add({ type: 'focus', on: 'self', at: t, ease: 0.25, release: false });
    S.add({ type: 'vignette', col: P.navy, alpha: 0.45, at: t, dur: S.P(runDur + 0.9) });
    S.cue('hundred.go', t, { route: pts, col: P.blue });
  });
  S.phase('run', runDur, (t, d) => {
    S.cue('hundred.ribbon', t, { route: pts, dur: d, col: P.blue });
    S.add({ type: 'motionlines', who: 'self', col: P.cyan, n: 9, len: 7, at: t, dur: d });
    S.add({ type: 'smear', who: 'self', col: P.blue, parts: ['ball', 'feet'], copies: 2, at: t, dur: d });
    // the sharp turns: a white flash and a foot-plant kick where the route bends hard
    let acc = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      const a0 = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x), a1 = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
      const turn = Math.abs(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)));
      if (turn < 0.6) continue;
      const at = t + d * (acc / L);
      S.cue('hundred.turn', at, { x: pts[i].x, y: pts[i].y, turn, col: P.core });
      S.add({ type: 'impulse', dx: Math.sign(Math.sin(a1 - a0)) * 2, at });
    }
    S.gate('arrive', t + d, 0.8);
  });
  if (o.eligible && hoop) {
    const rim = rimOf(hoop);
    S.phase('gather', 0.2, (t, d) => { S.add(pose('self', 'gatherBall', t, d)); S.cue('hundred.gather', t, { col: P.cobalt }); });
    S.phase('dunk', 0.5, (t, d) => {
      S.add(pose('self', 'dunkOneHigh', t, d + S.P(0.15), air(o, { at: rim })));
      S.add({ type: 'zoom', on: 'self', k: 2, at: t, dur: d + S.P(0.2) });
      S.gate('rim', t + d, 0.6);
    });
    S.phase('impact', 0.35, (t) => {
      S.add({ type: 'impact', frames: ['white', P.navy, P.cobalt], fd: 0.04, at: t, dur: 0.12 });
      S.add({ type: 'impulse', dy: 9, at: t });
      S.cue('hundred.slam', t, { col: P.cobalt });
      S.add({ type: 'titleCard', text: card.title, bar: P.cobalt, at: t + S.P(0.08), dur: S.P(0.55) });
    });
  } else S.phase('stop', 0.3, (t, d) => { S.add(pose('self', 'lowStance', t, d)); S.cue('hundred.stop', t); });
  S.phase('restore', 0.3, (t) => S.add({ type: 'restoreCamera', at: t, ease: 0.5 }));
  return S.def({ self: by }, 'self', { style: card, eligible: !!o.eligible });
}
// the unconventional releases, framed (short: the sim shoots; these give the pose, the line and the release flash)
export function missile(o = {}) {
  const by = o.by, hoop = o.hoop;
  if (!okP(by)) return refuse('no shooter');
  if (!hoop) return refuse('no hoop');
  const card = { ...CARDS3.ace, title: 'MISSILE', ...(o.style || {}) }, P = PAL3.ace, S = Seq('ace.missile', o, card);
  S.phase('anticipation', 0.3, (t, d) => {
    S.add(pose('self', 'missileThrow', t, S.P(0.6), air(o, { at: rimOf(hoop), side: o.side })));
    S.add({ type: 'glint', who: 'self', col: P.core, len: 12, at: t, dur: d });
    S.cue('missile.anticipation', t, { col: P.cobalt, toward: rimOf(hoop) });
  });
  S.phase('release', 0.25, (t) => {
    S.add({ type: 'impact', frames: [P.core, P.navy], fd: 0.03, at: t, dur: 0.06, q: 'medium' });
    S.add({ type: 'smear', who: 'self', col: P.cyan, parts: ['ball', 'hands'], copies: 3, at: t - S.P(0.08), dur: S.P(0.2) });
    S.add({ type: 'impulse', dx: -3, at: t });
    S.cue('missile.release', t, { col: P.cobalt });
  });
  S.phase('flight', 0.5, (t) => { S.gate('score', t + S.P(0.5), 0.6); });
  return S.def({ self: by }, 'self', { style: card });
}
export function aceFade(o = {}) {
  const by = o.by, hoop = o.hoop;
  if (!okP(by)) return refuse('no shooter');
  if (!hoop) return refuse('no hoop');
  const card = { ...CARDS3.ace, title: '', ...(o.style || {}) }, P = PAL3.ace, S = Seq('ace.fade', o, card);
  S.phase('crosses', 0.62, (t) => { addAll(S, chainEvents('self', [{ id: 'crossLR', side: 1 }, { id: 'crossRL', side: 1 }], t, { pace: S.pace }).events); S.cue('fade.cross', t, { col: P.blue }); });
  S.phase('dash', 0.2, (t, d) => { S.add({ type: 'motionlines', who: 'self', col: P.blue, n: 7, len: 5, at: t, dur: d }); S.cue('fade.dash', t); });
  S.phase('release', 0.55, (t, d) => {
    S.add(pose('self', 'aceFade', t, S.P(0.75), air(o, { at: rimOf(hoop), side: o.side })));
    S.add({ type: 'smear', who: 'self', col: P.cyan, parts: ['ball', 'hands'], at: t + d * 0.4, dur: d * 0.5 });
    S.cue('fade.release', t + d * 0.6, { col: P.cobalt });
  });
  return S.def({ self: by }, 'self', { style: card });
}

// ================================================================ STAR: METEOR STRIKE, SELF-OOP, STAR DRIVE
export function meteorStrike(o = {}) {
  const by = o.by, hoop = o.hoop;
  if (!okP(by)) return refuse('no dunker');
  if (!hoop) return refuse('no hoop');
  const card = { ...CARDS3.star, title: 'METEOR STRIKE', ...(o.style || {}) }, P = PAL3.star, S = Seq('star.meteor', o, card), rim = rimOf(hoop), board = boardOf(hoop);
  S.phase('windup', 0.3, (t, d) => {
    S.add({ type: 'focus', on: 'self', at: t, ease: 0.25, release: false });
    S.add({ type: 'vignette', col: P.maroon, alpha: 0.55, at: t, dur: S.P(2.3) });
    S.add(pose('self', 'gatherBall', t, d));
    S.cue('meteor.windup', t, { col: P.orange });
  });
  S.phase('throw', 0.25, (t) => { S.add(pose('self', 'backboardThrow', t, S.P(0.4), { at: board, release: 0.55 })); S.cue('meteor.throw', t + S.P(0.12), { col: P.orange, to: board }); S.gate('board', t + S.P(0.25), 0.6); });
  S.phase('board', 0.2, (t) => {
    S.add({ type: 'impact', frames: ['white'], fd: 0.03, at: t, dur: 0.04, q: 'medium' });
    S.add({ type: 'impulse', dy: -3, at: t });
    S.cue('meteor.board', t, { x: board.x, y: board.y, z: board.z, col: P.core });
  });
  S.phase('chase', 0.5, (t, d) => {
    S.add(pose('self', 'skyLaunch', t, S.P(0.12), air(o)));
    S.add(pose('self', 'skyAir', t + S.P(0.1), d, air(o, { reach: 1.1 })));
    S.add({ type: 'motionlines', who: 'self', col: P.orange, n: 11, len: 8, at: t, dur: d });
    S.add({ type: 'speedlines', center: 'self', col: P.maroon, n: 24, at: t, dur: d, q: 'medium' });
    S.add({ type: 'zoom', on: 'self', k: 2, at: t + d * 0.3, dur: S.P(1.0) });
    S.cue('meteor.chase', t, { col: P.red });
    S.gate('catch', t + d, 0.8);
  });
  S.phase('catch', 0.2, (t, d) => { S.add(pose('self', 'airCatch', t, d, air(o, { at: board, two: true, catchAt: 0.2 }))); S.cue('meteor.catch', t, { col: P.core }); });
  S.phase('slam', 0.35, (t, d) => { S.add(pose('self', 'dunkOneHigh', t, d + S.P(0.15), air(o, { at: rim }))); S.add({ type: 'smear', who: 'self', col: P.orange, parts: ['ball', 'hands'], copies: 2, at: t, dur: d }); S.gate('rim', t + d, 0.6); });
  S.phase('impact', 0.45, (t) => {
    S.add({ type: 'impact', frames: ['white', P.core, P.red], fd: 0.04, at: t, dur: 0.12 });
    S.add({ type: 'impulse', dy: 10, at: t });
    S.cue('meteor.impact', t, { col: P.red });
    S.add({ type: 'titleCard', text: card.title, bar: P.red, at: t + S.P(0.08), dur: S.P(0.6) });
  });
  S.phase('restore', 0.3, (t) => S.add({ type: 'restoreCamera', at: t, ease: 0.5 }));
  return S.def({ self: by }, 'self', { style: card });
}
export function selfOop(o = {}) {
  const by = o.by, hoop = o.hoop;
  if (!okP(by)) return refuse('no dunker');
  if (!hoop) return refuse('no hoop');
  const card = { ...CARDS3.star, title: 'SELF-OOP', ...(o.style || {}) }, P = PAL3.star, S = Seq('star.selfOop', o, card), rim = rimOf(hoop), board = boardOf(hoop);
  S.phase('throw', 0.3, (t, d) => {
    S.add({ type: 'widen', on: 'self', b: { x: hoop.x, y: hoop.y }, at: t, ease: 0.35, release: false });
    S.add({ type: 'vignette', col: P.space, alpha: 0.45, at: t, dur: S.P(2.4) });
    S.add(pose('self', 'backboardThrow', t, S.P(0.45), { at: board, release: 0.5 }));
    S.cue('selfOop.throw', t + d * 0.5, { col: P.gold, to: board });
  });
  S.phase('run', 0.7, (t, d) => {
    S.add({ type: 'motionlines', who: 'self', col: P.orange, n: 9, len: 7, at: t, dur: d });
    S.add({ type: 'smear', who: 'self', col: P.orange, parts: ['feet'], at: t, dur: d });
    S.cue('selfOop.run', t, { col: P.red, afterimages: [0.2, 0.45, 0.7] });
    S.add({ type: 'focus', on: 'self', at: t + d * 0.5, ease: 0.3, release: false });
  });
  S.phase('jump', 0.3, (t, d) => {
    S.add(pose('self', 'skyLaunch', t, S.P(0.12), air(o)));
    S.add(pose('self', 'skyAir', t + S.P(0.1), d, air(o)));
    S.add({ type: 'speedlines', center: 'self', col: P.maroon, n: 22, at: t, dur: d, q: 'medium' });
    S.cue('selfOop.jump', t, { col: P.orange });
    S.gate('catch', t + d, 0.8);
  });
  S.phase('catch', 0.15, (t, d) => { S.add(pose('self', 'airCatch', t, d, air(o, { at: board, catchAt: 0.2 }))); S.cue('selfOop.catch', t, { col: P.core }); });
  S.phase('rotate', 0.55, (t, d) => {
    S.add(pose('self', 'dunk360One', t, d + S.P(0.1), air(o, { at: rim, turns: 1 })));
    S.add({ type: 'zoom', on: 'self', k: 2, at: t, dur: d + S.P(0.25) });
    S.add({ type: 'smear', who: 'self', col: P.gold, parts: ['ball', 'hands'], copies: 3, at: t, dur: d });
    S.cue('selfOop.spiral', t, { col: P.orange });
    S.gate('rim', t + d, 0.6);
  });
  S.phase('impact', 0.4, (t) => {
    S.add({ type: 'impact', frames: ['white', P.orange, P.maroon], fd: 0.04, at: t, dur: 0.12 });
    S.add({ type: 'impulse', dy: 9, at: t });
    S.cue('selfOop.impact', t, { col: P.orange });
    S.add({ type: 'titleCard', text: card.title, bar: P.orange, at: t + S.P(0.08), dur: S.P(0.55) });
  });
  S.phase('restore', 0.3, (t) => S.add({ type: 'restoreCamera', at: t, ease: 0.5 }));
  return S.def({ self: by }, 'self', { style: card });
}
export function starDrive(o = {}) {
  const star = o.star, mate = o.mate, hoop = o.hoop, mode = o.mode || 'finish';
  if (!okP(star)) return refuse('no star');
  if (!okP(mate) || mate === star) return refuse('no teammate');
  if (!hoop && mode === 'finish') return refuse('no hoop');
  const card = { ...CARDS3.star, title: 'STAR DRIVE', ...(o.style || {}) }, P = PAL3.star;
  if (mode === 'pass') {
    const S = Seq('star.starDrivePass', o, card);
    S.phase('pass', 0.3, (t, d) => { S.add(pose('star', 'flipPass', t, d, { at: 'mate' })); S.cue('starDrive.pass', t + d * 0.4, { col: P.orange, to: 'mate' }); S.add({ type: 'widen', on: 'star', b: 'mate', at: t, ease: 0.4, dur: S.P(0.7) }); });
    S.phase('advance', 0.4, (t, d) => { S.add({ type: 'motionlines', who: ['star', 'mate'], col: P.orange, n: 6, len: 5, at: t, dur: d }); S.cue('starDrive.parallel', t, { cols: [P.red, P.gold] }); });
    return S.def({ star, mate }, 'star', { style: card, mode });
  }
  const S = Seq('star.starDrive', o, card), rim = rimOf(hoop);
  S.phase('return', 0.3, (t, d) => {
    S.add({ type: 'widen', on: 'star', b: 'mate', at: t, ease: 0.3, release: false });
    S.add(pose('mate', 'flipPass', t, d, { at: 'star' }));
    S.cue('starDrive.return', t + d * 0.4, { col: P.core, from: 'mate', to: 'star' });
    S.gate('catch', t + d, 0.8);
  });
  S.phase('catch', 0.2, (t, d) => { S.add({ type: 'focus', on: 'star', at: t, ease: 0.25, release: false }); S.add(pose('star', 'airCatch', t, d, air(o, { at: rim, catchAt: 0.2 }))); S.cue('starDrive.catch', t, { col: P.gold }); });
  S.phase('underLeg', 0.65, (t, d) => {
    S.add(pose('star', 'underLegDunk', t, d + S.P(0.1), air(o, { at: rim })));
    S.add({ type: 'zoom', on: 'star', k: 2, at: t + d * 0.2, dur: d });
    S.add({ type: 'smear', who: 'star', col: P.gold, parts: ['ball'], copies: 3, at: t, dur: d });
    S.cue('starDrive.underLeg', t, { col: P.orange });
    S.gate('rim', t + d, 0.6);
  });
  S.phase('impact', 0.4, (t) => {
    S.add({ type: 'impact', frames: ['white', P.gold, P.red], fd: 0.04, at: t, dur: 0.12 });
    S.add({ type: 'impulse', dy: 8, at: t });
    S.cue('starDrive.impact', t, { col: P.red });
    S.add({ type: 'titleCard', text: card.title, bar: P.red, at: t + S.P(0.08), dur: S.P(0.5) });
  });
  S.phase('restore', 0.3, (t) => S.add({ type: 'restoreCamera', at: t, ease: 0.5 }));
  return S.def({ star, mate }, 'star', { style: card, mode });
}

// ================================================================ PHANTOM x STAR: the chemical reaction
// Phantom framed (cyan), Star composed (red), the pass, the cyan and the red meet (two colours twisted, never blended:
// the cue carries both), the meteor finish, two shockwaves at different speeds. No hold (the sim runs it; pace 1.7..2
// stretches it toward the reference's ~7 s).
export function reaction3(o = {}) {
  const ph = o.phantom, st = o.star, hoop = o.hoop;
  if (!okP(ph) || !okP(st) || ph === st) return refuse('needs both players');
  if (!hoop) return refuse('no hoop');
  const C = PAL3.phantom, R = PAL3.star, card = { id: 'reaction', title: 'CHEMICAL REACTION', col: R.red, dark: '#000000', ...(o.style || {}) };
  const S = Seq('phantomxstar.reaction', { fxPrefix: 'reaction', ...o }, card), rim = rimOf(hoop);
  S.phase('phantom', 0.45, (t, d) => {
    S.add({ type: 'focus', on: 'phantom', at: t, ease: 0.25, release: false });
    S.add({ type: 'vignette', col: C.dark, alpha: 0.6, at: t, dur: d });
    S.add({ type: 'glint', who: 'phantom', col: C.core, len: 16, at: t + d * 0.2, dur: d * 0.6 });
    S.add(pose('phantom', 'lowStance', t, d));
    S.cue('reaction.phantom', t, { col: C.col });
  });
  S.phase('star', 0.45, (t, d) => {
    S.add({ type: 'focus', on: 'star', at: t, ease: 0.15, release: false });
    S.add({ type: 'vignette', col: R.maroon, alpha: 0.6, at: t, dur: d });
    S.add({ type: 'motionlines', who: 'star', col: R.orange, n: 9, len: 7, at: t, dur: S.P(1.25) });
    S.cue('reaction.star', t, { col: R.red });
  });
  S.phase('pass', 0.55, (t, d) => {
    S.add({ type: 'widen', on: 'phantom', b: 'star', at: t, ease: 0.3, release: false });
    S.add(pose('phantom', 'flipPass', t, S.P(0.35), { at: 'star' }));
    S.cue('reaction.pass', t + S.P(0.12), { col: C.col, rings: true, from: 'phantom', to: 'star' });
    S.gate('catch', t + d, 1.0);
  });
  S.phase('meet', 0.25, (t, d) => {
    S.add({ type: 'focus', on: 'star', at: t, ease: 0.2, release: false });
    S.add(pose('star', 'airCatch', t, d, air(o, { at: rim, catchAt: 0.1 })));
    S.add({ type: 'impact', frames: ['white'], fd: 0.04, at: t, dur: 0.05 });
    S.cue('reaction.meet', t, { cols: [C.col, R.red], twist: true });
  });
  S.phase('finish', 0.55, (t, d) => {
    S.add(pose('star', 'dunkOneHigh', t, d + S.P(0.15), air(o, { at: rim })));
    S.add({ type: 'zoom', on: 'star', k: 2, at: t, dur: d + S.P(0.2) });
    S.add({ type: 'smear', who: 'star', col: R.orange, parts: ['ball', 'hands'], copies: 2, at: t, dur: d });
    S.gate('rim', t + d, 0.6);
  });
  S.phase('shock', 0.45, (t) => {
    S.add({ type: 'impact', frames: ['white', C.col, R.red], fd: 0.04, at: t, dur: 0.12 });
    S.add({ type: 'impulse', dy: 10, at: t });
    S.cue('reaction.shock', t, { cols: [C.col, R.red], speeds: [1, 0.6] });
    S.add({ type: 'titleCard', text: card.title, bar: R.red, at: t + S.P(0.08), dur: S.P(0.6) });
  });
  S.phase('after', 0.5, (t, d) => { S.cue('reaction.after', t, { cols: [C.col, R.orange] }); S.add({ type: 'restoreCamera', at: t + d * 0.4, ease: 0.5 }); });
  return S.def({ phantom: ph, star: st }, 'phantom', { style: card });
}

// ================================================================ GOLD: I'M BETTER, GOLDEN EYE
export function imBetter(o = {}) {
  const by = o.by, hoop = o.hoop, ds = [...new Set((o.defenders || []).filter((d) => okP(d) && d !== by))].slice(0, 4);
  if (!okP(by)) return refuse('no attacker');
  if (!ds.length) return refuse('no defender in front');
  if (!hoop) return refuse('no hoop');
  const card = { ...CARDS3.gold, title: "I'M BETTER", ...(o.style || {}) }, P = PAL3.gold, S = Seq('gold.imBetter', o, card), rim = rimOf(hoop);
  const cast = { self: by }; ds.forEach((d, i) => { cast[`d${i}`] = d; });
  S.phase('challenge', 0.45, (t, d) => {
    S.add({ type: 'widen', on: 'self', b: 'd0', at: t, ease: 0.3, release: false });
    S.add({ type: 'vignette', col: P.black, alpha: 0.65, at: t, dur: S.P(2.9) });
    S.add({ type: 'dim', around: 'self', alpha: 0.4, r: 70, at: t, dur: S.P(2.4) });
    S.add({ type: 'glint', who: 'self', col: P.yellow, len: 22, at: t + S.P(0.08), dur: S.P(0.3) });
    S.add(pose('self', 'lowStance', t, d));
    S.cue('imBetter.challenge', t, { col: P.gold });
  });
  S.phase('deception', 0.45, (t, d) => {
    S.add(pose('self', 'drib.crossLR', t, d, { side: 1, amp: 1.1 }));
    S.add(pose('d0', 'defShuffle', t + d * 0.25, d, { side: -1, amp: 1.1 }));
    S.add({ type: 'motionlines', who: 'self', col: P.gold, n: 6, len: 5, at: t + d * 0.4, dur: d * 0.6 });
    S.cue('imBetter.falseSilhouette', t + d * 0.3, { col: P.black, dx: -2.5 });
  });
  S.phase('control', 0.85, (t, d) => {
    const segs = [{ id: 'btwLegs', side: 1 }, { id: 'spin', side: -1 }, { id: 'crossRL', side: 1 }], sum = segs.reduce((s, x) => s + segmentDur(x.id), 0);
    addAll(S, chainEvents('self', segs.map((x) => ({ ...x, dur: segmentDur(x.id) * (d / S.pace) / sum })), t, { pace: S.pace }).events);
    S.add({ type: 'focus', on: 'self', at: t, ease: 0.2, release: false });
    S.add({ type: 'smear', who: 'self', col: P.gold, parts: ['ball', 'hands'], copies: 2, at: t, dur: d });
    // the defenders fall at synchronized beats (the sim decided who is eligible: the list it passed)
    ds.forEach((_, j) => { const bt = t + d * (0.2 + 0.6 * (j / Math.max(1, ds.length - 1 || 1))); S.add(pose(`d${j}`, 'ankleBroken', bt, S.P(1.2), { at: 'self' })); S.cue('imBetter.beat', bt, { col: P.gold, victim: `d${j}`, beat: j }); });
    S.cue('imBetter.ribbons', t, { col: P.yellow, dur: d });
  });
  S.phase('gather', 0.3, (t, d) => { S.add(pose('self', 'gatherBall', t, d)); S.add({ type: 'impulse', dy: 3, at: t + d * 0.6 }); S.cue('imBetter.plant', t + d * 0.6, { col: P.gold }); });
  S.phase('reverse', 0.6, (t, d) => {
    S.add(pose('self', 'reverseDunk', t, d + S.P(0.15), air(o, { at: rim })));
    S.add({ type: 'zoom', on: 'self', k: 2, at: t + d * 0.2, dur: d });
    S.add({ type: 'smear', who: 'self', col: P.yellow, parts: ['ball', 'hands'], copies: 3, at: t, dur: d });
    S.cue('imBetter.reverse', t, { col: P.yellow });
    S.gate('rim', t + d, 0.7);
  });
  S.phase('destruction', 0.5, (t) => {
    S.add({ type: 'impact', frames: ['white', P.cream, P.black], fd: 0.04, at: t, dur: 0.12 });
    S.add({ type: 'impulse', dy: 10, at: t });
    S.cue('imBetter.destruction', t, { col: P.gold });
    S.add({ type: 'titleCard', text: card.title, bar: P.gold, at: t + S.P(0.08), dur: S.P(0.62) });
  });
  S.phase('restore', 0.3, (t) => S.add({ type: 'restoreCamera', at: t, ease: 0.5 }));
  return S.def(cast, 'self', { style: card, defenders: ds.map((d) => d.name) });
}
export function goldenEye(o = {}) {
  const by = o.by;
  if (!okP(by)) return refuse('no athlete');
  const card = { ...CARDS3.gold, title: '', ...(o.style || {}) }, P = PAL3.gold, S = Seq('gold.goldenEye', o, card), at = o.at || null;
  S.phase('glint', 0.15, (t, d) => { S.add({ type: 'glint', who: 'self', col: P.yellow, len: 18, at: t, dur: d + S.P(0.1) }); S.cue('goldenEye.glint', t, { col: P.gold }); });
  S.phase('lunge', 0.3, (t, d) => { S.add(pose('self', 'lungeSnatch', t, S.P(0.45), { at })); S.add({ type: 'motionlines', who: 'self', col: P.gold, n: 6, len: 5, at: t, dur: d }); S.gate('snatch', t + d, 0.5); });
  S.phase('snatch', 0.15, (t) => { S.cue('goldenEye.snatch', t, { col: P.cream }); S.add({ type: 'impulse', dx: 2, at: t }); });
  S.phase('settle', 0.2);
  return S.def({ self: by }, 'self', { style: card });
}

// ================================================================ THIEF: IT'S MINE
export function itsMine(o = {}) {
  const by = o.by, v = o.victim;
  if (!okP(by)) return refuse('no thief');
  if (!okP(v) || v === by) return refuse('no victim');
  const card = { ...CARDS3.thief, title: "IT'S MINE", ...(o.style || {}) }, P = PAL3.thief, S = Seq('thief.itsMine', o, card);
  S.phase('observation', 0.35, (t, d) => {
    S.add({ type: 'widen', on: 'self', b: 'victim', at: t, ease: 0.25, release: false });
    S.add({ type: 'vignette', col: P.black, alpha: 0.55, at: t, dur: d });
    S.add({ type: 'glint', who: 'self', col: P.pale, len: 16, at: t, dur: d });
    S.cue('itsMine.motif', t, { col: o.moveCol || P.violet, on: 'victim' });              // the victim's move, as its colour
  });
  S.phase('blackout', 0.35, (t, d) => {
    S.add({ type: 'vignette', col: '#000000', alpha: 0.9, bands: 8, inner: 0.25, at: t, dur: d + S.P(0.3) });
    S.add({ type: 'dim', around: 'victim', alpha: 0.75, r: 46, at: t, dur: d + S.P(0.3) });
    S.add({ type: 'glint', who: 'victim', col: P.pale, len: 10, z: 3.2, at: t + d * 0.2, dur: d * 0.8 });   // the ball, lit
    S.cue('itsMine.silhouette', t, { col: P.pale, victim: 'victim' });
  });
  S.phase('appearance', 0.3, (t, d) => {
    S.add({ type: 'focus', on: 'victim', at: t, ease: 0.12, release: false });
    S.add({ type: 'impact', frames: ['white', P.black], fd: 0.03, at: t + d * 0.6, dur: 0.06 });
    S.add({ type: 'motionlines', who: 'self', col: P.violet, n: 8, len: 6, at: t, dur: d });
    S.add(pose('self', 'lungeSnatch', t + d * 0.5, S.P(0.4), { at: 'victim' }));
    S.cue('itsMine.appear', t, { col: P.violet, from: 'self', to: 'victim' });
    S.gate('theft', t + d, 0.6);
  });
  S.phase('theft', 0.35, (t, d) => {
    S.add(pose('victim', 'pulled', t, d + S.P(0.2), { at: 'self' }));
    S.add({ type: 'impulse', dx: 3, at: t });
    S.cue('itsMine.theft', t, { col: P.pale, victim: 'victim' });
  });
  S.phase('reveal', 0.55, (t, d) => {
    S.add({ type: 'restoreCamera', at: t + d * 0.3, ease: 0.45 });
    S.add({ type: 'titleCard', text: card.title, bar: P.violet, at: t, dur: S.P(0.5) });
    S.cue('itsMine.reveal', t, { col: P.violet });
  });
  return S.def({ self: by, victim: v }, 'self', { style: card });
}

// ================================================================ cineSync: driving them from sim events
// const sync = cineSync(director)
//   sync.play(key, def)              start (def built with startAt for a joiner); replaces a running one with that key
//   sync.open(key, gate)             the sim's moment arrived (board / catch / rim / theft ...)
//   sync.phase(key, name, into = 0)  jump forward to a phase (a missed event; never back)
//   sync.cancel(key, why)            the sim cancelled the move: the picture stops at once
//   sync.get(key)  sync.keys()  sync.clear()
// Keys are the sim's transaction / event ids, so a delayed snapshot that repeats an event cannot start it twice.
export function cineSync(D) {
  const live = new Map(), seen = new Set();
  const get = (k) => { const tl = live.get(k); if (tl && tl.ended) { live.delete(k); return null; } return tl || null; };
  return {
    play(key, def) {
      if (!D || !def || def.ok === false) return def || null;
      if (seen.has(key) && !get(key)) return null;            // already shown and done: a repeated start is ignored
      get(key)?.cancel('replaced');
      const tl = D.play(def);
      if (tl && tl.ok !== false) { live.set(key, tl); seen.add(key); if (seen.size > 256) seen.delete(seen.values().next().value); }
      return tl;
    },
    open: (key, gate) => !!get(key)?.open(gate),
    phase(key, name, into = 0) { const tl = get(key); if (!tl) return false; const a = phaseStart(tl.def, name); return a != null && tl.seek(a + into); },
    cancel(key, why = 'sim cancel') { const tl = get(key); if (!tl) return false; tl.cancel(why); live.delete(key); return true; },
    get, keys: () => [...live.keys()].filter((k) => get(k)),
    clear(why = 'clear') { for (const k of [...live.keys()]) get(k)?.cancel(why); live.clear(); },
  };
}
// seconds since the sim started a move, from its start tick (a joiner: start the picture there)
export const elapsedOf = (startTick, nowTick, hz = 60) => Math.max(0, (nowTick - startTick) / hz);

export const TEMPLATES3 = Object.freeze({ tooEasy, hundredPlan, hundredRun, missile, aceFade, meteorStrike, selfOop, starDrive, reaction3, imBetter, goldenEye, itsMine });
void pointOf;
