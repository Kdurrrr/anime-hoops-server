// Request 14 sections 16-17 (ability activation and targeting; docs/anime/core.md "Activation and targeting"):
// the forgiving front pick (touch radius, cones of at least 0.8 rad, fallen bodies skipped), the default acquisition
// window for "needs somebody" refusals (bounded, never past a cooldown), directional moves that run into open space
// (Counter Step, Time Skip Dribble, Phantom Step), reactive windows that open with no shot yet (Air Freeze, and a
// test window that fires when its trigger comes), the readable refusal text (HUD sentences, gates, follow-up expiry),
// presses held through a cinematic's last moment, the engine-move compatibility (moveBusy) and the ordinary pass that
// is never refused for lack of a receiver.
//   node tools/anime-test.mjs q14-activation
import { makeSim } from './harness.js';
import { registerAbility, getAbility, refusalText, needsBody, ACQUIRE_WINDOW, CINE_TAIL } from '../core/ability.js';
import { registerStyle } from '../core/style.js';
import { pickFront } from '../core/targeting.js';
import { moveBusy } from '../core/moves.js';
import { ACT } from '../play/contracts.js';
import { P } from '../parity/index.js';
import { opponentInFront } from '../styles/tatlis/court.js';
import '../styles/kingnyc/index.js';
import '../styles/vampire/index.js';
import '../styles/tatlis/index.js';
import '../styles/air/index.js';
import '../styles/eclipse/index.js';
import { COUNTER } from '../styles/kingnyc/config.js';
import { TSD } from '../styles/vampire/config.js';
import { PHANTOM } from '../styles/tatlis/config.js';
import { FREEZE } from '../styles/air/config.js';

const NO_STOP = { stopAtOver: false };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);

// ---------------------------------------------------------------- a small test Style (hidden)
const Q = { near: 'No opponent close enough!', noShot: 'No shot yet!' };
let trigger = false;
registerAbility({
  id: 'q14.grab', name: 'Q14 GRAB', kind: 'base', cooldown: 5,
  target: { kind: 'none' }, phases: [['go', 0.1]],
  check(ctx) { return ctx.engine.opponentsOf(ctx.p).some((q) => dist(q.pos, ctx.p.pos) <= 6) ? null : Q.near; },
});
registerAbility({
  id: 'q14.window', name: 'Q14 WINDOW', kind: 'base', cooldown: 7, whiff: 'full',
  target: { kind: 'none' }, phases: [['act', 0.1]],
  window: { dur: 0.6, reasons: [Q.noShot] },
  check() { return trigger ? null : Q.noShot; },
  start(ctx) { ctx.data.started = true; },
});
registerStyle({ id: 'q14test', name: 'Q14', hidden: true, slots: { a1: 'q14.grab', a2: 'q14.window' } });

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: r3(sim.layer.now()), reason: e.reason, text: e.text, cond: e.cond, state: e.state, rejected: !!e.rejected, open: !!e.open, window: !!e.window, id: e.ab?.id })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// a practice court: you (style) at D ft from the rim facing it; others stand where listed (team 1 by default)
async function court({ style, seed = 14, ball = true, play = false, D = 28, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style, ball, brain: () => ({ hold: true }) } });
  if (play && !sim.layer.play) sim.layer.play = sim.play;
  const p = sim.you; p.animeTeam = 0;
  try {
    if (!ball && play && p.ball) { sim.play.ball.loose(p, {}); for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); }
    const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y, f = Math.atan2(c.y - y, c.x - x);
    sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: f });
    p.facing = p.bodyFacing = f; p.vel.x = p.vel.y = 0;
    if (ball && play && !p.ball && !sim.world.athletes.some((a) => a.ball)) sim.play.ball.restart(p, {});
    const os = others.map((o) => {
      const q = sim.add({ name: o.name || 'D', x: o.x, y: o.y, brain: 'idle' });
      q.animeTeam = o.team ?? 1;
      sim.layer.engine.blink(q, o.x, o.y, { anywhere: true, stop: true, face: Math.atan2(y - o.y, x - o.x) });
      return q;
    });
    sim.run(0.3, null, NO_STOP);
    return await fn({ sim, p, L: sim.layer, at: { x, y, f }, os });
  } finally { sim.dispose(); trigger = false; }
}
const addOpp = (sim, x, y) => { const q = sim.add({ name: 'O', x, y, brain: 'idle' }); q.animeTeam = 1; sim.layer.engine.blink(q, x, y, { anywhere: true, stop: true }); return q; };

export const tests = {
  // F-A: a body touching you counts at any angle, a 37-degree offset counts (the old 31-degree cones did not), the
  // official-narrow escape hatch (minCone 0) still refuses it, down / fallen bodies are skipped, angle = vector, and
  // the man in your line of sight wins over a slightly closer one at the cone's edge. A Style wrapper agrees.
  pickFrontTouchCone() {
    const P0 = { pos: { x: 0, y: 0 }, facing: 0 };
    const mk = (x, y, extra = {}) => ({ pos: { x, y }, vel: { x: 0, y: 0 }, ...extra });
    const E = (list) => ({ opponentsOf: () => list, inPlay: () => true });
    const behind = mk(-1.6, 0.6), wide = mk(6, 4.5), down = mk(3, 0, { down: true }), fallen = mk(2.5, 0, { anime: { statuses: [{ flags: { fallen: true } }] } });
    const touch = pickFront(P0, E([behind]), { dir: 0, range: 10, cone: 0.55 })?.q === behind;
    const cone = pickFront(P0, E([wide]), { dir: 0, range: 10, cone: 0.55 })?.q === wide;
    const official = pickFront(P0, E([wide]), { dir: 0, range: 10, cone: 0.55, minCone: 0 }) === null;
    const skipDown = pickFront(P0, E([down, fallen]), { dir: 0, range: 10, cone: 0.9 }) === null;
    const a = pickFront(P0, E([wide]), { dir: 0.3, range: 10, cone: 0.6 })?.q, v = pickFront(P0, E([wide]), { dir: { x: Math.cos(0.3) * 3, y: Math.sin(0.3) * 3 }, range: 10, cone: 0.6 })?.q;
    const ahead = mk(5, 0), edge = mk(4.4, 2.9);
    const sight = pickFront(P0, E([edge, ahead]), { dir: 0, range: 10, cone: 0.8 })?.q === ahead;
    const far = pickFront(P0, E([mk(12, 0)]), { dir: 0, range: 10, cone: 0.8 }) === null;
    const wrap = opponentInFront(P0, E([behind]), { x: 1, y: 0 }, { range: 10, cone: 0.55 });
    const ok = touch && cone && official && skipDown && a === wide && v === wide && sight && far && wrap?.q === behind && Math.abs(wrap.d - Math.hypot(1.6, 0.6)) < 1e-9;
    return { ok, touch, cone, official, skipDown, angleEqVector: a === v, sight, far, wrapD: r3(wrap?.d) };
  },

  // F-B: a buffered press refused because nobody is close yet waits ACQUIRE_WINDOW and fires when one steps in; with
  // nobody it is dropped with the refusal and its text, the cooldown untouched; a press on cooldown is not held
  async acquisitionWindow() {
    const arrive = await court({ style: 'q14test' }, async ({ sim, p, L }) => {
      const ev = listen(sim, ['ability:start', 'ability:fail', 'ability:buffer']);
      const r = L.activate(p, 'a1', { buffer: true });
      sim.run(0.12, null, NO_STOP);
      addOpp(sim, p.pos.x + 4, p.pos.y);
      sim.run(0.2, null, NO_STOP);
      ev.off();
      return { buffered: !!r.buffered, text: r.text, started: ev.some((e) => e.type === 'ability:start' && e.id === 'q14.grab'), fired: ev.some((e) => e.state === 'fired') };
    });
    const nobody = await court({ style: 'q14test' }, async ({ sim, p, L }) => {
      const ev = listen(sim, ['ability:start', 'ability:fail', 'ability:buffer']);
      const r = L.activate(p, 'a1', { buffer: true });
      sim.run(0.2, null, NO_STOP);
      const early = ev.filter((e) => e.type === 'ability:fail').length;
      sim.run(0.3, null, NO_STOP);
      ev.off();
      const fail = ev.find((e) => e.type === 'ability:fail' && e.rejected);
      const cd0 = L.abilities.stateOf(p, getAbility('q14.grab')).cd;
      // on cooldown: refused now, not held (the window never waits a cooldown out)
      addOpp(sim, p.pos.x + 3, p.pos.y);
      L.abilities.startCooldown(p, 'q14.grab', 5);
      const c = L.activate(p, 'a1', { buffer: true });
      return { buffered: !!r.buffered, early, failAt: fail?.t ?? null, failText: fail?.text, cd: cd0, started: ev.some((e) => e.type === 'ability:start'), cool: { ok: c.ok, buffered: !!c.buffered, reason: c.reason, text: c.text } };
    });
    const words = { front: needsBody('Someone must be infront of you!'), holder: needsBody('No ball holder close enough!'), line: needsBody('Must be near the three-point line!'), hoop: needsBody('Too close to the hoop!'), ball: needsBody('Need the ball!') };
    const ok = arrive.buffered && arrive.started && arrive.fired
      && nobody.buffered && nobody.early === 0 && nobody.failText === Q.near && nobody.cd === 0 && !nobody.started
      && !nobody.cool.ok && !nobody.cool.buffered && nobody.cool.reason === 'cooldown' && /^on cooldown \d+s$/.test(nobody.cool.text)
      && words.front && words.holder && !words.line && !words.hoop && !words.ball && ACQUIRE_WINDOW >= 0.25 && ACQUIRE_WINDOW <= 0.35;
    return { ok, arrive, nobody, words };
  },

  // F-C: directional moves with nobody in front run into the open (they used to refuse "No opponent in front!"):
  // KING NYC's Counter Step (its whiff rule refunds the cooldown), VAMPIRE's Time Skip Dribble (Go Back still follows)
  // and TATLIS's Phantom Step (one of its two charges spent)
  async openSpaceDash() {
    const counter = await court({ style: 'kingnyc', play: true }, async ({ sim, p, L, at }) => {
      const ev = listen(sim, ['ability:fail', 'ability:start']);
      const from = { x: p.pos.x, y: p.pos.y }, dir = { x: Math.cos(at.f), y: Math.sin(at.f) };
      const r = L.activate(p, 'a2', { dir, buffer: false });
      sim.run(1.0, null, NO_STOP);
      ev.off();
      const st = L.abilities.stateOf(p, getAbility('kingnyc.counterStep'));
      return { ok: r.ok, reason: r.reason, moved: r3(dist(from, p.pos)), open: ev.some((e) => e.type === 'ability:fail' && e.open && e.reason === 'nobody met'), cd: r3(st.cd), ball: !!p.ball };
    });
    const skip = await court({ style: 'vampire', play: true }, async ({ sim, p, L, at }) => {
      const from = { x: p.pos.x, y: p.pos.y }, dir = { x: Math.cos(at.f), y: Math.sin(at.f) };
      const r = L.activate(p, 'a1', { dir, buffer: false });
      sim.run(0.6, null, NO_STOP);
      return { ok: r.ok, reason: r.reason, moved: r3(dist(from, p.pos)), followup: L.state(p).slots.a1?.followup?.id ?? null, ball: !!p.ball };
    });
    const phantom = await court({ style: 'tatlis', play: true }, async ({ sim, p, L, at }) => {
      const from = { x: p.pos.x, y: p.pos.y }, dir = { x: Math.cos(at.f), y: Math.sin(at.f) };
      const r = L.activate(p, 'a1', { dir, buffer: false });
      sim.run(0.8, null, NO_STOP);
      const st = L.abilities.stateOf(p, getAbility('tatlis.phantomStep'));
      return { ok: r.ok, reason: r.reason, moved: r3(dist(from, p.pos)), charges: st.charges };
    });
    const ok = counter.ok && counter.moved > COUNTER.open * 0.5 && counter.open && counter.cd === 0 && counter.ball
      && skip.ok && skip.moved > TSD.open * 0.6 && skip.followup === 'vampire.goBack' && skip.ball
      && phantom.ok && phantom.moved > PHANTOM.open * 0.5 && phantom.charges === PHANTOM.charges - 1;
    return { ok, counter, skip, phantom };
  },

  // F-D: a reactive window opens with no shot (AIR's Air Freeze: the cost paid, 'ability:window' open, then expired
  // by the whiff rule), and a test window fires the moment its trigger comes, starting the move as a press would
  async reactiveWindowNoShot() {
    const freeze = await court({ style: 'air', play: true, ball: false }, async ({ sim, p, L }) => {
      const ev = listen(sim, ['ability:window', 'ability:start']);
      const r = L.activate(p, 'a2', { buffer: false });
      const st = L.abilities.stateOf(p, getAbility('air.freeze')), cd0 = st.cd;
      sim.run(FREEZE.openWindow + 0.3, null, NO_STOP);
      ev.off();
      return { ok: r.ok, reason: r.reason, cd0: r3(cd0), states: ev.filter((e) => e.type === 'ability:window').map((e) => e.state), started: ev.some((e) => e.type === 'ability:start'), running: L.abilities.running(p).length, lastFail: L.state(p).slots.a2?.lastFail?.text ?? null };
    });
    const fires = await court({ style: 'q14test' }, async ({ sim, p, L }) => {
      const ev = listen(sim, ['ability:window', 'ability:start']);
      const r = L.activate(p, 'a2', { buffer: false });
      sim.run(0.2, null, NO_STOP);
      const free = L.activate(p, 'a1', { buffer: false });       // (the window holds nobody: another ability may be pressed)
      trigger = true;
      sim.run(0.1, null, NO_STOP);
      ev.off();
      return { ok: r.ok, states: ev.filter((e) => e.type === 'ability:window').map((e) => e.state), started: ev.some((e) => e.type === 'ability:start' && e.window), freeReason: free.reason };
    });
    const ok = freeze.ok && freeze.cd0 > 0 && freeze.states.join() === 'open,expired' && !freeze.started && freeze.running === 0 && /window expired/.test(freeze.lastFail || '')
      && fires.ok && fires.states.join() === 'open,fired' && fires.started && fires.freeReason !== 'busy';
    return { ok, freeze, fires };
  },

  // F-E: the sentences the spec names, a gate's refusal with its text on the slot and from layer.check, and a
  // follow-up window that runs out says "follow-up expired" on its slot
  async refusalText() {
    const words = {
      possession: refusalText('need ball'), teammate: refusalText('no teammate'), range: refusalText('too far'), air: refusalText('no aerial'),
      cooldown: refusalText('cooldown', { cd: 11.2 }), awakening: refusalText('not awakened'), followup: refusalText('followup expired'),
    };
    const gate = await court({ style: 'q14test' }, async ({ sim, p, L }) => {
      const off = L.addGate(() => 'challenge');
      const a = L.activate(p, 'a1', { buffer: false }), c = L.check(p, 'a1');
      off();
      L.abilities.unlockFollowup(p, 'a1', getAbility('q14.grab'), 'q14.window', 0.2);
      sim.run(0.4, null, NO_STOP);
      const lf = L.state(p).slots.a1?.lastFail;
      return { a: { reason: a.reason, text: a.text, cond: a.cond }, check: { text: c.text, cond: c.cond }, lastFail: lf?.text ?? null };
    });
    const ok = words.possession === 'requires possession' && words.teammate === 'requires a teammate' && words.range === 'outside finishing range'
      && words.air === 'requires an airborne basketball' && words.cooldown === 'on cooldown 12s' && words.awakening === 'requires Awakening' && words.followup === 'follow-up expired'
      && gate.a.text === 'in a challenge' && gate.a.cond === 'gate' && gate.check.text === 'in a challenge' && gate.lastFail === 'follow-up expired';
    return { ok, words, gate };
  },

  // F-F: a press in the last moment of a cinematic is held and fires when the pause ends; an earlier press is refused
  // (with its text, not held); a held press never fires past a cooldown
  async cinematicBuffer() {
    return court({ style: 'q14test', others: [] }, async ({ sim, p, L }) => {
      addOpp(sim, p.pos.x + 3, p.pos.y);
      let paused = true, left = 2;
      L.paused = () => paused; L.pausedLeft = () => left;
      const ev = listen(sim, ['ability:start', 'ability:buffer']);
      const early = L.activate(p, 'a1', { buffer: true });
      left = CINE_TAIL - 0.2;
      const tail = L.activate(p, 'a1', { buffer: true });
      sim.run(0.3, null, NO_STOP);                                 // (still paused: held, not fired)
      const during = ev.filter((e) => e.type === 'ability:start').length;
      paused = false;
      sim.run(0.05, null, NO_STOP);
      const fired = ev.some((e) => e.type === 'ability:buffer' && e.state === 'fired') && ev.some((e) => e.type === 'ability:start');
      // cooldown: a tail press during a pause, the move cooling down -> dropped, never fired
      sim.run(0.2, null, NO_STOP);
      paused = true; left = 0.2;
      const n0 = ev.filter((e) => e.type === 'ability:start').length;
      const again = L.activate(p, 'a1', { buffer: true });
      paused = false;
      sim.run(0.5, null, NO_STOP);
      ev.off();
      const n1 = ev.filter((e) => e.type === 'ability:start').length;
      const ok = !early.ok && !early.buffered && early.text === 'in a cinematic' && tail.buffered && during === 0 && fired && again.buffered && n1 === n0;
      return { ok, early: { reason: early.reason, text: early.text, buffered: !!early.buffered }, tail: !!tail.buffered, during, fired, againHeld: !!again.buffered, startsAfterCooldownPress: n1 - n0 };
    });
  },

  // F-G: the engine-move matrix for Style abilities (a crossover tail, a pump fake, a jab or a reach's recovery no
  // longer refuse; a shot and a pass before its release do; unknown kinds stay refused) and a Counter Step pressed
  // during a pump fake starts (it used to say 'busy')
  async moveBusyMatrix() {
    const m = (move) => moveBusy({ move });
    const cells = { none: m(null), dribble: m({ name: 'crossover', dribble: true }), shot: m({ name: 'shot', shot: true }), passUp: m({ name: 'pass' }), passGone: m({ name: 'pass', released: true }), fake: m({ name: 'pumpFake' }), jab: m({ name: 'jab' }), swipe: m({ name: 'swipe' }), unknown: m({ name: 'mystery' }) };
    const live = await court({ style: 'kingnyc', play: true }, async ({ sim, p, L, at }) => {
      p.tryMove?.('spin');                                        // (F on the floor with the ball: a pump fake)
      const fake = p.move?.name ?? null;
      const r = L.activate(p, 'a2', { dir: { x: Math.cos(at.f), y: Math.sin(at.f) }, buffer: false });
      return { fake, ok: r.ok, reason: r.reason ?? null, after: p.move?.name ?? null };
    });
    const ok = !cells.none && !cells.dribble && cells.shot && cells.passUp && !cells.passGone && !cells.fake && !cells.jab && !cells.swipe && cells.unknown
      && (live.fake !== 'pumpFake' || (live.ok && live.after !== 'pumpFake'));
    return { ok, cells, live };
  },

  // the user's rule (2026-12-07, play/pass.js humanTarget) is kept; an ordinary pass is never refused for lack of a
  // highlighted receiver - alone on the court (1v1 has no team-mate) it is a free pass along the aim
  async ordinaryPassNeverRefused() {
    return court({ style: 'q14test', play: true }, async ({ sim, p }) => {
      const can = sim.play.actions.can(p, ACT.PASS, {});
      const mode = P('pass.noTarget');
      return { ok: can.ok && mode === 'free', can: { ok: can.ok, reason: can.reason }, mode };
    });
  },

  // every press answers (request 14; the campaign's "no answer" presses on ECLIPSE's Blade Dash and TATLIS's Soul
  // Catch). A slot with an on / off ball pair pressed on the frame the ball changes hands - a real steal by the rival
  // (I lose it) and by me (I gain it), the press on the frame the holder changes, and a forced change just before and
  // just after the press in the same frame - answers with the slot's meaning at the press (start / fail / buffer). The
  // silent case was a press during the Awakening's cinematic: it is answered now ('ability:fail' with the slot's
  // ability, "in a cinematic" on the slot - activation3: no longer quiet, the keys reach the game now), and a reactive
  // window's press answers with 'ability:buffer' { state: 'window' }.
  async everyPressAnswers() {
    const ANSWER = ['ability:start', 'ability:fail', 'ability:buffer'];
    const PAIRS = { tatlis: ['tatlis.soulWalk', 'tatlis.soulCatch'], eclipse: ['eclipse.triSlash', 'eclipse.bladeDash'] };
    const one = async (style, mode, how) => court({ style, play: true, D: 24 }, async ({ sim, p, L, at }) => {
      const E = L.engine, dx = Math.cos(at.f), dy = Math.sin(at.f);
      const q = addOpp(sim, at.x + dx * 2.5, at.y + dy * 2.5);
      E.blink(q, at.x + dx * 2.5, at.y + dy * 2.5, { anywhere: true, stop: true, face: at.f + Math.PI });
      sim.run(0.3, null, NO_STOP);
      if (mode === 'gain') { sim.play.ball.transfer(p, q, 'steal', { force: true }); sim.run(0.4, null, NO_STOP); }
      const from = mode === 'lose' ? p : q, to = mode === 'lose' ? q : p;
      const ev = listen(sim, ANSWER);
      let res = null, had = null, f = 0;
      if (how === 'before') { had = !!p.ball; res = L.activate(p, 'a2', { buffer: true }); sim.play.ball.transfer(from, to, 'steal', { force: true }); }
      else if (how === 'after') { sim.play.ball.transfer(from, to, 'steal', { force: true }); had = !!p.ball; res = L.activate(p, 'a2', { buffer: true }); }
      else {
        sim.play.input.press(to, ACT.STEAL, {});
        sim.run(1.2, () => { if (!res && !from.ball) { had = !!p.ball; res = L.activate(p, 'a2', { buffer: true }); } f++; }, NO_STOP);
      }
      sim.run(0.8, null, NO_STOP);
      ev.off();
      const want = PAIRS[style][had ? 0 : 1], first = ev[0];
      return { answered: ev.length > 0, first: first ? `${first.type.split(':')[1]}${first.state ? '/' + first.state : ''} ${first.id ?? ''}`.trim() : null, want, meant: !first?.id || first.id === want, pressed: !!res, res: res && (res.ok || res.reason) };
    });
    const cases = {};
    for (const style of ['tatlis', 'eclipse']) for (const mode of ['lose', 'gain']) for (const how of ['steal', 'before', 'after']) cases[`${style} ${mode} ${how}`] = await one(style, mode, how);
    const cine = await court({ style: 'q14test' }, async ({ sim, p, L }) => {
      L.paused = () => true; L.pausedLeft = () => 3;
      const ev = listen(sim, ANSWER);
      const r = L.activate(p, 'a1', { buffer: true });
      ev.off();
      const f = ev.find((e) => e.type === 'ability:fail');
      return { answered: !!f, text: f?.text, refused: !!r && !r.ok, id: f?.id ?? null, lastFail: L.state(p).slots.a1?.lastFail?.text ?? null };
    });
    const win = await court({ style: 'q14test' }, async ({ sim, p, L }) => {
      const ev = listen(sim, ANSWER);
      L.activate(p, 'a2', { buffer: false });
      ev.off();
      return { states: ev.map((e) => `${e.type.split(':')[1]}/${e.state ?? ''}`) };
    });
    const ok = Object.values(cases).every((c) => c.pressed && c.answered && c.meant)
      && cine.answered && cine.text === 'in a cinematic' && cine.refused && cine.id === 'q14.grab' && cine.lastFail === 'in a cinematic'
      && win.states.includes('buffer/window');
    return { ok, cases, cine, win };
  },
};
