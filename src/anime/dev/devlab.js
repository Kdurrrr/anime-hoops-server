// The QA lab behind the dev panel (request 14 s.22): the controls and the scenario generator as plain functions, so
// the panel (dev/panel.js), the console (anime.devlab), tools/anime-campaign.py --devlab and the headless tests
// (tests/q14-devlab.test.js) all drive the same code. Developer-only: the single-player page installs it with the
// panel; the multiplayer page (net-main.js) has neither, and every call that changes the game refuses unless the
// layer's DEV switch is on (the panel turns it on while it is open; a test or the campaign sets layer.dev.on).
//
// It changes the game only through the game's own APIs (layer.dev, layer.engine, layer.abilities, play.input,
// play.dribble, playAI, live) and never a rule. Every hook it installs is inert until a control is used, so a page
// nobody touched plays exactly as before.
//
//   const lab = createDevLab(anime)      anime: window.anime, or a test's shim { world, layer, play, playAI, balls,
//                                        hooks, player, match, tick(n) }
//   resources   lab.setMeter(p, 'awaken'|'zone', v 0..1)  lab.setCharges(p, n)  lab.charges(p)
//               lab.stamina(): { ok: false } - there is no stamina in the anime game (parity/index.js refuses it)
//   placement   lab.spot(name) -> { x, y } (SPOT_NAMES, from the hoop you attack)  lab.place(who, spotOrXY, face?)
//               who: an athlete, 'you', 'rival', 'mate'
//   ball        lab.give(p)   lab.throwBall({ x, y, z, vx, vy, vz })  a loose ball from that point at that velocity
//   rival       lab.rivalMode('ai' | 'stand' | 'press' | 'steal')     (press / steal need the play layer's brain)
//   time        lab.pause(on)  lab.step(n)  lab.slow(k)  lab.time -> { paused, slow, steps }
//   cinematic   lab.cine() (the running live cinematic)  lab.replay(id?)  lab.seek(t)  lab.cinePause(on)
//   look        lab.fx(key, on) / lab.fxState()   keys FX_KEYS (fx/quality.js DEVFX + the live cinematics' switches)
//   inspect     lab.ballInfo()  lab.reach(p)  (the panel draws them with its 'volumes' overlay)
//   scenarios   lab.scenarios(abilityId) -> the s.22 list A-J for that ability, each { id, name, relevant, why, role }
//               lab.setup(id, { ability }) -> { slot, give, holder, ... }   the scene set in the running game
//               await lab.run(ability, id, { secs, tick }) -> { verdict, events, steals, blocks, ... }
//               await lab.runAll(ability, opts) -> the reports of every relevant scenario
import { DEV, getAbility, listAbilities, getStyle } from '../core/index.js';
import { DEVFX } from '../fx/quality.js';
import { EV } from '../play/contracts.js';

export const SPOT_NAMES = ['rim', 'paint', 'top 3', 'wing 3', 'corner 3', 'half court', 'own half'];
const SPOTS = {
  rim: (h) => ({ x: h.x + h.dir * 4, y: h.y + 1 }),
  paint: (h) => ({ x: h.x + h.dir * 11, y: h.y + 4 }),
  'top 3': (h) => ({ x: h.x + h.dir * 26, y: h.y }),
  'wing 3': (h) => ({ x: h.x + h.dir * 18.5, y: h.y - 18 }),
  'corner 3': (h) => ({ x: h.x + h.dir * 3, y: h.y + 22.4 }),
  'half court': (h) => ({ x: h.x + h.dir * 41.5, y: h.y }),
  'own half': (h) => ({ x: h.x + h.dir * 62, y: h.y - 6 }),
};
export const FX_KEYS = ['aura', 'particles', 'trails', 'lighting', 'distortion', 'camera', 'sound', 'debris', 'craters'];
// what each switch also turns off in the live cinematics (live/index.js opt and its effect layers)
const LIVE_OPT = { camera: ['camera'], lighting: ['light'], sound: ['sound'], craters: ['craters'], particles: ['particles'] };
const LIVE_LAYERS = { aura: ['aura', 'energy'], debris: ['debris'], craters: ['crater'], lighting: ['light'], distortion: ['waves'], particles: ['sparks', 'dust', 'mist'] };
export const RIVAL_MODES = ['ai', 'stand', 'press', 'steal'];
// the s.22 scenarios
export const SCENARIOS = [
  ['A', 'open court'], ['B', 'opponent directly ahead'], ['C', 'opponent to the side'], ['D', 'opponent behind'],
  ['E', 'opponent attempts a steal'], ['F', 'opponent uses a special defensive ability'], ['G', 'near the court boundary'],
  ['H', 'during another compatible action'], ['I', 'insufficient resources'], ['J', 'interrupted during an eligible phase'],
];
const BUS = ['ability:start', 'ability:phase', 'ability:fail', 'ability:commit', 'ability:resolve', 'ability:cancel', 'ability:end', 'ability:buffer',
  'ball:block', 'ball:intercept', 'possession', 'play:act.steal', 'play:steal', 'play:act.block', 'play:block', 'play:ball.score', 'play:dunk.impact', 'status:apply'];
const KEY_OF = { a1: 'KeyC', a2: 'KeyV', a3: 'KeyB', zone: 'KeyT', awaken: 'KeyG' };
const DEF_STYLE = 'lock';                       // scenario F's rival: the defensive Style (lock's seal / Unbreakable)
const NEAR_SCENES = new Set(['B', 'C', 'D', 'F']); // the scenes with the rival near you (ahead / beside / behind)

export function createDevLab(anime) {
  if (anime.devlab) return anime.devlab;
  const L = () => anime.layer || null, E = () => anime.layer?.engine || null, PL = () => anime.play || null;
  const you = () => anime.player || null;
  const others = (pred) => { const p = you(), e = E(); if (!p || !e) return []; return e.participants().filter((q) => q !== p && pred(q)); };
  const rival = () => anime.match?.opponent || others((q) => !E().sameTeam(p0(), q))[0] || null;
  const p0 = () => you();
  const mate = () => others((q) => E().sameTeam(p0(), q))[0] || null;
  const who = (w) => (w === 'you' ? you() : w === 'rival' ? rival() : w === 'mate' ? mate() : w);
  const need = () => { if (!DEV.on) throw new Error('dev switch is off (open the dev panel)'); };
  const Pv = (k, p) => { try { return PL()?.P?.(k, p); } catch { return undefined; } };
  const S = { paused: false, steps: 0, slow: 1, mode: 'ai', detached: null, stealT: 0, interrupt: null, rec: null, fxSaved: null };

  // ---------------------------------------------------------------- resources
  function setMeter(p, which, v) {
    need(); const l = L(); if (!l || !p?.anime?.style) return false;
    return l.dev.refill(p, which, Math.max(0, Math.min(1, +v || 0)));
  }
  function charges(p) { const d = PL()?.dribble; return d?.charges ? d.charges(p) : null; }
  function setCharges(p, n) {
    need(); const pl = PL(); if (!pl?.dribble?.charges || !p) return false;
    pl.dribble.charges(p);                                       // (makes the record at its maximum)
    const c = p.play?.charges; if (!c) return false;
    c.n = Math.max(0, Math.min(c.max, Math.round(n)));
    // the regen clock as a spend would leave it (dribble.js spend): empty waits the long refill, partial the short one
    const t = pl.now(), empty = Pv('dribble.regen.empty', p) ?? 3, part = Pv('dribble.regen.partial', p) ?? 2;
    c.runFrom = c.n < c.max ? t : null; c.refillAt = c.n >= c.max ? null : t + (c.n === 0 ? empty : part);
    pl.emit?.(EV.CHARGES, { who: p, n: c.n, max: c.max, refillAt: c.refillAt, why: 'dev' });
    return true;
  }
  const stamina = () => ({ ok: false, reason: 'no stamina in the anime game (parity/index.js refuses stamina keys)' });

  // ---------------------------------------------------------------- placement and the ball
  const hoop = (p = you()) => E()?.attackHoop?.(p) || anime.hoops?.[0];
  const spot = (name, p = you()) => { const h = hoop(p), f = SPOTS[name]; return h && f ? f(h) : null; };
  function place(w, at, face = null) {
    need(); const p = who(w), e = E(); if (!p || !e) return false;
    const pt = typeof at === 'string' ? spot(at) : at; if (!pt) return false;
    const f = face == null ? Math.atan2(hoop(p).y - pt.y, hoop(p).x - pt.x) : typeof face === 'number' ? face : Math.atan2(face.y - pt.y, face.x - pt.x);
    e.blink(p, pt.x, pt.y, { anywhere: true, stop: true, face: f });
    return true;
  }
  function give(w) {
    need(); const p = who(w), e = E(); if (!p || !e) return 'none';
    const h = e.holderOf();
    if (h === p) return 'has';
    if (h) { const r = e.steal(h, p, { anyPhase: true, teammate: true, shooting: true, how: 'dev' }); return r.ok ? 'stolen' : r.reason; }
    const b = e.looseBalls()[0] || anime.balls.find((q) => !q.heldBy);
    if (b) { const r = e.grab(p, b, { anyPhase: true, how: 'dev' }); return r.ok ? 'grab' : r.reason; }
    return 'none';
  }
  // a loose ball from a point at a velocity (ft, ft/s): the holder lets it go (the engine's drop), then the free ball is
  // put there - from the next substep the ball physics, the rims and the loose-ball rules take it as any other
  function throwBall({ x, y, z = 4, vx = 0, vy = 0, vz = 0 } = {}) {
    need(); const e = E(); if (!e) return false;
    const h = e.holderOf(); if (h) e.dropBall(h, { vx: 0, vy: 0, vz: 0 }, 'dev');
    const b = e.looseBalls()[0] || anime.balls.find((q) => !q.heldBy); if (!b) return false;
    const p = you();
    b.x = Number.isFinite(x) ? x : p.pos.x; b.y = Number.isFinite(y) ? y : p.pos.y; b.z = Math.max(0.4, +z || 0);
    b.vx = +vx || 0; b.vy = +vy || 0; b.vz = +vz || 0;
    return true;
  }

  // ---------------------------------------------------------------- the rival's behaviour
  function rivalMode(mode) {
    need(); if (!RIVAL_MODES.includes(mode)) throw new Error(`rivalMode: ${mode}?`);
    const q = rival(), ai = anime.playAI; S.mode = mode;
    if (!q) return { ok: false, reason: 'no rival' };
    if (mode === 'stand') { if (ai?.isAI?.(q)) { ai.detach(q); S.detached = q; } }
    else if (S.detached === q && ai) { ai.attach(q, { takeover: true }); S.detached = null; }
    if (ai?.setDifficulty) ai.setDifficulty(mode === 'press' || mode === 'steal' ? { base: 'hard', stealRush: 0.6, gap: 2.4 } : ai.difficulty || 'normal', q);
    if ((mode === 'press' || mode === 'steal') && !ai) return { ok: true, mode, note: 'no play AI on this page: the rival plays as usual' };
    return { ok: true, mode };
  }

  // ---------------------------------------------------------------- hooks (inert unless a control is set)
  const H = anime.hooks;
  H.freeze.push(() => { if (!S.paused) return S.slow; if (S.steps > 0) { S.steps--; return S.slow; } return 0; });
  H.inputs.push((world) => {
    const q = rival(), p = you();
    if (S.mode === 'stand' && q) world.frameInputs.set(q, { dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false, walk: false, hold: false, protect: false });
    // steal attempts: the rival reaches through the same press a person has, whenever you hold the ball in reach
    const pl = PL();
    if (S.mode === 'steal' && q && p?.ball && pl?.input?.press) {
      const t = pl.now(), d = Math.hypot(p.pos.x - q.pos.x, p.pos.y - q.pos.y);
      if (t >= S.stealT && d < (Pv('steal.range', q) ?? 4.5) * 1.4) { pl.input.setAim?.(q, { x: p.pos.x, y: p.pos.y }); pl.input.press(q, 'steal', {}); S.stealT = t + 0.6; }
    }
    // scenario J: the interruption lands the frame after the ability started (a stun: the game's own cancel path)
    const I = S.interrupt;
    if (I && I.armed && !I.done && E()) { I.done = true; I.res = !!E().stun(I.p, I.dur, { by: rival(), source: 'dev', name: 'DEV STUN' }); }
  });

  // ---------------------------------------------------------------- time
  const pause = (on = !S.paused) => { S.paused = !!on; S.steps = 0; cinePause(S.paused); return S.paused; };
  const step = (n = 1) => { S.paused = true; S.steps += Math.max(1, n | 0); const c = cine(); if (c) anime.live.seek(c.T + n / 60); return S.steps; };
  const slow = (k = 1) => { S.slow = Math.max(0.05, Math.min(1, +k || 1)); return S.slow; };

  // ---------------------------------------------------------------- the live cinematic (live/index.js; the live lab's calls)
  const cine = () => anime.live?.state?.() || null;
  function replay(id = null) {
    const lv = anime.live; if (!lv) return false;
    const sid = id || lv.stats?.last || L()?.styleOf?.(you())?.id;
    if (!sid || !lv.scripts?.[sid]) return false;
    return !!lv.play(sid, you(), { kind: 'lab', at: 0 });
  }
  const seek = (t) => { const lv = anime.live; if (!lv?.state?.()) return false; lv.seek(t); lv.pause(true); return true; };
  function cinePause(on) { const lv = anime.live; if (lv?.state?.()) lv.pause(!!on); }

  // ---------------------------------------------------------------- presentation switches
  function fx(k, on) {
    if (!FX_KEYS.includes(k)) throw new Error(`fx: ${k}?`);
    DEVFX[k] = !!on;
    const lv = anime.live;
    if (lv) {
      for (const o of LIVE_OPT[k] || []) lv.opt[o] = !!on;
      for (const l of LIVE_LAYERS[k] || []) lv.layers[l] = !!on;
    }
    return DEVFX[k];
  }
  const fxState = () => Object.fromEntries(FX_KEYS.map((k) => [k, DEVFX[k] !== false]));
  const fxReset = () => { for (const k of FX_KEYS) fx(k, true); };

  // ---------------------------------------------------------------- inspect
  function ballInfo() {
    const e = E(); if (!e) return null;
    const h = e.holderOf(), st = PL()?.ball?.state?.() || null;
    const out = { holder: h ? (h === you() ? 'you' : h.name || '?') : null, state: st?.state ?? null, reserved: st?.reserved?.who?.name ?? null, flight: !!st?.flight };
    if (h?.ball) {
      const b = h.ball, hp = h.handPos || {};
      let best = null;
      for (const s of ['-1', '1']) { const a = hp[s]; if (!a) continue; const d = Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)); if (!best || d < best.d) best = { s, a, d }; }
      out.ball = { x: b.x, y: b.y, z: b.z }; out.who = h;
      if (best) { out.hand = best.s === '1' ? 'right' : 'left'; out.anchor = { x: best.a.x, y: best.a.y, z: best.a.z ?? 0 }; out.gap = best.d; }
    } else {
      const b = e.looseBalls()[0] || anime.balls.find((q) => !q.heldBy);
      if (b) out.ball = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz };
    }
    return out;
  }
  const reach = (p) => ({ steal: Pv('steal.range', p) ?? null, stealCone: Pv('steal.cone', p) ?? null, blockR: Pv('block.r', p) ?? null, blockTop: Pv('block.reach', p) ?? null, blockZ0: Pv('block.z0', p) ?? null });

  // ---------------------------------------------------------------- scenarios (s.22 A-J)
  function abilityOf(id) { const ab = typeof id === 'string' ? getAbility(id) : id; if (!ab) throw new Error(`no ability ${id}`); return ab; }
  // who has the ball for this ability: 'ball' you (own / team; 'any' unless it is a defender's move), 'defense' the
  // rival (opp, or no ball and an opponent as the target, or a defender's move - a block, a steal, an intercept -
  // that declares no ball rule: VALENTINE's Sky Block refuses with the ball in its check), 'loose' a loose ball near
  // you (no ball, a loose / air ball as the target), else 'off' (the rival holds it: where the scene puts him - ahead,
  // beside, behind - or far away in the open-court scenes)
  const DEF_TARGETS = new Set(['ballCarrier', 'opponentInFront', 'nearestOpponent', 'lastAffected']);
  const DEF_CATS = new Set(['block', 'steal', 'defense', 'intercept']);
  const roleOf = (ab) => {
    const b = ab.requires?.ball ?? 'any', k = ab.target?.kind;
    if (b === 'opp') return 'defense';
    if (b === 'none') return DEF_TARGETS.has(k) ? 'defense' : k === 'looseBall' || k === 'airBall' ? 'loose' : 'off';
    if (b === 'any' && (DEF_CATS.has(ab.ai?.cat) || DEF_TARGETS.has(k))) return 'defense';
    return 'ball';
  };
  function scenarios(id) {
    const ab = abilityOf(id), role = roleOf(ab), awk = ab.kind === 'awakened' || ab.kind === 'ultimate' || !!ab.requires?.awakened;
    return SCENARIOS.map(([sid, name]) => {
      let relevant = true, why = '';
      if (sid === 'E' && role !== 'ball') { relevant = false; why = 'you do not hold the ball for this ability: nothing to steal'; }
      if (sid === 'F' && !getStyle(DEF_STYLE)) { relevant = false; why = `no defensive Style '${DEF_STYLE}' registered`; }
      if (sid === 'I') why = awk ? 'no Awakening meter, then pressed twice' : 'pressed twice: the second on cooldown / out of uses; no dribble charges';
      if (sid === 'J') why = 'a stun the frame after it starts (cancelOn stun before commit; interruptible after)';
      return { id: sid, name, ability: ab.id, role, awakened: awk, relevant, why };
    });
  }
  // the slot the ability is pressed on: its own slot if you have it, else one use of it on C (the panel's ABILITY row)
  function slotFor(ab, { awaken = true } = {}) {
    const l = L(), p = you();
    if (ab.style && L().styleOf(p)?.id !== ab.style && anime.setStyle) anime.setStyle(ab.style);
    const awk = ab.kind === 'awakened' || ab.kind === 'ultimate' || !!ab.requires?.awakened;
    if (awk && awaken) { l.dev.refill(p, 'awaken', 1); if (!l.state(p)?.awaken?.active) l.activate(p, 'awaken', {}); }
    const s = l.state(p);
    for (const k of ['a1', 'a2', 'a3']) { const v = s?.slots?.[k]; if (v && (v.id === ab.id || v.followup?.id === ab.id)) return k; }
    return l.abilities.override(p, 'a1', ab.id, { uses: 1, tag: 'dev' }) ? 'a1' : null;
  }
  function setup(sid, { ability = null } = {}) {
    need();
    const l = L(), e = E(), p = you(); let q = rival();
    if (!l || !e || !p) throw new Error('no game running');
    const ab = ability ? abilityOf(ability) : null, role = ab ? roleOf(ab) : 'ball';
    const M = anime.playMatch;
    if (M && M.state !== 'live' && M.setState) { try { M.setState('live', 'devlab'); } catch { /* (fine) */ } }
    if (M && M.clock != null && M.clock < 60) M.clock = 300;
    S.interrupt?.off?.(); S.interrupt = null; S.stealT = 0;
    // a clean start: what was still running from the last scene is cancelled (the layer's own cancel path)
    for (const a of [p, q]) if (a?.anime) for (const r of l.abilities.running(a) || []) if (!r.done) l.abilities.cancelRun(r, 'dev setup');
    if (sid === 'F' && anime.setRivalStyle && getStyle(DEF_STYLE)) { anime.setRivalStyle(DEF_STYLE); q = rival(); }
    l.dev.resetCooldowns(p); if (q?.anime?.style) { l.dev.resetCooldowns(q); if (sid === 'F') l.dev.refill(q, 'both', 1); }
    setCharges(p, sid === 'I' ? 0 : 99);
    const h = hoop(p), top = { x: h.x + h.dir * 24, y: h.y + 2 };
    const dx = h.x - top.x, dy = h.y - top.y, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
    const far = { x: h.x + h.dir * 70, y: h.y - 20 };
    const mode = { A: 'stand', B: 'ai', C: 'ai', D: 'ai', E: 'steal', F: 'ai', G: 'stand', H: 'stand', I: 'stand', J: 'stand' }[sid];
    if (!mode) throw new Error(`setup: scenario ${sid}?`);
    let me = top, them = null;
    if (sid === 'B' || sid === 'E' || sid === 'F') them = { x: top.x + ux * 4.5, y: top.y + uy * 4.5 };
    else if (sid === 'C') them = { x: top.x - uy * 4, y: top.y + ux * 4 };
    else if (sid === 'D') them = { x: top.x - ux * 4, y: top.y - uy * 4 };
    else if (sid === 'G') { const B = e.bounds(), side = Math.abs(B.y0 - h.y) < Math.abs(B.y1 - h.y) ? B.y0 + 2 : B.y1 - 2; me = { x: h.x + h.dir * 18, y: side }; them = far; }
    else them = far;
    if (role === 'defense') {
      // a defensive ability: the rival is the handler at the top, you are the one ahead / beside / behind / open
      const rel = { x: (them.x - top.x), y: (them.y - top.y) }, d = Math.hypot(rel.x, rel.y);
      const hand = sid === 'G' ? me : top;
      place(q, hand, h); give(q);
      place(p, d > 20 ? { x: hand.x + ux * 9, y: hand.y + uy * 9 } : { x: hand.x + rel.x, y: hand.y + rel.y }, hand);
    } else {
      place(p, me, h);
      if (q) place(q, them, me);
      // ('off': the rival holds the ball where the scene put him - B ahead, C beside, D behind, F ahead; far away
      // only in the open-court scenes - so an off-ball move that acts on a man has one to act on)
      if (role === 'off') { give(q); if (!NEAR_SCENES.has(sid)) place(q, far, me); }
      else if (role === 'loose') { give(p); throwBall({ x: me.x + ux * 6, y: me.y + uy * 6, z: 3, vz: 0 }); }
      else give(p);
    }
    for (const m of others((a) => e.sameTeam(p, a))) place(m, { x: h.x + h.dir * 30, y: h.y + 16 }, h);
    rivalMode(mode);
    const slot = ab ? slotFor(ab) : null;
    // J: armed here (so a real key press from outside - the campaign - is interrupted too): the ability's start arms
    // a stun that the inputs hook lands the next frame
    if (sid === 'J') {
      const I = S.interrupt = { p, dur: 0.6, armed: false, ab: ab?.id || null };
      I.off = l.bus.on('ability:start', (ev) => { if (ev.who === p && (!I.ab || ev.ab?.id === I.ab)) { I.armed = true; I.off?.(); } });
    }
    const hh = e.holderOf();
    return { scenario: sid, slot, role, mode, holder: hh === p ? 'me' : hh === q ? 'them' : hh ? 'other' : 'none' };
  }
  // the ability pressed as a person presses it: the key (main.js's listener -> layer.activate with the press buffer),
  // or, where there is no keyboard (the tests), that same call
  function press(slot) {
    const p = you();
    if (anime.takePresses && typeof dispatchEvent === 'function' && typeof KeyboardEvent === 'function' && KEY_OF[slot]) {
      dispatchEvent(new KeyboardEvent('keydown', { code: KEY_OF[slot], key: KEY_OF[slot].slice(3).toLowerCase() }));
      dispatchEvent(new KeyboardEvent('keyup', { code: KEY_OF[slot], key: KEY_OF[slot].slice(3).toLowerCase() }));
      return { ok: true, via: 'key' };
    }
    return { ...L().activate(p, slot, { buffer: true }), via: 'activate' };
  }
  // sim seconds pass: by the page's own frames (real time; the hidden-page fallback ticks), or tick(n) where asked
  async function advance(secs, tick, until = null) {
    if (until) { for (let k = 0; k < Math.ceil(secs / 0.1) && !until(); k++) await advance(0.1, tick); return; }
    if (tick) { const n = Math.max(1, Math.round(secs * 60)); if (typeof tick === 'function') tick(n); else anime.tick(n, 1 / 60); return; }
    const l = L(), t0 = l.now(), w0 = Date.now();
    while (l.now() - t0 < secs && Date.now() - w0 < secs * 4000 + 2000) {
      await new Promise((r) => setTimeout(r, 30));
      if (Date.now() - w0 > 250 && l.now() === t0 && anime.tick) anime.tick(1, 1 / 60);       // (a hidden page: no frames)
    }
  }
  function record(on) {
    const l = L();
    if (on) {
      const rec = S.rec = [], p = you(), q = rival(), offs = [];
      for (const ty of BUS) offs.push(l.bus.on(ty, (ev) => rec.push({
        t: +l.now().toFixed(3), ev: ty, me: ev?.who === p ? 'me' : ev?.who === q ? 'them' : ev?.who ? 'other' : '',
        ab: ev?.ab?.id ?? null, slot: ev?.slot ?? null, phase: ev?.phase ?? null, reason: ev?.reason ?? null, why: ev?.why ?? null,
        ok: ev && 'ok' in ev ? !!ev.ok : null, by: ev?.by === q ? 'them' : ev?.by === p ? 'me' : null, how: ev?.how ?? null, status: ev?.status?.id ?? null,
      })));
      rec.off = () => offs.forEach((o) => o());
      return rec;
    }
    const r = S.rec; S.rec = null; r?.off?.(); return r || [];
  }
  function verdict(rec, abId) {
    const mine = rec.filter((e) => e.me === 'me' && (!abId || !e.ab || e.ab === abId));
    const has = (ty) => mine.filter((e) => e.ev === ty);
    const st = has('ability:start'), fail = has('ability:fail'), can = has('ability:cancel'), res = has('ability:resolve');
    const parts = [];
    if (st.length) parts.push('ran' + (res.length ? ` (resolved ${res[0].ok ? 'ok' : 'miss'})` : '') + (can.length ? ` cancelled: ${can[0].why}` : ''));
    if (fail.length) parts.push(`refused: ${fail[fail.length - 1].reason}`);
    if (!parts.length) parts.push(has('ability:buffer').length ? 'buffered' : 'no answer');
    return parts.join('; ');
  }
  async function run(ability, sid, { secs = 1.8, tick = false } = {}) {
    const ab = abilityOf(ability), prevRival = sid === 'F' ? rival()?.anime?.style?.id ?? null : undefined;
    const info = setup(sid, { ability: ab });
    const p = you();
    if (!info.slot) return { ...info, ability: ab.id, verdict: 'no slot for it', events: [] };
    if (sid === 'I' && (ab.kind === 'awakened' || ab.kind === 'ultimate')) L().dev.refill(p, 'awaken', 0);
    await advance(0.25, tick);
    const rec = record(true), off = [];
    if (sid === 'H') { const pl = PL(); if (p.ball && pl?.input?.press) pl.input.press(p, 'dribble', { dir: 'left' }); else if (pl?.input?.press) pl.input.press(p, 'jump', {}); await advance(0.15, tick); }
    const p1 = press(info.slot);
    // I: the second press once the first use is over (its cooldown / spent use / spent charge is what refuses it)
    if (sid === 'I') { await advance(0.12, tick); await advance(4, tick, () => !L().abilities.running(p).some((r) => !r.done && r.ab.id === ab.id)); press(info.slot); }
    await advance(secs, tick);
    off.forEach((o) => o());
    const events = record(false), q = rival();
    const r = {
      ...info, ability: ab.id, pressed: p1.via, verdict: verdict(events, ab.id), events,
      stealTries: events.filter((e) => e.ev === 'play:act.steal').length, steals: events.filter((e) => e.ev === 'play:steal').length,
      blocks: events.filter((e) => e.ev === 'play:block' || e.ev === 'ball:block').length,
      interrupted: sid === 'J' ? { stunned: !!S.interrupt?.res, cancelled: events.some((e) => e.me === 'me' && e.ev === 'ability:cancel') } : undefined,
      after: { holder: E().holderOf() === p ? 'me' : E().holderOf() === q ? 'them' : E().holderOf() ? 'other' : 'none', bad: [p, q].filter((a) => a && !(Number.isFinite(a.pos.x) && Number.isFinite(a.pos.y))).length },
    };
    S.interrupt?.off?.(); S.interrupt = null;
    if (prevRival !== undefined && prevRival !== DEF_STYLE && anime.setRivalStyle) anime.setRivalStyle(prevRival);      // (F: the rival's own Style back)
    return r;
  }
  async function runAll(ability, opts = {}) {
    const out = [];
    for (const s of scenarios(ability)) if (s.relevant) out.push(await run(ability, s.id, opts));
    rivalMode('ai');
    return out;
  }
  // every ability of a Style (base and awakened) - what the panel's scenario row lists
  const abilities = (styleId) => listAbilities(styleId || L()?.styleOf?.(you())?.id).filter((a) => a.kind !== 'followup');

  const lab = {
    S, SPOT_NAMES, FX_KEYS, RIVAL_MODES, SCENARIOS,
    you, rival, mate, hoop, spot, place, give, throwBall, rivalMode,
    setMeter, setCharges, charges, stamina,
    pause, step, slow, get time() { return { paused: S.paused, steps: S.steps, slow: S.slow }; },
    cine, replay, seek, cinePause,
    fx, fxState, fxReset,
    ballInfo, reach,
    scenarios, setup, run, runAll, abilities, press, verdict,
    // the panel closing: everything back to the game as it was (time, rival, look)
    reset() { S.paused = false; S.steps = 0; S.slow = 1; S.interrupt?.off?.(); S.interrupt = null; if (S.mode !== 'ai' && DEV.on) { try { rivalMode('ai'); } catch { /* (fine) */ } } S.mode = 'ai'; fxReset(); cinePause(false); },
  };
  anime.devlab = lab;
  return lab;
}
