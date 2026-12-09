// anim/timeline.js - structured cinematic timelines on SIM time, for several participants (Agent 09, directive 08
// s.4.6). The volume II companion of cine.js (which stays: real-time, one at a time, for the four first Styles).
//
//   const D = directorFor(layer.hooks, { world, engine: layer.engine, getMatch, reserve })   // one per hooks object
//   const tl = D.play(def)          -> the running timeline, or { ok: false, why } (refused: busy, no cast...)
//   tl.skip()  tl.cancel(why)  tl.simT  tl.T  tl.results  tl.calls  tl.ended  tl.why
//
// THE RULE: the sim decides, the timeline presents. A timeline never scores, never moves the ball and never rolls an
// outcome. Its LOGIC events only call the def's `sim` callbacks (the Style's sim code) at fixed sim times:
//   commit   resolve   score   ask {fn, args}   ball {from, to, kind}       (each called once; score at most once)
//   path {who, to, via, ease, face}   place {who, to}                        (body displacement through the mover)
// Logic runs on sim seconds (headless tests, any quality, skipped or not: the same calls at the same sim times).
// PRESENTATION events run on the presentation clock T and only on a page (director.present):
//   hold {at, dur}     the page freezes the sim for dur REAL seconds and plays the cutscene inside it (skippable;
//                      faster at low quality / reduced motion). Headless, a hold takes no time at all.
//   the cine.js shots  dim mono flood black flash letterbox panel title subtitle silhouettes speedlines draw focus
//                      punch impulse whip pose react call (same params as cine.js; `who`/`on` may name a role)
//   kit (present.js)   zoom {on, k: 2|3} widen {a, b} restoreCamera {ease} elevate {who, h, pose} impact {frames}
//                      vignette {col, alpha} motionlines {who, col, n} manga {panels} caption {text} titleCard
//                      {text, sub, bar} ballArc {from, to, h, col}
//   hooks              fx {name, who, ...} -> director.fx(name, payload)   sfx {name, ...} -> director.sfx(name, payload)
//                      (A08's fx/ and the Style's sfx: injected, never imported here)
// Authored time `at` is one axis for both; a hold occupies [at, at + dur) of it and zero sim time, so a logic event
// at authored time X fires at sim time X - (hold time before X). Paths move on sim time (they stand still in a hold).
// Every shot may carry `q: 'medium' | 'high'` (dropped below that quality) and `if(tl)` (checked when it starts:
// presentation that depends on the sim's answer, e.g. `if: (tl) => tl.results.resolve?.made`).
//
// def = {
//   name, cast: { role: athlete | null, ... }, lead: 'self' (the initiator's role), ball: true (the reservation
//   holds the ball), prio, dur (authored; default the last event's end), restore: 'stay' | 'origin',
//   minSep: 2.6 (ft between participants' spots), margin: 1.5 (ft inside the court lines),
//   sim: { commit(info), resolve(info), score(info), ball(info), cancel(info), restore(p, info), [ask fn](info, args) },
//   valid(tl) -> false cancels, events: [ ... ], onEnd({ why, cancelled, skipped, results }), onStart(tl)
// }
// Participants: all cast members are reserved together at play() (director.reserve, A03's play/reserve.js shape
// reserve({ by, who, ball, kind, prio }) -> R { release(why) } | { ok: false, why }; a small local registry when none
// is injected) and released on every exit. Exits: the end, cancel(why), the match changing, a participant leaving
// the world, valid() false, an error in a callback. On exit: the poses it started end, the camera is released,
// sim.cancel(info) if it committed but never resolved, every participant is put on a safe in-court spot apart from
// the others (only if needed) and handed to sim.restore(p, info), then the reservation is released, onEnd once.
//
// Volume III (directive 10, A09; docs/anime/anim.md s.13): timelines the SIM drives.
//   def.presentation: true   a picture of what the sim does, nothing more: its logic events (commit, resolve, score,
//                            ask, ball, path, place) are dropped, it reserves nobody, calls no sim callback and never
//                            moves a body (not even at the end). Safe on any director, the room's included.
//   def.startAt (s)          start mid-way (a late joiner, a missed start): everything before is skipped, one-shot
//                            cues (fx, sfx, impact, flash, black, impulse, whip, call) in the past never fire
//   tl.seek(t)               jump forward to authored time t (never back); presentation timelines only
//   def.gates: [{ name, at, max }]   the timeline waits at authored time `at` until the sim says so: tl.open(name)
//                            (it jumps forward to `at` if it was behind, or goes on if it was waiting); after `max`
//                            s of waiting (default 1.5) it goes on by itself. So the picture follows the sim's
//                            moments (a backboard contact, a catch) instead of guessing them.
import { COURT } from '../../config.js';
import { pose } from './pose.js';
import * as react from './react.js';
import { focus, widen, release, impulse, whip, punch, punchOff } from './camera.js';
import { clamp, smooth, easeIn, easeOut, fxSettings } from './util.js';
import './poses2.js';

export const BOUNDS = Object.freeze({ x0: COURT.x, x1: COURT.x + COURT.w, y0: COURT.y, y1: COURT.y + COURT.h });
const LOGIC = new Set(['commit', 'resolve', 'score', 'ask', 'ball', 'path', 'place']);
const ONCE = new Set(['commit', 'resolve', 'score']);
const EASE = { linear: (u) => u, smooth, in: easeIn, out: easeOut, inOut: smooth };
const QRANK = { low: 0, medium: 1, high: 2 };
const report = (e, where) => { try { (globalThis.__reportError || console.error)(e, where || 'anim.timeline'); } catch { /* (fine) */ } };

// ---------------------------------------------------------------- safe spots (pure)
// pt clamped inside the court (margin ft) and pushed out to minSep from every point of `avoid`. Deterministic.
export function safeSpot(pt, { avoid = [], minSep = 2.6, margin = 1.5, bounds = BOUNDS } = {}) {
  const b = bounds, cx = (v) => clamp(v, b.x0 + margin, b.x1 - margin), cy = (v) => clamp(v, b.y0 + margin, b.y1 - margin);
  let x = cx(pt.x), y = cy(pt.y);
  for (let it = 0; it < 10; it++) {
    let moved = false;
    for (let i = 0; i < avoid.length; i++) {
      const q = avoid[i]; if (!q) continue;
      const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy);
      if (d >= minSep - 1e-6) continue;
      let ux, uy;
      if (d < 1e-6) { ux = 0; uy = y < (b.y0 + b.y1) / 2 ? 1 : -1; } else { ux = dx / d; uy = dy / d; }
      x = cx(q.x + ux * minSep); y = cy(q.y + uy * minSep); moved = true;
      // pinned against a line: slide along it instead
      if (Math.hypot(x - q.x, y - q.y) < minSep - 1e-6) { const s = i % 2 ? 1 : -1; x = cx(q.x - uy * s * minSep); y = cy(q.y + ux * s * minSep); }
    }
    if (!moved) break;
  }
  return { x, y };
}
// several spots at once, each apart from the ones before it (and from opts.avoid)
export function safeSpots(points, opts = {}) {
  const out = [], avoid = [...(opts.avoid || [])];
  for (const p of points) { const s = safeSpot(p, { ...opts, avoid }); out.push(s); avoid.push(s); }
  return out;
}

// ---------------------------------------------------------------- the default mover (when none is injected)
// engine.blink when there is a core engine (collides, carries feet, joints and a held ball), else a plain shift
function shiftAll(o, dx, dy, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 2) return;
  if (Number.isFinite(o.x) && Number.isFinite(o.y)) { o.x += dx; o.y += dy; return; }
  for (const k of Object.keys(o)) shiftAll(o[k], dx, dy, depth + 1);
}
export function moveBody(p, x, y, o = {}, engine = null) {
  if (engine?.blink) return engine.blink(p, x, y, { face: o.face, vel: o.vel, stop: !o.vel, margin: o.margin ?? 0.5 });
  const dx = x - p.pos.x, dy = y - p.pos.y;
  p.pos.x = x; p.pos.y = y;
  for (const f of p.feet || []) { f.x += dx; f.y += dy; }
  if (p.ball) { p.ball.x += dx; p.ball.y += dy; }       // (the held ball goes with its holder: no change of hands)
  if (p.J) shiftAll(p.J, dx, dy);
  if (p.vel) { if (o.vel) { p.vel.x = o.vel.x; p.vel.y = o.vel.y; } else { p.vel.x = 0; p.vel.y = 0; } }
  if (o.face != null) { p.facing = o.face; p.bodyFacing = o.face; }
  return { ok: true, x: p.pos.x, y: p.pos.y };
}

// ---------------------------------------------------------------- the local reservation registry (fallback)
const LOCAL = new Map(); let LOCAL_BALL = null;
function localReserve({ who, ball, kind }) {
  for (const p of who) if (LOCAL.has(p)) return { ok: false, why: `busy: ${p.name || '?'} is in ${LOCAL.get(p).kind}` };
  if (ball && LOCAL_BALL) return { ok: false, why: `ball busy: ${LOCAL_BALL.kind}` };
  const R = { ok: true, kind, who: [...who], ball: !!ball, live: true,
    release() { if (!R.live) return; R.live = false; for (const p of R.who) if (LOCAL.get(p) === R) LOCAL.delete(p); if (LOCAL_BALL === R) LOCAL_BALL = null; } };
  for (const p of who) LOCAL.set(p, R);
  if (ball) LOCAL_BALL = R;
  return R;
}
export const localReservations = () => ({ athletes: LOCAL.size, ball: !!LOCAL_BALL });

// ---------------------------------------------------------------- the director
const DIRS = new WeakMap();
// one director per hooks object (the page's anime.hooks is the layer's hooks: the Styles and anim share it)
export function directorFor(hooks, opts = {}) {
  if (!hooks) return createDirector(opts);
  let D = DIRS.get(hooks);
  if (!D) { D = createDirector({ ...opts, hooks }); DIRS.set(hooks, D); } else D.configure(opts);
  return D;
}

export function createDirector(opts = {}) {
  const D = {
    present: false, world: null, getMatch: null, engine: null, reserve: null, move: null, fx: null, sfx: null,
    settings: null,                 // () => { quality, reducedMotion, reducedFlash } (default: localStorage anime.fx)
    list: [], realDt: 1 / 60, hooks: opts.hooks || null,
  };
  D.configure = (patch = {}) => { for (const k of Object.keys(patch)) if (k !== 'hooks' && patch[k] !== undefined) D[k] = patch[k]; return D; };
  D.configure(opts);
  D.fxs = () => { const s = D.settings ? D.settings() : fxSettings(); return { quality: s.quality || 'high', reducedMotion: !!s.reducedMotion, reducedFlash: !!s.reducedFlash }; };
  D.play = (def) => playTimeline(D, def);
  D.step = (realDt, sdt) => {
    if (realDt != null) D.realDt = realDt;
    for (const tl of [...D.list]) stepTl(tl, D.realDt, sdt);
  };
  D.holding = () => D.list.find((tl) => isHolding(tl)) || null;
  // the real seconds left of the hold playing now (0 if none): the page's layer.pausedLeft (request 14 s.17)
  D.holdLeft = () => {
    const tl = D.holding(); if (!tl) return 0;
    const h = tl.holds.find((x) => !x.done && x.simAt <= tl.simT + 1e-9);
    return h ? Math.max(0, h.dur - h.played) / holdRate(tl) : 0;
  };
  D.skipHolding = () => { for (const tl of D.list) if (isHolding(tl)) tl.skip(); };
  D.cancelAll = (why = 'stop') => { for (const tl of [...D.list]) tl.cancel(why); };
  D.freezeHook = (dt) => { D.realDt = dt; return D.holding() ? 0 : 1; };
  D.inputsHook = (world, sdt) => D.step(D.realDt, sdt);
  if (D.hooks) { D.hooks.freeze?.push(D.freezeHook); D.hooks.inputs?.push(D.inputsHook); }
  D.dispose = () => {
    D.cancelAll('dispose');
    if (D.hooks) for (const [k, f] of [['freeze', D.freezeHook], ['inputs', D.inputsHook]]) { const i = D.hooks[k]?.indexOf(f) ?? -1; if (i >= 0) D.hooks[k].splice(i, 1); }
    if (D.hooks && DIRS.get(D.hooks) === D) DIRS.delete(D.hooks);
  };
  return D;
}

// ---------------------------------------------------------------- building a timeline
function refuse(why) { return { ok: false, why }; }

function playTimeline(D, def) {
  if (!def || def.ok === false) return def || refuse('no def');
  const cast = {};
  for (const [k, v] of Object.entries(def.cast || {})) if (v && v.pos) cast[k] = v;
  const members = [...new Set(Object.values(cast))];
  const leadRole = def.lead || 'self', lead = cast[leadRole] || members[0] || null;
  if (!members.length) return refuse('no cast');
  if (D.world?.athletes) for (const p of members) if (!D.world.athletes.includes(p)) return refuse(`not in the world: ${p.name || '?'}`);
  const presOnly = !!def.presentation;
  // reserve everyone together (a presentation timeline reserves nobody: the sim already did)
  const req = { by: lead, who: members, ball: !!def.ball, kind: def.name || 'timeline', prio: def.prio || 0 };
  let R;
  if (presOnly) R = { ok: true, release() {} };
  else {
    try { R = D.reserve ? D.reserve(req) : localReserve(req); } catch (e) { report(e, 'anim.timeline.reserve'); return refuse('reserve threw'); }
    if (!R || R.ok === false) return refuse(R?.why || 'refused');
  }

  const tl = {
    ok: true, name: def.name || 'timeline', def, D, cast, members, lead, leadRole, R,
    simT: 0, T: 0, ended: false, why: null, cancelled: false, skipped: false, present: !!D.present,
    holds: [], logic: [], pres: [], li: 0, results: {}, calls: [], errors: [], fired: new Set(),
    paths: new Map(), vel: new Map(), origin: new Map(), poses: [], camFocus: false, punched: false,
    match: D.getMatch ? D.getMatch() : null, fx: D.fxs(), view: null, presOnly, gates: [],
  };
  for (const p of members) tl.origin.set(p, { x: p.pos.x, y: p.pos.y, facing: p.facing });
  // events: holds, logic, presentation
  const evs = (def.events || []).filter((e) => !presOnly || !LOGIC.has(e.type)).map((e, i) => ({ ...e, at: e.at || 0, i }));
  for (const e of evs) if (e.type === 'hold') tl.holds.push({ at: e.at, dur: Math.max(0, e.dur || 0), played: 0, done: false });
  tl.holds.sort((a, b) => a.at - b.at);
  tl.simAt = (at) => { let s = at; for (const h of tl.holds) { if (h.at >= at) break; s -= Math.min(h.dur, at - h.at); } return s; };
  for (const h of tl.holds) h.simAt = tl.simAt(h.at);
  let end = 0;
  for (const e of evs) {
    if (e.type === 'hold') { end = Math.max(end, e.at + e.dur); continue; }
    const r = resolveRoles(tl, e);
    if (LOGIC.has(e.type)) { r.simAt = tl.simAt(e.at); if (e.type === 'path') r.simEnd = tl.simAt(e.at + (e.dur || 0)); tl.logic.push(r); end = Math.max(end, e.at + (e.type === 'path' ? e.dur || 0 : 0)); }
    else { r.dur = e.dur; r.started = false; r.ended = false; r.off = false; tl.pres.push(r); end = Math.max(end, e.at + (e.dur || 0)); }
  }
  tl.dur = def.dur ?? end;
  tl.simDur = tl.simAt(tl.dur);
  for (const g of def.gates || []) tl.gates.push({ name: g.name, at: g.at || 0, simAt: tl.simAt(g.at || 0), max: g.max ?? 1.5, wait: 0, open: false, timedOut: false });
  tl.gates.sort((a, b) => a.simAt - b.simAt);
  for (const s of tl.pres) if (s.dur == null) s.dur = tl.dur - s.at;
  tl.logic.sort((a, b) => a.simAt - b.simAt || a.at - b.at || a.i - b.i);
  tl.view = { t: 0, fx: tl.fx, who: lead, shots: tl.pres, tl };

  tl.skip = () => { if (tl.ended || tl.skipped) return; tl.skipped = true; stopPresentation(tl, false); for (const h of tl.holds) if (h.simAt <= tl.simT) h.done = true; };
  tl.cancel = (why = 'cancel') => finish(tl, why, true);
  tl.seek = (at) => seekTl(tl, at);
  tl.open = (name) => openGate(tl, name);
  tl.waiting = () => { const g = nextGate(tl); return g && tl.simT >= g.simAt - 1e-9 ? g.name : null; };
  tl.sync = () => ({ name: tl.name, simT: tl.simT, cast: Object.fromEntries(Object.entries(cast).map(([k, p]) => [k, p.name])), fired: [...tl.fired] });
  D.list.push(tl);
  try { def.onStart?.(tl); } catch (e) { report(e); }
  if (presOnly && def.startAt > 0) seekTl(tl, def.startAt);
  stepTl(tl, 0, 0);                      // events at 0 fire now (commit at activation)
  return tl;
}
// ---------------------------------------------------------------- vol III: seek and gates (presentation timelines)
const ONE_SHOT = new Set(['fx', 'sfx', 'impact', 'flash', 'black', 'impulse', 'whip', 'call', 'punch']);
function seekTl(tl, at) {
  if (tl.ended || !tl.presOnly) return false;
  const target = tl.simAt(at);
  if (!(target > tl.simT + 1e-9)) return false;
  tl.simT = Math.min(target, tl.simDur);
  for (const h of tl.holds) if (h.simAt < tl.simT - 1e-9) { h.done = true; h.played = h.dur; }
  for (const g of tl.gates) if (g.simAt <= tl.simT + 1e-9) g.open = true;
  let T = tl.simT;
  for (const h of tl.holds) if (h.simAt <= tl.simT + 1e-9) T += h.done ? h.dur : h.played;
  tl.T = T; if (tl.view) tl.view.t = T;
  for (const s of tl.pres) {
    if (s.started) continue;
    if (s.at + (s.dur || 0) <= T + 1e-9 || (ONE_SHOT.has(s.type) && s.at < T - 1e-9)) { s.started = true; s.ended = true; s.off = true; }
  }
  tl.seeked = (tl.seeked || 0) + 1;
  return true;
}
function nextGate(tl) { for (const g of tl.gates) if (!g.open) return g; return null; }
function openGate(tl, name) {
  const g = tl.gates.find((x) => x.name === name && !x.open);
  if (!g) return false;
  if (tl.simT < g.simAt - 1e-9) seekTl(tl, g.at);
  g.open = true;
  return true;
}

// role names -> athletes in an event's athlete fields (strings that name a cast role)
const ROLE_FIELDS = ['who', 'on', 'around', 'center', 'b', 'from', 'to', 'of', 'toward', 'face'];
function roleOf(tl, v) {
  if (typeof v === 'string' && tl.cast[v]) return tl.cast[v];
  if (Array.isArray(v)) return v.map((x) => roleOf(tl, x)).filter(Boolean);
  return v;
}
function resolveRoles(tl, e) {
  const r = { ...e };
  for (const k of ROLE_FIELDS) if (k in r) r[k] = roleOf(tl, r[k]);
  if (r.opts) { r.opts = { ...r.opts }; for (const k of ['at', 'dir']) if (typeof r.opts[k] === 'string') r.opts[k] = roleOf(tl, r.opts[k]); }
  if (r.panels) r.panels = r.panels.map((p) => ({ ...p, who: roleOf(tl, p.who) }));
  return r;
}

// a point from an event field: an athlete, {x,y}, fn(tl), { of, f, r, toward } (an offset in the frame of an
// athlete/point: f forward toward `toward` (or its facing), r to the right), { hoop, d, side } (d ft from the rim
// into the court, side ft across)
export function pointOf(v, tl) {
  if (!v) return null;
  if (typeof v === 'function') return pointOf(v(tl), tl);
  if (typeof v === 'string') return tl?.cast?.[v] ? pointOf(tl.cast[v], tl) : null;
  if (v.pos) return { x: v.pos.x, y: v.pos.y };
  if (v.hoop) return { x: v.hoop.x + (v.hoop.dir || 1) * (v.d ?? 3), y: v.hoop.y + (v.side || 0) };
  if (v.of) {
    const base = pointOf(v.of, tl); if (!base) return null;
    let a;
    const tw = v.toward != null ? (Number.isFinite(v.toward) ? null : pointOf(v.toward, tl)) : null;
    if (Number.isFinite(v.toward)) a = v.toward;
    else if (tw) a = Math.atan2(tw.y - base.y, tw.x - base.x);
    else { const o = typeof v.of === 'string' ? tl.cast[v.of] : v.of; a = o?.facing ?? 0; }
    const f = v.f || 0, r = v.r || 0;
    return { x: base.x + Math.cos(a) * f - Math.sin(a) * r, y: base.y + Math.sin(a) * f + Math.cos(a) * r };
  }
  if (Number.isFinite(v.x) && Number.isFinite(v.y)) return { x: v.x, y: v.y };
  return null;
}

// ---------------------------------------------------------------- per frame
function isHolding(tl) {
  if (tl.ended || !tl.present || tl.skipped) return false;
  for (const h of tl.holds) if (!h.done && h.simAt <= tl.simT + 1e-9) return true;
  return false;
}
function holdRate(tl) {
  const f = tl.fx; let k = f.quality === 'low' ? 1.5 : f.quality === 'medium' ? 1.15 : 1;
  if (f.reducedMotion) k *= 1.25;
  return k;
}
function stepTl(tl, realDt, sdt) {
  if (tl.ended) return;
  const D = tl.D;
  try {
    // exits the sim forces
    if (D.getMatch && D.getMatch() !== tl.match) { finish(tl, 'match end', true); return; }
    if (D.world?.athletes) for (const p of tl.members) if (!D.world.athletes.includes(p)) { finish(tl, 'participant left', true); return; }
    if (tl.def.valid && !tl.def.valid(tl)) { finish(tl, 'invalid', true); return; }
  } catch (e) { report(e); finish(tl, 'error', true); return; }
  tl.fx = D.fxs(); tl.view.fx = tl.fx;
  if (sdt > 0) {
    let nt = tl.simT + sdt;
    const g = tl.gates.length ? nextGate(tl) : null;
    if (g && nt >= g.simAt - 1e-9) {
      // waiting for the sim's moment: hold at the gate (a presentation pause, never the sim's)
      g.wait += nt - Math.max(tl.simT, g.simAt); nt = Math.max(tl.simT, g.simAt);
      if (g.wait >= g.max) { g.open = true; g.timedOut = true; }
    }
    tl.simT = nt;
  }
  // holds: instant headless / skipped; on a page the first due one plays on real time while the sim is frozen
  let inHold = null;
  for (const h of tl.holds) {
    if (h.done || h.simAt > tl.simT + 1e-9) continue;
    if (!tl.present || tl.skipped) { h.done = true; continue; }
    if (!inHold) { inHold = h; h.played += realDt * holdRate(tl); if (h.played >= h.dur) { h.played = h.dur; h.done = true; inHold = null; } }
  }
  let T = tl.simT;
  for (const h of tl.holds) if (h.simAt <= tl.simT + 1e-9) T += h.done ? h.dur : h.played;
  tl.T = T; tl.view.t = T;
  // logic, in sim order
  while (tl.li < tl.logic.length && tl.logic[tl.li].simAt <= tl.simT + 1e-9) {
    const e = tl.logic[tl.li++];
    if (!fireLogic(tl, e)) return;            // (a callback error cancelled it)
    if (tl.ended) return;
  }
  // paths
  for (const [p, P] of tl.paths) stepPath(tl, p, P, sdt);
  // presentation
  if (tl.present && !tl.skipped) {
    try { stepPresentation(tl); } catch (e) { report(e, 'anim.timeline.present'); tl.errors.push(String(e)); tl.skip(); }
  }
  if (tl.simT >= tl.simDur - 1e-9 && tl.li >= tl.logic.length && !isHolding(tl) && !holdsPending(tl)) finish(tl, 'end', false);
}
const holdsPending = (tl) => tl.present && !tl.skipped && tl.holds.some((h) => !h.done);

function info(tl, e) { return { tl, type: e.type, ev: e, simT: tl.simT, T: tl.T, cast: tl.cast, results: tl.results }; }
function fireLogic(tl, e) {
  if (tl.presOnly) return true;
  const sim = tl.def.sim || {};
  if (ONCE.has(e.type)) {
    if (tl.fired.has(e.type)) { tl.errors.push(`${e.type} twice (ignored)`); return true; }
    if (e.type === 'resolve' && !tl.fired.has('commit') && tl.logic.some((x) => x.type === 'commit')) { tl.errors.push('resolve before commit'); }
    tl.fired.add(e.type);
  }
  tl.calls.push({ type: e.type, fn: e.fn || null, simT: +tl.simT.toFixed(6), at: e.at });
  try {
    switch (e.type) {
      case 'commit': case 'resolve': case 'score': case 'ball': {
        const f = sim[e.type];
        // the sim's answer (e.g. resolve -> { made: true }); without a callback nothing happens: no score, no ball
        tl.results[e.id || e.type] = f ? f(info(tl, e)) : undefined;
        break;
      }
      case 'ask': { const f = sim[e.fn]; tl.results[e.id || e.fn] = f ? f(info(tl, e), e.args) : undefined; break; }
      case 'path': startPath(tl, e); break;
      case 'place': {
        for (const p of listOf(e.who)) {
          const to = pointOf(e.to, tl); if (!to) continue;
          const s = safeSpot(to, { avoid: othersSpots(tl, p), minSep: tl.def.minSep ?? 2.6, margin: tl.def.margin ?? 1.5 });
          mover(tl)(p, s.x, s.y, { face: faceAt(tl, p, e.face, null) });
        }
        break;
      }
      default: break;
    }
  } catch (err) { report(err, `anim.timeline.${e.type}`); tl.errors.push(String(err)); finish(tl, 'error', true); return false; }
  return true;
}
const listOf = (w) => (Array.isArray(w) ? w : w ? [w] : []);
const mover = (tl) => (p, x, y, o) => (tl.D.move ? tl.D.move(p, x, y, o) : moveBody(p, x, y, o, tl.D.engine));
// the spots to stay apart from: the others' path ends (or where they stand)
function othersSpots(tl, p) {
  const out = [];
  for (const q of tl.members) { if (q === p) continue; const P = tl.paths.get(q); out.push(P ? P.pts[P.pts.length - 1] : { x: q.pos.x, y: q.pos.y }); }
  return out;
}
function faceAt(tl, p, face, travel) {
  if (face == null) return null;
  if (Number.isFinite(face)) return face;
  if (face === 'travel') return travel;
  const q = pointOf(face, tl); if (!q) return null;
  return Math.atan2(q.y - p.pos.y, q.x - p.pos.x);
}

// ---------------------------------------------------------------- paths (sim-time displacement)
function startPath(tl, e) {
  const opt = { minSep: e.sep ?? tl.def.minSep ?? 2.6, margin: tl.def.margin ?? 1.5 };
  for (const p of listOf(e.who)) {
    const from = { x: p.pos.x, y: p.pos.y }, raw = pointOf(e.to, tl);
    if (!raw) continue;
    const to = e.safe === false ? raw : safeSpot(raw, { ...opt, avoid: othersSpots(tl, p) });
    const via = (e.via || []).map((v) => pointOf(v, tl)).filter(Boolean).map((v) => safeSpot(v, { ...opt, avoid: [] }));
    const pts = [from, ...via, to], seg = [];
    let L = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(l); L += l; }
    tl.paths.set(p, { e, pts, seg, L, s0: e.simAt, s1: e.simEnd, ease: EASE[e.ease || 'smooth'] || smooth, last: { ...from }, done: false });
  }
}
function pathPoint(P, k) {
  let d = k * P.L;
  for (let i = 0; i < P.seg.length; i++) {
    if (d <= P.seg[i] || i === P.seg.length - 1) { const a = P.pts[i], b = P.pts[i + 1], f = P.seg[i] > 0 ? clamp(d / P.seg[i], 0, 1) : 1; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
    d -= P.seg[i];
  }
  return { ...P.pts[P.pts.length - 1] };
}
function stepPath(tl, p, P, sdt) {
  if (P.done) return;
  const span = P.s1 - P.s0, u = span > 1e-9 ? clamp((tl.simT - P.s0) / span, 0, 1) : 1;
  const q = pathPoint(P, P.ease(u)), dx = q.x - P.last.x, dy = q.y - P.last.y;
  const travel = Math.hypot(dx, dy) > 1e-4 ? Math.atan2(dy, dx) : null;
  const last = u >= 1;
  const vel = !last && sdt > 0 ? { x: dx / sdt, y: dy / sdt } : (last && P.e.keepVel && sdt > 0 ? { x: dx / sdt, y: dy / sdt } : null);
  tl.vel.set(p, vel || { x: 0, y: 0 });
  mover(tl)(p, q.x, q.y, { face: faceAt(tl, p, P.e.face ?? 'travel', travel), vel });
  P.last = q;
  if (last) { P.done = true; tl.paths.delete(p); tl.vel.set(p, { x: 0, y: 0 }); }
}

// ---------------------------------------------------------------- presentation (page only)
function stepPresentation(tl) {
  const T = tl.T, fx = tl.fx, rank = QRANK[fx.quality] ?? 2;
  for (const s of tl.pres) {
    if (!s.started && T >= s.at) {
      s.started = true;
      if ((s.q && (QRANK[s.q] ?? 0) > rank) || (s.if && !s.if(tl))) { s.off = true; continue; }
      startShot(tl, s);
    }
    if (s.started && !s.ended && T >= s.at + s.dur) {
      s.ended = true;
      if (s.off) continue;
      if ((s.type === 'focus' || s.type === 'widen') && s.release !== false) { release(s.releaseEase ?? 0.35); }
      if (s.type === 'punch' || s.type === 'zoom') { punchOff(); tl.punched = false; }
    }
  }
}
const live = (s) => !s.off;
export function shotOn(tl, s) { return live(s) && s.started && tl.T >= s.at && tl.T < s.at + s.dur; }
function startShot(tl, s) {
  const D = tl.D, who = s.who || tl.lead;
  const payload = () => ({ ...s, who: Array.isArray(who) ? who : who, tl, cast: tl.cast, quality: tl.fx.quality, reducedMotion: tl.fx.reducedMotion, reducedFlash: tl.fx.reducedFlash });
  switch (s.type) {
    case 'focus': focus(s.on || who, { ease: s.ease ?? 0.45, weight: s.weight ?? 1, cut: !!s.cut }); tl.camFocus = true; break;
    case 'widen': widen(s.on || tl.lead, s.b, { ease: s.ease ?? 0.45, weight: s.weight ?? 1 }); tl.camFocus = true; break;
    case 'restoreCamera': release(s.ease ?? 0.45); punchOff(); tl.camFocus = false; tl.punched = false; break;
    case 'punch': case 'zoom': if (!tl.fx.reducedMotion) { punch(s.on || who, { k: s.k ?? 2 }); tl.punched = true; } break;
    case 'impulse': impulse(s.dx || 0, s.dy || 0); break;
    case 'whip': whip(s.dir ?? 1, s.px ?? 36); break;
    case 'pose': for (const p of listOf(who)) tl.poses.push(pose(p, s.name, s.pdur ?? s.dur ?? 1, { clock: 'real', ...(s.opts || {}) })); break;
    case 'elevate': {
      const h = s.h ?? 2.5;
      for (const p of listOf(who)) tl.poses.push(pose(p, s.pose || 'elevate', s.pdur ?? s.dur ?? 0.6, { clock: 'real', h, ...(s.opts || {}) }));
      break;
    }
    case 'react': for (const p of listOf(who)) { if (!react[s.fn]) break; const r = s.fn === 'stunned' || s.fn === 'stumble' ? react[s.fn](p, s.dur ?? 1, { clock: 'real', ...(s.opts || {}) }) : react[s.fn](p, { clock: 'real', dur: s.dur, ...(s.opts || {}) }); if (r?.stop) tl.poses.push(r); } break;
    case 'fx': if (D.fx) D.fx(s.name, payload()); break;
    case 'sfx': if (D.sfx) D.sfx(s.name, payload()); break;
    case 'call': s.fn?.(tl, s); break;
    default: break;                         // drawn shots: present.js
  }
}
function stopPresentation(tl, immediate) {
  try { if (tl.punched) punchOff(); if (tl.camFocus) release(immediate ? 0.25 : 0.45); } catch { /* (fine) */ }
  tl.punched = false; tl.camFocus = false;
  for (const h of tl.poses) { try { h?.stop?.(immediate); } catch { /* (fine) */ } }
  tl.poses.length = 0;
}

// ---------------------------------------------------------------- the end (every path comes here once)
function finish(tl, why, cancelled) {
  if (tl.ended) return;
  tl.ended = true; tl.why = why; tl.cancelled = !!cancelled;
  const D = tl.D, sim = tl.presOnly ? {} : tl.def.sim || {};
  const i = D.list.indexOf(tl); if (i >= 0) D.list.splice(i, 1);
  stopPresentation(tl, !!cancelled);
  const inf = { tl, why, cancelled: !!cancelled, skipped: tl.skipped, simT: tl.simT, results: tl.results, cast: tl.cast };
  // committed but never resolved: the sim gets to undo / refund
  if (cancelled && tl.fired.has('commit') && !tl.fired.has('resolve')) { try { sim.cancel?.(inf); } catch (e) { report(e, 'anim.timeline.sim.cancel'); } }
  // participants: off their paths, onto safe spots apart from each other (only if needed), back to the sim
  tl.paths.clear();
  const placed = [];
  if (!tl.presOnly) for (const p of tl.members) {
    try {
      const want = tl.def.restore === 'origin' ? tl.origin.get(p) : { x: p.pos.x, y: p.pos.y };
      const s = safeSpot(want, { avoid: placed, minSep: tl.def.minSep ?? 2.6, margin: tl.def.margin ?? 1.5 });
      if (Math.hypot(s.x - p.pos.x, s.y - p.pos.y) > 1e-6 && D.world?.athletes?.includes(p) !== false) mover(tl)(p, s.x, s.y, {});
      placed.push(s);
      tl.vel.delete(p);
      sim.restore?.(p, inf);
    } catch (e) { report(e, 'anim.timeline.restore'); }
  }
  try { tl.R?.release?.(why); } catch (e) { report(e, 'anim.timeline.release'); }
  try { tl.def.onEnd?.(inf); } catch (e) { report(e, 'anim.timeline.onEnd'); }
}
