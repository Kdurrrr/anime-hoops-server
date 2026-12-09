// The input abstraction (lead; docs/anime/GAMEPLAY-PLAN.md part 2.6). Keys, the mouse and the AI all become the
// same abstract presses (contracts.js INPUT), which start play actions through actions.js. Aim is separate from
// movement. A press that can't start yet is buffered for parity 'input.buffer' seconds and re-tried every substep.
//
//   play.input.setHuman(p, source)         source() -> { down: Set<code>, pressed: [code], released: [code],
//                                           mouse: { x, y, t } | null }   (main.js / tests build it; x, y in feet)
//   play.input.press(p, action, args)       THE entry for humans and AI: -> { ok, reason, buffered }
//   play.input.holdFor(p, action, s)        an AI holds a key for s seconds (the shot: tap vs hold)
//   play.input.held(p, action) -> s | -1    how long the key has been down (-1 = up)
//   play.input.releasedAt(p, action)        sim time the key came up (or null)
//   play.input.setAim(p, aim)               AI aim for this frame: an angle or { x, y }
//   play.input.aim(p) -> { ang, x, y, src } src 'mouse' | 'face' | 'set' | 'context'
//   play.input.addFilter(fn) -> off()       fn(p, engineInput, play) -> engineInput  (move.js: speeds, facing)
//   play.input.record(on), log, buffered(p) recording for the dev replay; the pending buffered press
//   play.input.abilityKeys = true           C V B T G in the source struct press the Styles slots (layer.activate with
//                                           the press buffer) - off by default: main.js presses them itself today
//
// Directive 09 §16.5 (docs/anime/abilities-audit.md): the buffer covers a human's press refused 'busy' too (a matrix X
// cell: an ability holding the slot, a pass's recovery, an ankle break's last frames), so dash -> dunk, ability ->
// shot and the like fire when the slot is given back instead of being dropped. The ability keys pressed through here
// (abilityKeys) carry the Styles layer's press buffer ({ buffer: true }, parity input.buffer): an ability pressed
// slightly early fires when it becomes legal. A direct layer.activate is buffered only when it asks ({ buffer }) or
// the athlete was given one (layer.abilities.setBuffer: main.js's call) - so scripted callers that press every frame
// and read the result keep their meaning. AI presses are untouched (their own pacing; seed-stable gates).
//
// Every frame (hooks.inputs, BEFORE the Styles gate): the human's keys -> presses (in parity 'input.priority' order),
// the legacy AI bridge (AIBrain / TeamBrain engine moves -> presses, only for actions that are registered), then
// commit(): each athlete's world.frameInputs entry loses what a registered action `takes` from the engine (swipes,
// arrows, the engine shot...) and goes through the filters. With no action registered the input is left as it was.
import { P } from '../parity/index.js';
import { INPUT, REASON, CELL, EV, norm } from './contracts.js';
import { getAction, listActions } from './actions.js';

// keys -> abstract actions (the anime page's keys kept; docs/ANIME.md). Contextual ones decide at the press.
// B:Z: K held = a shot, K tapped = a pump fake (shoot.js decides at the release, parity 'shoot.tapMax'); J is a
// direct pump fake kept from the street game (B:Z has none). A wall pass is a shot aimed at a wall (no key).
export const BINDINGS = Object.freeze({
  KeyK: 'shoot|steal', KeyJ: INPUT.PUMP_FAKE, Space: INPUT.JUMP, KeyE: 'pass|requestBall',
  KeyL: 'dribbleStick', KeyQ: INPUT.FACE_LOCK,
  ArrowUp: 'dribbleArrow', ArrowDown: 'dribbleArrow', ArrowLeft: 'dribbleArrow', ArrowRight: 'dribbleArrow',
  // (C V B T G: the Styles layer's ability keys, pressed by main.js's own hook - listed for the docs only)
  KeyC: INPUT.A1, KeyV: INPUT.A2, KeyB: INPUT.A3, KeyT: INPUT.ZONE, KeyG: INPUT.AWAKEN,
});
export const ARROW_DIR = Object.freeze({ ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } });
const HOLD_KEYS = { KeyK: INPUT.SHOOT };

export function createInput(play) {
  const humans = new Map(), filters = [], claims = new Map();
  const now = () => play.now();
  let recording = false;
  const I = {
    log: [],
    abilityKeys: false,
    setHuman(p, source) { if (source) humans.set(p, source); else humans.delete(p); },
    isHuman(p) { return humans.has(p); },
    record(on = true) { recording = !!on; if (on) I.log.length = 0; },
    addFilter(fn) { filters.push(fn); return () => { const i = filters.indexOf(fn); if (i >= 0) filters.splice(i, 1); }; },

    press(p, action, args = {}) {
      const rec = play.rec(p);
      if (recording) I.log.push({ t: now(), who: p.anime?.key ?? p.name, action, args: plain(args) });
      if (action === INPUT.SHOOT_UP) { I.release(p, INPUT.SHOOT); return { ok: true }; }
      if (!getAction(action)) return { ok: false, reason: REASON.NOT_BUILT };
      const r = play.actions.start(p, action, args);
      if (r.ok) { if (rec.buf?.action === action) rec.buf = null; return r; }
      // (a human's press refused 'busy' by a matrix X cell waits too: stepBuffer keeps a busy press until input.buffer)
      if (r.cell === CELL.BUFFER || (r.reason === REASON.NO_BALL && play.ballIncoming(p)) || (r.reason === REASON.BUSY && r.cell === CELL.REFUSE && humans.has(p))) {
        rec.buf = { action, args, t: now() };
        play.emit(EV.ACT_BUFFER, { who: p, act: action, state: 'buffered', reason: r.reason });
        return { ...r, buffered: true };
      }
      return r;
    },
    holdFor(p, action, s) { const rec = play.rec(p); rec.held[action] = now(); rec.holdUntil[action] = now() + s; },
    release(p, action) { const rec = play.rec(p); if (rec.held[action] != null) { rec.held[action] = null; rec.holdUntil[action] = null; rec.released[action] = now(); } },
    held(p, action) { const t0 = p?.play?.held?.[action]; return t0 == null ? -1 : now() - t0; },
    releasedAt(p, action) { return p?.play?.released?.[action] ?? null; },
    buffered(p) { return p?.play?.buf ? { ...p.play.buf } : null; },
    setAim(p, aim) { play.rec(p).aimSet = { aim, t: now() }; },
    aim(p) { return p?.play?.aim || contextAim(p); },

    // every substep (the play stage): the buffered press, and AI holds running out
    stepBuffer() {
      const t = now(), life = P('input.buffer');
      for (const p of play.world.athletes) {
        const rec = p.play; if (!rec) continue;
        for (const [a, until] of Object.entries(rec.holdUntil)) if (until != null && t >= until - 1e-9) I.release(p, a);
        const B = rec.buf; if (!B) continue;
        // a press whose key is still held (K through a dribble burst) waits until it can start, up to input.bufferHeld
        // ... and a human's pass pressed in a dribble move waits for the burst to end (directive 09 section 16.5,
        // "dribble into pass"): input.bufferPass
        const live = rec.held?.[B.action] != null ? Math.max(life, P('input.bufferHeld'))
          : B.action === INPUT.PASS && humans.has(p) && play.actions.is(p, 'dribble') ? Math.max(life, P('input.bufferPass')) : life;
        if (t - B.t > live + 1e-9) { rec.buf = null; play.emit(EV.ACT_BUFFER, { who: p, act: B.action, state: 'dropped', reason: REASON.EXPIRED }); continue; }
        const r = play.actions.start(p, B.action, B.args, { quiet: true });
        if (r.ok) { rec.buf = null; play.emit(EV.ACT_BUFFER, { who: p, act: B.action, state: 'fired', after: t - B.t }); }
        else if (r.cell !== CELL.BUFFER && !(r.reason === REASON.NO_BALL && play.ballIncoming(p)) && r.reason !== REASON.BUSY) {
          rec.buf = null; play.emit(EV.ACT_BUFFER, { who: p, act: B.action, state: 'dropped', reason: r.reason });
        }
      }
    },

    // hooks.inputs: presses, then the engine inputs
    // anime-34 (play/challenge.js): a claim takes a human's raw key frame for itself (a QTE, a vote): fn(p, raw, t);
    // his presses don't start actions while it holds. -> off()
    claim(p, fn) { claims.set(p, fn); return () => { if (claims.get(p) === fn) claims.delete(p); }; },
    claimed(p) { return claims.has(p); },
    frame() {
      const t = now();
      for (const p of play.world.athletes) {
        const rec = play.rec(p), src = humans.get(p), cl = src && claims.get(p);
        if (cl) { try { cl(p, src() || {}, t); } catch (e) { play.report?.(e, 'input claim'); } rec.aim = computeAim(p, rec, src, t); continue; }
        if (src) humanFrame(p, rec, src() || {}, t);
        else if (!p.ctrl?.playBrain) legacyFrame(p, rec);
        rec.aim = computeAim(p, rec, src, t);
      }
      I.commit();
    },
    commit() {
      const take = takes();
      for (const p of play.world.athletes) {
        const base = play.world.frameInputs.get(p);
        if (!base) continue;
        let out = base;
        if (take.any) {
          out = { ...base };
          if (take.moves.size && base.moves?.length) out.moves = base.moves.filter((m) => !take.moves.has(m));
          if (take.arrows) out.arrows = [];
          if (take.def) delete out.def;
          if (take.shot) { out.chooseShot = false; out.shootHeld = false; }
          if (take.pass) { delete out.passTo; out.pass = 0; }
        }
        for (const f of filters) out = f(p, out, play) || out;
        if (out !== base) play.world.frameInputs.set(p, out);
      }
    },
    reset() { humans.clear(); claims.clear(); I.log.length = 0; },
  };

  // what the registered actions take from the engine
  function takes() {
    const t = { any: false, moves: new Set(), arrows: false, def: false, shot: false, pass: false, hands: false };
    for (const id of listActions()) {
      const k = getAction(id).takes || {};
      for (const m of k.moves || []) t.moves.add(m);
      if (k.arrows) t.arrows = true; if (k.def) t.def = true; if (k.shot) { t.shot = true; t.moves.add('shot'); }
      if (k.pass) { t.pass = true; t.moves.add('pass'); } if (k.hands) t.hands = true;
    }
    t.any = t.moves.size > 0 || t.arrows || t.def || t.shot || t.pass;
    return t;
  }

  // the steal key just won the ball (K is steal without the ball, shoot / pump fake with it): for input.stealGuard
  // seconds after the ball arrives, another K tap is still "steal" - it is dropped, not turned into a pump fake that
  // would root the player (the user's bug, 2026-12-05: "when I steal the ball it doesn't let me move"). Each dropped
  // tap keeps the guard up, so it lasts as long as the mashing does and ends input.stealGuard after the last tap.
  function stealGuard(p, rec, t) {
    const g = P('input.stealGuard');
    if (!(g > 0) || rec.stealPressT == null) return false;
    const T = play.ball?.transfers, last = T && T[T.length - 1];
    if (!last || last.to !== p || !last.teamChange || last.t < rec.stealPressT - 1e-9 || last.t - rec.stealPressT > 1) return false;
    if (t - Math.max(last.t, rec.stealGuardT ?? -Infinity) >= g) return false;
    rec.stealGuardT = t;
    return true;
  }
  function humanFrame(p, rec, raw, t) {
    const down = raw.down || new Set(), list = [], abilityList = [];
    for (const code of raw.pressed || []) {
      const b = BINDINGS[code];
      if (!b) continue;
      if (b === 'shoot|steal') {
        if (!p.ball) { rec.stealPressT = t; rec.stealGuardT = null; list.push([INPUT.STEAL, {}]); }
        else if (!stealGuard(p, rec, t)) { rec.held.shoot = t; list.push([INPUT.SHOOT, {}]); }
      }
      else if (b === 'pass|requestBall') list.push([p.ball ? INPUT.PASS : INPUT.REQUEST, {}]);
      else if (b === 'dribbleArrow') {
        const d = ARROW_DIR[code];
        if (rec.chord) { rec.chord.dir = norm(rec.chord.dir.x + d.x, rec.chord.dir.y + d.y); }
        else rec.chord = { dir: { ...d }, t };
      } else if (b === 'dribbleStick') { const s = play.world.frameInputs.get(p)?.dir || { x: 0, y: 0 }; list.push([INPUT.DRIBBLE, { dir: s.x || s.y ? norm(s.x, s.y) : null, src: 'stick' }]); }
      else if ([INPUT.A1, INPUT.A2, INPUT.A3, INPUT.ZONE, INPUT.AWAKEN].includes(b)) {
        // (opt-in: the Styles' keys from the source struct, with the press buffer; the stick aims them)
        if (I.abilityKeys && play.layer?.activate) { const s = play.world.frameInputs.get(p)?.dir; abilityList.push([b, { dir: s && (s.x || s.y) ? { x: s.x, y: s.y } : undefined, buffer: true }]); }
        continue;
      } else if (b === INPUT.FACE_LOCK) continue;
      else if (b === INPUT.JUMP && p.ball) list.push([finishFor(p) || INPUT.JUMP, {}]);   // Space with the ball: layup / dunk in the paint
      else list.push([b, {}]);
    }
    if (rec.chord && t - rec.chord.t >= P('input.chord') - 1e-9) { list.push([INPUT.DRIBBLE, { dir: rec.chord.dir, src: 'arrows' }]); rec.chord = null; }
    rec.faceLock = down.has('KeyQ');
    if (raw.mouse) rec.mouse = raw.mouse;
    rec.aim = computeAim(p, rec, true, t);        // this frame's mouse aims this frame's presses (a pass on click)
    // abilities first (input.priority puts 'ability' at the top), then the universal presses
    for (const [slot, intent] of abilityList) { try { play.layer.activate(p, slot, intent); } catch (e) { play.report?.(e, 'ability key'); } }
    for (const [a, args] of byPriority(list)) I.press(p, a, args);
    // releases after presses: a tap that goes down and up inside one frame is still a tap (a pump fake), not a hold
    for (const code of raw.released || []) { const a = HOLD_KEYS[code]; if (a) I.release(p, a); }
  }
  // the finish Space starts with the ball: 'layup' | 'dunk', or null for a plain jump
  function finishFor(p) { const k = play.finish?.kind?.(p); return k === 'layup' || k === 'dunk' ? k : null; }
  // AIBrain / TeamBrain: their engine moves become presses of registered actions that claim them (def.legacy)
  function legacyFrame(p, rec) {
    const inp = play.world.frameInputs.get(p); if (!inp) return;
    const legacy = new Map();
    for (const id of listActions()) for (const m of getAction(id).legacy || []) legacy.set(m, id);
    if (!legacy.size) return;
    const list = [];
    for (const m of inp.moves || []) { let a = legacy.get(m); if (a === INPUT.JUMP && p.ball) a = finishFor(p) || a; if (a) list.push([a, { legacy: m }]); }
    if (inp.arrows?.length && legacy.has('arrows')) { let x = 0, y = 0; for (const c of inp.arrows) { const d = ARROW_DIR[c]; if (d) { x += d.x; y += d.y; } } if (x || y) list.push([legacy.get('arrows'), { dir: norm(x, y), legacy: 'arrows' }]); }
    if (inp.passTo && legacy.has('passTo')) list.push([legacy.get('passTo'), { who: inp.passTo.who || null, x: inp.passTo.x, y: inp.passTo.y, legacy: 'passTo' }]);
    for (const [a, args] of byPriority(list)) I.press(p, a, args);
  }
  function byPriority(list) {
    if (list.length < 2) return list;
    const pr = P('input.priority'), rank = (a) => { const i = pr.indexOf(a); return i < 0 ? pr.length : i; };
    return list.map((x, i) => [x, i]).sort((a, b) => rank(a[0][0]) - rank(b[0][0]) || a[1] - b[1]).map((x) => x[0]);
  }
  function computeAim(p, rec, human, t) {
    if (rec.aimSet && t - rec.aimSet.t < 1e-9) {
      const a = rec.aimSet.aim;
      if (typeof a === 'number') return { ang: a, x: null, y: null, src: 'set' };
      if (a && a.x != null) return { ang: Math.atan2(a.y - p.pos.y, a.x - p.pos.x), x: a.x, y: a.y, src: 'set' };
    }
    if (human && rec.mouse && t - rec.mouse.t <= P('input.mouseIdle')) return { ang: Math.atan2(rec.mouse.y - p.pos.y, rec.mouse.x - p.pos.x), x: rec.mouse.x, y: rec.mouse.y, src: 'mouse' };
    if (human && rec.faceLock) { const h = play.attackHoop(p); if (h) return { ang: Math.atan2(h.y - p.pos.y, h.x - p.pos.x), x: h.x, y: h.y, src: 'face' }; }
    return contextAim(p);
  }
  function contextAim(p) {
    if (p.ball) { const h = play.attackHoop(p); if (h) return { ang: Math.atan2(h.y - p.pos.y, h.x - p.pos.x), x: h.x, y: h.y, src: 'context' }; }
    const b = play.gameBall();
    if (b && b !== p.ball) return { ang: Math.atan2(b.y - p.pos.y, b.x - p.pos.x), x: b.x, y: b.y, src: 'context' };
    return { ang: p.facing ?? 0, x: null, y: null, src: 'context' };
  }
  return I;
}

const plain = (o) => { const out = {}; for (const [k, v] of Object.entries(o || {})) out[k] = v && typeof v === 'object' ? (v.name ?? (v.x != null ? { x: v.x, y: v.y } : '[obj]')) : v; return out; };
