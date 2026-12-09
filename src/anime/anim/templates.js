// anim/templates.js - reusable timeline TEMPLATES the Style agents fill (Agent 09, directive 08). Each returns a
// timeline def for director.play(def) (timeline.js), or { ok: false, why } when the cast can't do it. None of them
// creates an athlete: with fewer people the sequence gets shorter (documented per template), never padded.
//
//   awakening(style, phases, { who, sim, hold, onEnd })                         s.5.12 / 6.8 / 7.10 / 8.7
//   multiDefenderUltimate({ by, defenders, hoop, segments, finish, style, sim }) Emperor (3 defeats + scoop), Copy Chain
//   contactDunk({ by, victim, hoop, style, sim })                                 GIANT's Contact Dunk / Nothing Against Me
//   oop({ passer, receiver, hoop, style, sim, solo })                             PHANTOM's Oop
//   reaction({ a, b, styles: [sa, sb], hoop, sim })                               a two-Style chemical reaction (Star x Phantom)
// Common options: pace (stretches every time, default 1), openHold (s of frozen cutscene at the start, page only),
// fxPrefix (the fx / sfx cue names: `${prefix}.${cue}`, default the style id), onEnd, valid.
//
// style = { id, title, sub, caption, col, dark, light, eye }  (title: the title card word(s); sub: a subtitle line;
// caption: top-centre white caps, e.g. 'THEY SHALL FEAR YOU.'; colours '#rrggbb')
//
// The sim callbacks each template calls (all optional: without them the timeline presents and changes nothing):
//   commit(info)                 at activation (sim time 0): consume the use, lock the slots, start statuses
//   resolve(info) -> { made }    the sim's outcome at the release / catch (the shot, the dunk: the sim does it)
//   score(info)                  once, at the rim moment: the sim registers the points it decided (or ignores it)
//   ball(info)                   oop / reaction: the pass (the sim moves the real ball through play.ball)
//   beat(info, { i, defender, segment })   ultimate segments: a defender is beaten (sim: stun / knockdown / nothing)
//   pull(info, { victim })  knock(info, { victim })   contact dunk: the victim is pulled in / knocked down
//   cancel(info)                 committed but cut short (match end, someone left): refund / clean up
//   restore(p, info)             each participant at the end: un-occupy, statuses off
import { pointOf } from './timeline.js';

const refuse = (why) => ({ ok: false, why });
const ok = (p) => !!(p && p.pos);
const S = (style = {}) => ({ id: style.id || 'style', title: style.title || '', sub: style.sub || '', caption: style.caption || '', col: style.col || '#ffffff', dark: style.dark || '#000000', light: style.light || '#ffffff', eye: style.eye || style.col || '#ffffff' });
const cue = (o, st, name) => `${o.fxPrefix || st.id}.${name}`;
const hoopPt = (hoop, d = 0, side = 0) => pointOf({ hoop, d, side });
const rimAt = (hoop) => ({ x: hoop.x, y: hoop.y, z: 10 });

// ================================================================ AWAKENING
// Five phases by default (s.5.12's shape, coloured by the style): silence 0.45, build 0.7, peak 0.7, release 0.5
// (all four inside one hold: the page freezes the sim, as the first four Styles' awakenings do), return 0.85 (sim
// time, play resumes while the camera comes back). commit at 0, resolve (unlock the awakened slots) at the end of the
// hold - sim time 0 either way. `phases`:
//   null                      the defaults
//   [ { name, dur, hold, shots: [ {type, at (s into the phase), ...} ] } ]   your own phases, in order
//   { build: { dur, shots, replace } }  patch the defaults by name: shots are appended (replace: true swaps them)
export const AWAKEN_PHASES = ['silence', 'build', 'peak', 'release', 'return'];
function defaultPhases(st, o) {
  const cx = (n) => cue(o, st, n);
  return [
    { name: 'silence', dur: 0.45, hold: true, shots: [
      { type: 'focus', on: 'self', ease: 0.4, release: false },
      { type: 'vignette', col: st.dark, alpha: 0.6, dur: 3.2 },
      { type: 'dim', around: 'self', alpha: 0.45, r: 56, dur: 1.85 },
      { type: 'pose', who: 'self', name: o.pose || 'lowStance', pdur: 1.6 },
      { type: 'sfx', name: cx('awaken.silence') }, { type: 'fx', name: cx('awaken.silence') },
    ] },
    { name: 'build', dur: 0.7, hold: true, shots: [
      { type: 'speedlines', center: 'self', col: st.dark, n: 30, dur: 0.7, q: 'medium' },
      { type: 'manga', dur: 0.7, panels: [
        { kind: 'face', rect: [0.04, 0.16, 0.44, 0.34], slide: 'left', bg: st.dark, lines: st.col, glint: st.eye },
        { kind: 'hands', at: 0.18, rect: [0.52, 0.5, 0.44, 0.32], slide: 'right', bg: st.dark, col: st.col },
      ] },
      { type: 'fx', name: cx('awaken.build') }, { type: 'sfx', name: cx('awaken.build') },
    ] },
    { name: 'peak', dur: 0.7, hold: true, shots: [
      { type: 'mono', manga: true, dur: 0.7, q: 'medium' },
      { type: 'panel', kind: 'eye', dur: 0.7, tint: [0, 1], tintT: [0.1, 0.45], col: st.eye, sparkle: true, frame: true, rect: [0.08, 0.28, 0.84, 0.36] },
      ...(st.sub ? [{ type: 'subtitle', text: st.sub, dur: 0.7 }] : []),
      { type: 'fx', name: cx('awaken.peak') }, { type: 'sfx', name: cx('awaken.peak') },
    ] },
    { name: 'release', dur: 0.5, hold: true, shots: [
      { type: 'impact', frames: ['invert', 'black', st.col], fd: 0.04, dur: 0.12 },
      { type: 'zoom', on: 'self', k: 2, at: 0.12, dur: 0.38 },
      { type: 'titleCard', text: st.title, bar: st.col, at: 0.12, dur: 0.38, q: 'low' },
      { type: 'impulse', dy: 6, at: 0.12 },
      { type: 'fx', name: cx('awaken.release') }, { type: 'sfx', name: cx('awaken.release') },
    ] },
    { name: 'return', dur: 0.85, hold: false, shots: [
      { type: 'restoreCamera', ease: 0.6 },
      ...(st.caption ? [{ type: 'caption', text: st.caption, dur: 0.85 }] : []),
      { type: 'fx', name: cx('awaken.aura') },
    ] },
  ];
}
export function awakening(style, phases = null, o = {}) {
  const p = o.who; if (!ok(p)) return refuse('no athlete');
  const st = S(style), pace = o.pace || 1;
  let list = defaultPhases(st, o);
  if (Array.isArray(phases)) list = phases.map((x) => ({ hold: true, shots: [], ...x }));
  else if (phases && typeof phases === 'object') {
    list = list.map((ph) => { const q = phases[ph.name]; if (!q) return ph; return { ...ph, ...q, shots: q.replace ? q.shots || [] : [...ph.shots, ...(q.shots || [])] }; });
  }
  const events = [{ type: 'commit', at: 0 }];
  let t = 0, holdStart = null, lastHoldEnd = 0;
  const closeHold = () => { if (holdStart != null && o.hold !== false) events.push({ type: 'hold', at: holdStart, dur: t - holdStart }); holdStart = null; };
  for (const ph of list) {
    const dur = (ph.dur || 0) * pace;
    if (ph.hold !== false) { if (holdStart == null) holdStart = t; } else closeHold();
    for (const s of ph.shots || []) events.push({ ...s, at: t + (s.at || 0) * pace, ...(s.dur != null ? { dur: s.dur * pace } : {}), phase: ph.name });
    t += dur;
    if (ph.hold !== false) lastHoldEnd = t;
  }
  closeHold();
  events.push({ type: 'resolve', at: lastHoldEnd });          // the awakened moves unlock as the cutscene ends
  events.push({ type: 'letterbox', at: 0, dur: lastHoldEnd, ease: 0.2 });
  return { name: `${st.id}.awakening`, cast: { self: p }, lead: 'self', ball: false, dur: t, events, sim: o.sim, onEnd: o.onEnd, valid: o.valid, phases: list.map((x) => x.name) };
}

// ================================================================ MULTI-DEFENDER ULTIMATE
// segments: [{ id, needs: 'defender' | null, takes: 1 | 'rest', dur, col, cut: 'cross'|'spin'|'burst'|'bounce'|
//   'jumpStop', pose, victim: 'ankleBroken'|'knockedDown'|'stumble', impact: [frames], panel: {...}, fx, label }]
// finish: { kind: 'scoop'|'dunk360'|'dunkTwoHand'|'dunkOneHand'|'hookRelease', d: 3 (ft from the rim), dur }
// Reduced players: defenders are handed out in order; a segment that needs one when none is left is DROPPED (the
// sequence gets shorter: e.g. Emperor vs 1 defender = one defeat + the scoop). minDefenders (default 1) or refused.
export const EMPEROR_SEGMENTS = [
  { id: 'first', needs: 'defender', dur: 0.8, col: '#d01818', cut: 'cross', pose: 'lowStance', victim: 'ankleBroken' },
  { id: 'second', needs: 'defender', dur: 0.75, col: '#ff3048', cut: 'cross', pose: 'lowStance', victim: 'knockedDown', afterimage: true },
  { id: 'third', needs: 'defender', dur: 0.8, col: '#ff3048', cut: 'spin', pose: 'lowStance', victim: 'ankleBroken', impact: ['black', '#d01818'] },
];
// Copy Chain: Jackpot (green-gold bounce), Ace (blue-white drive: every defender left), Clutch (jump stop: needs
// nobody), Star (the 360 dunk finish). The reference shows: green flash, blue-white lightning, pink-violet, a
// monochrome freeze, a red flash, the dunk (bbz-styles-vol2.md s.4.2).
export const COPY_CHAIN_SEGMENTS = [
  { id: 'jackpot', needs: 'defender', dur: 0.9, col: '#2fe0a8', cut: 'bounce', pose: 'lowStance', victim: 'stumble', impact: ['#2fe0a8'], label: 'jackpot' },
  { id: 'ace', needs: 'defender', takes: 'rest', dur: 1.0, col: '#5ab4ff', cut: 'burst', pose: 'lowStance', victim: 'ankleBroken', afterimage: true, label: 'ace' },
  { id: 'clutch', needs: null, dur: 0.6, col: '#c070ff', cut: 'jumpStop', pose: 'gatherBall', mono: true, label: 'clutch' },
];
export function multiDefenderUltimate(o = {}) {
  const by = o.by, hoop = o.hoop;
  if (!ok(by)) return refuse('no attacker');
  if (!hoop) return refuse('no hoop');
  const st = S(o.style), pace = o.pace || 1, P = (x) => x * pace;
  const defs = [...new Set((o.defenders || []).filter((d) => ok(d) && d !== by && !d.down))];
  if (defs.length < (o.minDefenders ?? 1)) return refuse('no defender in front');
  // hand the defenders out; drop the segments nobody can fill
  const pool = [...defs], segs = [];
  for (const s of o.segments || EMPEROR_SEGMENTS) {
    if (s.needs === 'defender') {
      if (!pool.length) continue;
      const n = s.takes === 'rest' ? pool.length : Math.max(1, s.takes || 1);
      segs.push({ ...s, defenders: pool.splice(0, n) });
    } else segs.push({ ...s, defenders: [] });
  }
  const fin = { kind: 'scoop', d: 3, dur: 1.2, ...(o.finish || {}) };
  const cast = { self: by }; defs.forEach((d, i) => { cast[`d${i}`] = d; });
  const roleOf = (d) => `d${defs.indexOf(d)}`;
  // the route: from the attacker to the finishing spot, one waypoint per beat, alternating sides
  const S0 = { x: by.pos.x, y: by.pos.y }, F = hoopPt(hoop, fin.d, 0);
  const beats = segs.reduce((n, s) => n + Math.max(1, s.defenders.length), 0);
  const ux0 = F.x - S0.x, uy0 = F.y - S0.y, L = Math.hypot(ux0, uy0) || 1, ux = ux0 / L, uy = uy0 / L, nx = -uy, ny = ux;
  const routeAt = (k) => ({ x: S0.x + ux0 * k, y: S0.y + uy0 * k });
  const ev = [{ type: 'commit', at: 0 }];
  const open = P(o.openHold ?? 0.6);
  // phase 1, target lock (frozen on a page): frame the attacker and the first defender, darken, the eye
  if (open > 0) {
    ev.push({ type: 'hold', at: 0, dur: open });
    ev.push({ type: 'widen', on: 'self', b: roleOf(segs.find((s) => s.defenders.length)?.defenders[0] || defs[0]), at: 0, dur: open, ease: 0.3 });
    ev.push({ type: 'vignette', col: st.dark, alpha: 0.65, at: 0, dur: open + P(0.3) });
    ev.push({ type: 'panel', kind: 'eye', at: P(0.1), dur: open - P(0.1), tint: [0.3, 1], tintT: [0, 0.3], col: st.eye, frame: true, rect: [0.1, 0.34, 0.8, 0.26] });
    ev.push({ type: 'fx', name: cue(o, st, 'ult.lock'), at: 0 }, { type: 'sfx', name: cue(o, st, 'ult.lock'), at: 0 });
  }
  ev.push({ type: 'focus', on: 'self', at: open, ease: 0.25, release: false });
  ev.push({ type: 'dim', around: 'self', alpha: 0.4, r: 70, at: open, ease: 0.3 });
  // the beats
  let t = open, beat = 0;
  for (const seg of segs) {
    const dur = P(seg.dur || 0.8), ds = seg.defenders, n = Math.max(1, ds.length), bd = dur / n;
    ev.push({ type: 'fx', name: cue(o, st, `ult.${seg.id}`), at: t, col: seg.col, label: seg.label || seg.id });
    ev.push({ type: 'sfx', name: cue(o, st, `ult.${seg.id}`), at: t });
    if (seg.mono) ev.push({ type: 'mono', at: t, dur: Math.min(dur, P(0.35)), q: 'medium' });
    if (seg.impact) ev.push({ type: 'impact', frames: seg.impact, at: t, dur: P(0.1) });
    if (seg.panel) ev.push({ type: 'panel', at: t, dur: P(0.3), ...seg.panel });
    if (seg.cut === 'jumpStop' || !ds.length) {
      // no defender: a short gather forward (the jump stop), a floor shock
      beat++;
      const k = Math.min(0.92, beat / (beats + 1.2));
      ev.push({ type: 'path', who: 'self', to: routeAt(k), at: t, dur: dur * 0.5, ease: 'out' });
      ev.push({ type: 'pose', who: 'self', name: seg.pose || 'gatherBall', at: t + dur * 0.45, pdur: dur * 0.5 });
      ev.push({ type: 'fx', name: cue(o, st, 'ult.shock'), at: t + dur * 0.5, col: seg.col });
      t += dur; continue;
    }
    for (let j = 0; j < ds.length; j++) {
      const d = ds[j], role = roleOf(d), side = beat % 2 ? -1 : 1, t0 = t + j * bd;
      beat++;
      const k = Math.min(0.92, beat / (beats + 1.2)), R = routeAt(k);
      // the defender steps into the lane ahead (forced repositioning), facing the attacker
      ev.push({ type: 'path', who: role, to: R, at: t0, dur: Math.min(P(0.25), bd * 0.35), face: 'self', ease: 'out' });
      // the attacker: the set-up, the cut around him (to his side), past him
      const around = { x: R.x + nx * side * 2.8 - ux * 0.6, y: R.y + ny * side * 2.8 - uy * 0.6 };
      const past = { x: R.x + ux * 3.4 + nx * side * 1.2, y: R.y + uy * 3.4 + ny * side * 1.2 };
      ev.push({ type: 'path', who: 'self', via: [around], to: past, at: t0 + bd * 0.3, dur: bd * 0.6, ease: seg.cut === 'burst' ? 'in' : 'smooth' });
      ev.push({ type: 'pose', who: 'self', name: seg.pose || 'lowStance', at: t0, pdur: bd * 0.35 });
      ev.push({ type: 'pose', who: 'self', name: seg.cut === 'spin' ? 'dunk360' : 'plantCut', at: t0 + bd * 0.3, pdur: bd * 0.3, opts: seg.cut === 'spin' ? { h: 0.2, turns: 1 } : { at: around } });
      ev.push({ type: 'motionlines', who: 'self', col: seg.col, at: t0 + bd * 0.3, dur: bd * 0.6 });
      if (seg.afterimage) ev.push({ type: 'fx', name: cue(o, st, 'ult.afterimage'), at: t0 + bd * 0.3, col: seg.col });
      // beaten: the sim decides what that does to him, the pose shows it
      ev.push({ type: 'ask', fn: 'beat', args: { i: beat - 1, defender: d, segment: seg.id }, at: t0 + bd * 0.55 });
      ev.push({ type: 'pose', who: role, name: seg.victim === 'stumble' ? 'pulled' : seg.victim || 'ankleBroken', at: t0 + bd * 0.55, pdur: Math.max(0.6, dur), opts: { at: 'self' } });
      ev.push({ type: 'fx', name: cue(o, st, 'ult.beat'), at: t0 + bd * 0.55, col: seg.col, victim: d });
    }
    t += dur;
  }
  // the finish: to the spot, the release (the sim shoots / dunks: resolve), the rim (score: once)
  const fd = P(fin.dur);
  ev.push({ type: 'path', who: 'self', to: F, at: t, dur: P(0.35), ease: 'out', face: { x: hoop.x, y: hoop.y } });
  const air = fin.kind === 'scoop' ? { h: 1.3 } : fin.kind === 'hookRelease' ? { h: 0.9 } : { h: 3.4 };
  ev.push({ type: 'zoom', on: 'self', k: 2, at: t + P(0.3), dur: fd * 0.6 });
  ev.push({ type: 'pose', who: 'self', name: fin.kind, at: t + P(0.3), pdur: fd * 0.6, opts: { at: rimAt(hoop), ...air } });
  ev.push({ type: 'fx', name: cue(o, st, `ult.${fin.kind}`), at: t + P(0.3) });
  ev.push({ type: 'resolve', at: t + P(0.55) });
  ev.push({ type: 'score', at: t + P(0.85) });
  ev.push({ type: 'impact', frames: ['white', st.col], at: t + P(0.85), dur: P(0.1) });
  ev.push({ type: 'fx', name: cue(o, st, 'ult.score'), at: t + P(0.85), if: (tl) => tl.results.resolve?.made !== false });
  ev.push({ type: 'sfx', name: cue(o, st, 'ult.score'), at: t + P(0.85) });
  t += fd;
  // the declaration, camera back
  if (st.title) ev.push({ type: 'titleCard', text: st.title, bar: st.col, at: t - P(0.3), dur: P(0.7) });
  if (st.caption) ev.push({ type: 'caption', text: st.caption, at: t - P(0.3), dur: P(0.9) });
  ev.push({ type: 'restoreCamera', at: t + P(0.2), ease: 0.6 });
  return { name: `${st.id}.ultimate`, cast, lead: 'self', ball: true, minSep: 2.4, dur: t + P(0.5), events: ev, sim: o.sim, onEnd: o.onEnd, valid: o.valid, segments: segs.map((s) => ({ id: s.id, defenders: s.defenders.map((d) => d.name) })) };
}

// ================================================================ CONTACT DUNK
// acquire (frozen openHold 0.3) -> pull the victim in front of the dunker (0.3) -> carry both under the rim (0.45)
// -> the one-hand dunk (0.8: resolve at the slam, score at the rim, the victim pinned then down) -> land (0.5).
// opts: twoHand (Nothing Against Me), victimPose ('pinned' then 'knockedDown').
export function contactDunk(o = {}) {
  const by = o.by, v = o.victim, hoop = o.hoop;
  if (!ok(by)) return refuse('no dunker');
  if (!ok(v) || v === by) return refuse('no victim');
  if (!hoop) return refuse('no hoop');
  const st = S(o.style), P = (x) => x * (o.pace || 1), ev = [{ type: 'commit', at: 0 }];
  const open = P(o.openHold ?? 0.3), rim = { x: hoop.x, y: hoop.y };
  if (open > 0) {
    ev.push({ type: 'hold', at: 0, dur: open });
    ev.push({ type: 'widen', on: 'self', b: 'victim', at: 0, dur: open + P(0.3), ease: 0.25 });
    ev.push({ type: 'vignette', col: st.dark, alpha: 0.55, at: 0 });
    ev.push({ type: 'pose', who: 'self', name: 'lowStance', at: 0, pdur: open + P(0.25), opts: { at: 'victim' } });
    ev.push({ type: 'fx', name: cue(o, st, 'contact.acquire'), at: 0, victim: v }, { type: 'sfx', name: cue(o, st, 'contact.acquire'), at: 0 });
  }
  let t = open;
  // the pull: the victim is brought in front of the dunker (the ability's permitted repositioning)
  ev.push({ type: 'ask', fn: 'pull', args: { victim: v }, at: t });
  ev.push({ type: 'path', who: 'victim', to: { of: 'self', f: 2.6, toward: rim }, at: t, dur: P(0.3), ease: 'in', face: 'self', sep: 2.0 });
  ev.push({ type: 'pose', who: 'victim', name: 'pulled', at: t, pdur: P(0.3), opts: { at: 'self' } });
  ev.push({ type: 'motionlines', who: 'victim', col: st.col, at: t, dur: P(0.3) });
  ev.push({ type: 'impact', frames: [st.col], at: t + P(0.28), dur: P(0.05), q: 'medium' });
  t += P(0.3);
  // the drive: both to the rim, the victim ahead of him, off to one side (non-overlapping spots)
  const side = (v.pos.y >= hoop.y ? 1 : -1) * 1.8;
  ev.push({ type: 'focus', on: 'self', at: t, ease: 0.3, release: false });
  ev.push({ type: 'path', who: 'self', to: { hoop, d: 2.6 }, at: t, dur: P(0.45), face: rim, sep: 2.0 });
  ev.push({ type: 'path', who: 'victim', to: { hoop, d: 1.2, side }, at: t, dur: P(0.45), face: 'self', sep: 2.0 });
  ev.push({ type: 'motionlines', who: ['self', 'victim'], col: st.col, at: t, dur: P(0.45) });
  ev.push({ type: 'fx', name: cue(o, st, 'contact.drive'), at: t });
  t += P(0.45);
  // the dunk
  ev.push({ type: 'pose', who: 'self', name: o.twoHand ? 'dunkTwoHand' : 'dunkOneHand', at: t, pdur: P(0.8), opts: { at: rimAt(hoop), h: 3.3 } });
  ev.push({ type: 'pose', who: 'victim', name: o.victimPose || 'pinned', at: t + P(0.2), pdur: P(0.5), opts: { at: 'self' } });
  ev.push({ type: 'zoom', on: 'self', k: 2, at: t + P(0.15), dur: P(0.55) });
  ev.push({ type: 'resolve', at: t + P(0.45) });
  ev.push({ type: 'score', at: t + P(0.55) });
  ev.push({ type: 'ask', fn: 'knock', args: { victim: v }, at: t + P(0.55) });
  ev.push({ type: 'impact', frames: ['white', st.col], at: t + P(0.5), dur: P(0.1) });
  ev.push({ type: 'impulse', dy: 8, at: t + P(0.5) });
  ev.push({ type: 'fx', name: cue(o, st, 'contact.slam'), at: t + P(0.5), victim: v }, { type: 'sfx', name: cue(o, st, 'contact.slam'), at: t + P(0.5) });
  ev.push({ type: 'pose', who: 'victim', name: 'knockedDown', at: t + P(0.7), pdur: P(0.8), opts: { at: 'self' } });
  if (st.title) ev.push({ type: 'titleCard', text: st.title, bar: st.col, at: t + P(0.6), dur: P(0.6) });
  t += P(0.8);
  ev.push({ type: 'restoreCamera', at: t, ease: 0.5 });
  return { name: `${st.id}.contactDunk`, cast: { self: by, victim: v }, lead: 'self', ball: true, minSep: 2.0, dur: t + P(0.5), events: ev, sim: o.sim, onEnd: o.onEnd, valid: o.valid };
}

// ================================================================ OOP
// open (frozen 0.5: mist, the passer's eye, the receiver's silhouette) -> the lob (ball: the sim passes) -> the
// receiver runs to the rim -> catch high + the two-hand finish (resolve at the catch, score at the slam).
// No receiver: solo 'refuse' (default: { ok: false, why: 'no teammate' }) or 'self' (an explicit adaptation: the
// passer lobs it to himself off the glass and finishes; never a made-up teammate).
export function oop(o = {}) {
  const pa = o.passer, hoop = o.hoop;
  let re = o.receiver;
  if (!ok(pa)) return refuse('no passer');
  if (!hoop) return refuse('no hoop');
  let mode = 'pass';
  if (!ok(re) || re === pa) { if (o.solo === 'self') { re = pa; mode = 'self'; } else return refuse('no teammate'); }
  const st = S(o.style), P = (x) => x * (o.pace || 1), ev = [{ type: 'commit', at: 0 }], rim = rimAt(hoop);
  const R = mode === 'self' ? 'passer' : 'receiver', cast = mode === 'self' ? { passer: pa } : { passer: pa, receiver: re };
  const open = P(o.openHold ?? 0.5);
  if (open > 0) {
    ev.push({ type: 'hold', at: 0, dur: open });
    ev.push({ type: 'focus', on: 'passer', at: 0, dur: open, ease: 0.3 });
    ev.push({ type: 'vignette', col: st.dark, alpha: 0.5, at: 0, dur: open + P(1.6) });
    ev.push({ type: 'manga', at: 0, dur: open, panels: [
      { kind: 'eye', who: 'passer', rect: [0.06, 0.2, 0.5, 0.26], slide: 'left', tint: [0.4, 1], col: st.eye },
      ...(mode === 'pass' ? [{ kind: 'silhouette', who: 'receiver', at: open * 0.35, rect: [0.5, 0.52, 0.44, 0.3], slide: 'right', bg: st.col, eyes: st.light }] : []),
    ] });
    ev.push({ type: 'fx', name: cue(o, st, 'oop.open'), at: 0 }, { type: 'sfx', name: cue(o, st, 'oop.open'), at: 0 });
  }
  let t = open;
  const land = hoopPt(hoop, 2.4, mode === 'self' ? 0 : ((re.pos.y >= hoop.y) ? 1 : -1) * 1.0);
  // the lob
  ev.push({ type: 'pose', who: 'passer', name: 'lobPass', at: t, pdur: P(0.55), opts: { at: land } });
  ev.push({ type: 'ball', from: 'passer', to: R, kind: mode === 'self' ? 'selfLob' : 'oop', at: t + P(0.3) });
  ev.push({ type: 'fx', name: cue(o, st, 'oop.pass'), at: t + P(0.3) });
  // the run (the receiver; solo: the passer himself after the toss)
  ev.push({ type: 'widen', on: 'passer', b: R, at: t, ease: 0.4, dur: P(1.0) });
  ev.push({ type: 'path', who: R, to: land, at: t + P(mode === 'self' ? 0.45 : 0.1), dur: P(0.85), face: { x: hoop.x, y: hoop.y } });
  ev.push({ type: 'motionlines', who: R, col: st.col, at: t + P(0.1), dur: P(0.85) });
  ev.push({ type: 'speedlines', center: R, col: st.dark, at: t + P(0.5), dur: P(0.45), q: 'medium' });
  t += P(1.0);
  // catch and finish
  ev.push({ type: 'focus', on: R, at: t, ease: 0.25, release: false });
  ev.push({ type: 'pose', who: R, name: 'catchHigh', at: t, pdur: P(0.3), opts: { at: rim } });
  ev.push({ type: 'resolve', at: t + P(0.1) });
  ev.push({ type: 'pose', who: R, name: 'dunkTwoHand', at: t + P(0.25), pdur: P(0.6), opts: { at: rim, h: 3.4 } });
  ev.push({ type: 'zoom', on: R, k: 2, at: t + P(0.25), dur: P(0.45) });
  ev.push({ type: 'score', at: t + P(0.55) });
  ev.push({ type: 'impact', frames: ['white', st.col], at: t + P(0.55), dur: P(0.08) });
  ev.push({ type: 'fx', name: cue(o, st, 'oop.slam'), at: t + P(0.55), if: (tl) => tl.results.resolve?.made !== false }, { type: 'sfx', name: cue(o, st, 'oop.slam'), at: t + P(0.55) });
  if (mode === 'pass') ev.push({ type: 'fx', name: cue(o, st, 'oop.fade'), who: 'passer', at: t + P(0.6) });
  if (st.title) ev.push({ type: 'titleCard', text: st.title, bar: st.col, at: t + P(0.6), dur: P(0.5) });
  t += P(0.9);
  ev.push({ type: 'restoreCamera', at: t, ease: 0.5 });
  return { name: `${st.id}.oop`, cast, lead: 'passer', ball: true, mode, dur: t + P(0.3), events: ev, sim: o.sim, onEnd: o.onEnd, valid: o.valid };
}

// ================================================================ REACTION (two Styles)
// a (the passer, styles[0]) finds b (the runner, styles[1]) with a long pass; b dashes, leaps, catches, slams. Open
// hold 1.0 (split manga faces in each colour); the pass and the run on sim time (~3 s, pace stretches it toward the
// reference's ~7 s). The colours blend at the catch: fx cue `reaction.blend` with { cols: [a, b] }.
export function reaction(o = {}) {
  const a = o.a, b = o.b, hoop = o.hoop;
  if (!ok(a) || !ok(b) || a === b) return refuse('needs both players');
  if (!hoop) return refuse('no hoop');
  const sa = S(o.styles?.[0]), sb = S(o.styles?.[1]), P = (x) => x * (o.pace || 1), rim = rimAt(hoop);
  const id = o.id || `${sa.id}x${sb.id}`, cx = (n) => `${o.fxPrefix || id}.${n}`;
  const ev = [{ type: 'commit', at: 0 }], open = P(o.openHold ?? 1.0);
  if (open > 0) {
    ev.push({ type: 'hold', at: 0, dur: open });
    ev.push({ type: 'widen', on: 'a', b: 'b', at: 0, dur: open, ease: 0.3 });
    ev.push({ type: 'manga', at: 0, dur: open, bg: '#000000', panels: [
      { kind: 'face', who: 'a', rect: [0.03, 0.12, 0.46, 0.5], slide: 'left', bg: sa.dark, lines: sa.col, glint: sa.eye },
      { kind: 'face', who: 'b', at: open * 0.3, rect: [0.51, 0.38, 0.46, 0.5], slide: 'right', bg: sb.dark, lines: sb.col, glint: sb.eye },
    ] });
    if (o.title) ev.push({ type: 'titleCard', text: o.title, bar: sa.col, at: open * 0.6, dur: open * 0.4 });
    ev.push({ type: 'fx', name: cx('reaction.open'), at: 0, cols: [sa.col, sb.col] }, { type: 'sfx', name: cx('reaction.open'), at: 0 });
  }
  let t = open;
  const land = hoopPt(hoop, 2.6, (b.pos.y >= hoop.y ? 1 : -1) * 0.8);
  ev.push({ type: 'pose', who: 'a', name: 'lobPass', at: t, pdur: P(0.6), opts: { at: land } });
  ev.push({ type: 'ball', from: 'a', to: 'b', kind: 'reaction', at: t + P(0.35) });
  ev.push({ type: 'fx', name: cx('reaction.pass'), at: t + P(0.35), col: sa.col });
  ev.push({ type: 'widen', on: 'a', b: 'b', at: t, dur: P(0.9), ease: 0.4 });
  ev.push({ type: 'path', who: 'b', to: land, at: t + P(0.2), dur: P(1.3), ease: 'in', face: { x: hoop.x, y: hoop.y } });
  ev.push({ type: 'motionlines', who: 'b', col: sb.col, at: t + P(0.2), dur: P(1.3) });
  ev.push({ type: 'focus', on: 'b', at: t + P(0.9), ease: 0.4, release: false });
  t += P(1.5);
  ev.push({ type: 'pose', who: 'b', name: 'catchHigh', at: t, pdur: P(0.3), opts: { at: rim, h: 3.4 } });
  ev.push({ type: 'resolve', at: t + P(0.15) });
  ev.push({ type: 'fx', name: cx('reaction.blend'), at: t + P(0.15), cols: [sa.col, sb.col] });
  ev.push({ type: 'pose', who: 'b', name: 'dunkTwoHand', at: t + P(0.3), pdur: P(0.7), opts: { at: rim, h: 3.6 } });
  ev.push({ type: 'zoom', on: 'b', k: 2, at: t + P(0.3), dur: P(0.5) });
  ev.push({ type: 'score', at: t + P(0.65) });
  ev.push({ type: 'impact', frames: ['white', sa.col, sb.col], at: t + P(0.65), dur: P(0.12) });
  ev.push({ type: 'fx', name: cx('reaction.slam'), at: t + P(0.65), cols: [sa.col, sb.col] }, { type: 'sfx', name: cx('reaction.slam'), at: t + P(0.65) });
  t += P(1.0);
  ev.push({ type: 'restoreCamera', at: t, ease: 0.5 });
  return { name: `${id}.reaction`, cast: { a, b }, lead: 'a', ball: true, dur: t + P(0.3), events: ev, sim: o.sim, onEnd: o.onEnd, valid: o.valid };
}
