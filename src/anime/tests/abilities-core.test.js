// Directive 09 §16 (ability responsiveness; docs/anime/abilities-audit.md): free-direction movement needs nobody
// (scenario 14), a defensive or movement ability that affects nobody completes its whiff and gives control back
// (scenario 15), a dribble followed at once by a shot or a pass is taken by the buffer (scenario 16), an ability
// pressed a moment early fires when it becomes legal, a targeted ability acquires generously (touch, prediction,
// the acquisition window), Lucky Dash slides along a wall instead of being refused, every refusal says why (the
// 'ability:fail' text and the dev rejection log), a refused press never costs the cooldown and never locks the key.
//   node tools/anime-test.mjs abilities-core
import { makeSim } from './harness.js';
import { getAbility } from '../core/ability.js';
import { ACT, EV, INPUT } from '../play/contracts.js';
import { P } from '../parity/index.js';
import { SHOOT_EV } from '../play/shoot.js';
import '../styles/flash/index.js';
import '../styles/jackpot/index.js';
import '../styles/lock/index.js';
import '../styles/giant/index.js';
import '../styles/copycat/index.js';
import { DASH as FDASH } from '../styles/flash/config.js';
import { BOUNCE } from '../styles/jackpot/config.js';
import { dashDir } from '../styles/jackpot/index.js';
import { CHARGE, SNATCH } from '../styles/giant/config.js';
import LOCK from '../styles/lock/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: r3(sim.layer.now()), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// a practice court: you (style) at D ft straight out from the rim, facing it; `others` stand where listed
async function court({ style, seed = 9, ball = true, play = false, D = 28, lat = 0, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style, ball, brain: () => ({ hold: true }) } });
  if (play && !sim.layer.play) sim.layer.play = sim.play;
  const p = sim.you; p.animeTeam = 0;
  try {
    if (!ball && play && p.ball) { sim.play.ball.loose(p, {}); for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); }
    const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y + lat, f = Math.atan2(c.y - y, c.x - x);
    sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: f });
    p.facing = p.bodyFacing = f; p.vel.x = p.vel.y = 0;
    if (ball && play && !p.ball && !sim.world.athletes.some((a) => a.ball)) sim.play.ball.restart(p, {});
    const os = others.map((o) => {
      const q = sim.add({ name: o.name || 'D', x: o.x, y: o.y, brain: 'idle', facing: o.facing ?? Math.PI });
      q.animeTeam = o.team ?? 1;
      sim.layer.engine.blink(q, o.x, o.y, { anywhere: true, stop: true, face: o.facing ?? Math.atan2(y - o.y, x - o.x) });
      return q;
    });
    sim.run(0.3, null, NO_STOP);
    return await fn({ sim, p, L: sim.layer, h, c, os, at: { x, y, f } });
  } finally { sim.dispose(); }
}
const toRim = (p, c) => { const l = dist(c, p.pos); return { x: (c.x - p.pos.x) / l, y: (c.y - p.pos.y) / l }; };
const idle = (L, p) => L.abilities.running(p).filter((r) => !r.done).length === 0;

export const tests = {
  // scenario 14: Flash Dash with nobody near moves its full burst, on both layers; Giant Charge and Copycat Flowstep
  // the same (free-direction movement: a direction is all they need)
  async scenario14_movementAlone() {
    const out = {};
    for (const play of [false, true]) {
      out[play ? 'dashPlay' : 'dashStyles'] = await court({ style: 'flash', play }, async ({ sim, p, L }) => {
        const a = { ...p.pos }, r = L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
        sim.run(0.9, null, NO_STOP);
        return { ok: r.ok, moved: r3(dist(a, p.pos)), back: idle(L, p) };
      });
    }
    out.charge = await court({ style: 'giant', D: 30 }, async ({ sim, p, L, c }) => {
      const a = { ...p.pos }, r = L.activate(p, 'a2', { dir: toRim(p, c) });
      sim.run(1.2, null, NO_STOP);
      return { ok: r.ok, reason: r.reason, moved: r3(dist(a, p.pos)), back: idle(L, p), ball: !!p.ball };
    });
    out.flow = await court({ style: 'copycat', D: 30 }, async ({ sim, p, L }) => {
      const a = { ...p.pos }, r = L.activate(p, 'a2', { dir: { x: 0, y: 1 } });
      sim.run(1.6, null, NO_STOP);
      return { ok: r.ok, reason: r.reason, moved: r3(dist(a, p.pos)), back: idle(L, p), ball: !!p.ball };
    });
    const dashMin = 10;
    const ok = out.dashStyles.ok && out.dashStyles.moved >= dashMin && out.dashStyles.back
      && out.dashPlay.ok && out.dashPlay.moved >= dashMin && out.dashPlay.back
      && out.charge.ok && out.charge.moved >= CHARGE.speed * CHARGE.dash * 0.6 && out.charge.back && out.charge.ball
      && out.flow.ok && out.flow.moved >= 6 && out.flow.back;
    return { ok, ...out, dashMin, dashCd: FDASH.cooldown };
  },

  // scenario 15: an ability that affects nobody completes its whiff and gives control back - Lock's Hands Up with
  // no shooter (the dome stands its time and goes), Giant's Charge into empty floor (no hit, the plant, done), Lock's
  // Intercept read in a 1v1 with no lanes (the read runs, catches nothing, the whiff cooldown, not 'no lanes')
  async scenario15_whiffReturnsControl() {
    const out = {};
    out.handsUp = await court({ style: 'lock', ball: false }, async ({ sim, p, L }) => {
      const ev = listen(sim, ['ability:end']);
      const r = L.activate(p, 'a2', {});
      sim.run(LOCK.handsUp.raise + LOCK.handsUp.dur + LOCK.handsUp.fade + 0.3, null, NO_STOP);
      ev.off();
      const after = L.check(p, 'a1', {});
      return { ok: r.ok, ended: ev.some((e) => e.ab?.id === 'lock.handsUp'), back: idle(L, p), nextReason: after.ok ? 'ok' : after.reason };
    });
    out.charge = await court({ style: 'giant' }, async ({ sim, p, L }) => {
      const ev = listen(sim, ['ability:end']);
      const r = L.activate(p, 'a2', { dir: { x: 0, y: 1 } });
      sim.run(CHARGE.lower + CHARGE.dash + CHARGE.plant + 0.3, null, NO_STOP);
      ev.off();
      const after = L.check(p, 'a1', {});
      return { ok: r.ok, ended: ev.some((e) => e.ab?.id === 'giant.charge'), back: idle(L, p), nextReason: after.ok ? 'ok' : after.reason };
    });
    const ok = out.handsUp.ok && out.handsUp.ended && out.handsUp.back && out.handsUp.nextReason !== 'busy'
      && out.charge.ok && out.charge.ended && out.charge.back && out.charge.nextReason !== 'busy';
    return { ok, ...out };
  },

  // scenario 16: a dribble followed at once by a shot (or a pass) is taken by the buffer and fires as the dribble
  // gives the ball back - a human's presses through play.input (setHuman). K held through the whole burst waits
  // input.bufferHeld; a tapped pass in the burst's last input.buffer s fires as it ends
  async scenario16_dribbleThenShotOrPass() {
    const shot = await court({ style: 'flash', play: true, D: 16 }, async ({ sim, p }) => {
      sim.play.input.setHuman(p, () => ({}));
      const ev = listen(sim, [EV.ACT_BUFFER, SHOOT_EV.RELEASE]);
      const d = sim.play.input.press(p, ACT.DRIBBLE, { dir: { x: 0, y: 1 } });
      sim.play.input.holdFor(p, INPUT.SHOOT, 0.5);
      const s = sim.play.input.press(p, ACT.SHOOT, {});
      sim.run(2.5, null, NO_STOP);
      ev.off();
      const states = ev.filter((e) => e.type === EV.ACT_BUFFER && e.act === ACT.SHOOT).map((e) => e.state);
      return { dribble: d.ok, shotNow: s.ok, buffered: !!s.buffered, states, released: ev.some((e) => e.type === SHOOT_EV.RELEASE) };
    });
    const pass = await court({ style: 'flash', play: true, D: 18, others: [] }, async ({ sim, p, at }) => {
      const M = sim.add({ name: 'M', x: at.x, y: at.y + 14, brain: 'idle' }); M.animeTeam = 0;
      sim.layer.engine.blink(M, at.x, at.y + 14, { anywhere: true, stop: true, face: -Math.PI / 2 });
      sim.play.input.setHuman(p, () => ({}));
      const ev = listen(sim, [EV.ACT_BUFFER, EV.BALL_RELEASE]);
      const d = sim.play.input.press(p, ACT.DRIBBLE, { dir: { x: 1, y: 0 } });
      const toM = () => Math.atan2(M.pos.y - p.pos.y, M.pos.x - p.pos.x);
      // (the pass key is tapped, not held: pressed within input.buffer of the burst's end, the last frames of it)
      sim.run(P('dribble.active') - 0.1, null, NO_STOP);
      const s = sim.play.input.press(p, ACT.PASS, { aim: toM() });
      sim.run(2.0, null, NO_STOP);
      ev.off();
      const states = ev.filter((e) => e.type === EV.ACT_BUFFER && e.act === ACT.PASS).map((e) => e.state);
      return { dribble: d.ok, passNow: s.ok, buffered: !!s.buffered, states, thrown: ev.some((e) => e.type === EV.BALL_RELEASE && e.kind === 'pass'), holder: sim.play.holder()?.name ?? null };
    });
    const ok = shot.dribble && shot.buffered && shot.states.join(',') === 'buffered,fired' && shot.released
      && pass.dribble && pass.buffered && pass.states.join(',') === 'buffered,fired' && pass.thrown;
    return { ok, shot, pass };
  },

  // an ability pressed a moment early fires when it becomes legal: during the last 0.1 s of its cooldown (buffered,
  // fired as the cooldown ends), and the Quickstep pressed during a Dash fires at the Dash's plant (the cosmetic tail
  // no longer locks the kit); a press far from legal (a long cooldown) is refused at once, not buffered
  async earlyPressFires() {
    const cd = await court({ style: 'flash' }, async ({ sim, p, L }) => {
      const st = L.abilities.stateOf(p, getAbility('flash.dash'));
      st.charges = 0; st.cd = 0.08;
      const ev = listen(sim, ['ability:buffer', 'ability:start']);
      const r = L.abilities.tryActivate(p, 'a1', { dir: { x: 0, y: -1 }, buffer: true });
      sim.run(0.3, null, NO_STOP);
      ev.off();
      const fired = ev.find((e) => e.type === 'ability:buffer' && e.state === 'fired');
      sim.run(0.8, null, NO_STOP);
      st.charges = 0; st.cd = 20;
      const far = L.abilities.tryActivate(p, 'a1', { dir: { x: 0, y: -1 }, buffer: true });
      return { buffered: !!r.buffered, cond: r.cond, fired: !!fired, after: r3(fired?.after), started: ev.some((e) => e.type === 'ability:start' && e.ab?.id === 'flash.dash'), far: { buffered: !!far.buffered, reason: far.reason, text: far.text } };
    });
    const chain = await court({ style: 'flash' }, async ({ sim, p, L }) => {
      const ev = listen(sim, ['ability:buffer', 'ability:start']);
      L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
      sim.run(FDASH.prep + FDASH.accel + FDASH.burst, null, NO_STOP);
      const r = L.abilities.tryActivate(p, 'a2', { dir: { x: 0, y: -1 }, buffer: true });
      sim.run(0.6, null, NO_STOP);
      ev.off();
      return { now: r.ok, buffered: !!r.buffered, reason: r.reason, quick: ev.some((e) => e.type === 'ability:start' && e.ab?.id === 'flash.quickstep') };
    });
    const ok = cd.buffered && cd.cond === 'cooldown' && cd.fired && cd.started && cd.after <= 0.15 && !cd.far.buffered && /cooldown/.test(cd.far.text)
      && (chain.now || chain.buffered) && chain.quick;
    return { ok, cd, chain };
  },

  // targeted interactions keep their target but acquire it generously: a defender touching you counts whatever the
  // angle, one about to step into the cone counts (prediction), and a press made before he is there waits the
  // acquisition window and fires when he arrives (Jackpot's Lucky Bounce)
  async bounceAcquiresGenerously() {
    const touch = await court({ style: 'jackpot', D: 26, others: [] }, async ({ sim, p, L, at }) => {
      // a defender beside you (90 degrees off the stick), touching distance
      const q = sim.add({ name: 'D', x: at.x, y: at.y + 2.0, brain: 'idle' }); q.animeTeam = 1;
      sim.layer.engine.blink(q, at.x, at.y + 2.0, { anywhere: true, stop: true, face: -Math.PI / 2 });
      const c = L.abilities.check(p, 'a1', { dir: { x: Math.cos(at.f), y: Math.sin(at.f) } });
      return { reason: c.ok ? 'ok' : c.reason, cond: c.cond ?? null, target: c.target?.name ?? null };
    });
    const late = await court({ style: 'jackpot', D: 26 }, async ({ sim, p, L, at }) => {
      const ev = listen(sim, ['ability:buffer', 'ability:start']);
      const dir = { x: Math.cos(at.f), y: Math.sin(at.f) };
      const r = L.abilities.tryActivate(p, 'a1', { dir, buffer: true });
      // he steps in 0.15 s later, 6 ft in front
      sim.run(0.15, null, NO_STOP);
      const q = sim.add({ name: 'D', x: at.x + dir.x * 6, y: at.y + dir.y * 6, brain: 'idle' }); q.animeTeam = 1;
      sim.layer.engine.blink(q, at.x + dir.x * 6, at.y + dir.y * 6, { anywhere: true, stop: true, face: at.f + Math.PI });
      sim.run(0.4, null, NO_STOP);
      ev.off();
      return { buffered: !!r.buffered, cond: r.cond, life: r3(ev.find((e) => e.state === 'buffered')?.life), fired: ev.some((e) => e.state === 'fired'), started: ev.some((e) => e.type === 'ability:start') };
    });
    const ok = touch.reason !== 'no defender' && touch.cond !== 'target'
      && late.buffered && late.cond === 'target' && late.life >= BOUNCE.acquireWindow - 1e-6 && late.fired && late.started;
    return { ok, touch, late };
  },

  // Lucky Dash is never refused for its direction: toward a wall it takes the nearest turn with room (dashDir)
  async luckyDashSlidesAlongWall() {
    return court({ style: 'jackpot' }, async ({ sim, p, L }) => {
      const E = L.engine, B = E.bounds();
      sim.layer.engine.blink(p, B.x0 + 1.5, (B.y0 + B.y1) / 2, { anywhere: true, stop: true, face: Math.PI });
      const into = dashDir(E, p, { x: -1, y: 0 }), open = dashDir(E, p, { x: 1, y: 0 });
      const ok = !!into && into.x > -0.5 && !!open && Math.abs(open.x - 1) < 1e-9;
      return { ok, into: into && { x: r3(into.x), y: r3(into.y) }, open: open && { x: r3(open.x), y: r3(open.y) } };
    });
  },

  // every refusal says why: 'ability:fail' carries a human-readable text and the condition; the dev rejection log
  // records it; the cooldown is untouched; a second press is checked again (marked repeat), never silently locked -
  // the old whiff-cooldown lock refused Bounce for 4 s after a miss: now a defender stepping in makes it start
  async refusalsExplainAndNeverLock() {
    // (GIANT's Post-Form with nobody to post up; it was Snatch Block with no shot until the user made Snatch usable any
    // time, 2026-12-06)
    const snatch = await court({ style: 'giant', ball: true }, async ({ sim, p, L }) => {
      L.debug.clearRejections();
      const ev = listen(sim, ['ability:fail']);
      const a = L.activate(p, 'a1', { buffer: false });
      const b = L.activate(p, 'a1', { buffer: false });
      ev.off();
      const log = L.debug.rejections(), st = L.abilities.stateOf(p, getAbility('giant.postForm'));
      return { a: a.reason, b: b.reason, fails: ev.map((e) => ({ reason: e.reason, text: e.text, cond: e.cond, repeat: !!e.repeat })), log: log.map((x) => ({ ability: x.ability, reason: x.reason, text: x.text, cond: x.cond, src: x.src })), cd: st.cd, acquireWindow: SNATCH.acquireWindow };
    });
    const relock = await court({ style: 'jackpot', D: 26 }, async ({ sim, p, L, at }) => {
      const dir = { x: Math.cos(at.f), y: Math.sin(at.f) };
      const a = L.activate(p, 'a1', { dir, buffer: false });
      sim.run(0.5, null, NO_STOP);
      const q = sim.add({ name: 'D', x: at.x + dir.x * 6, y: at.y + dir.y * 6, brain: 'idle' }); q.animeTeam = 1;
      sim.layer.engine.blink(q, at.x + dir.x * 6, at.y + dir.y * 6, { anywhere: true, stop: true, face: at.f + Math.PI });
      sim.run(0.1, null, NO_STOP);
      const b = L.activate(p, 'a1', { dir, buffer: false });
      return { first: a.ok ? 'ok' : a.reason, second: b.ok ? 'ok' : b.reason, whiffCooldown: BOUNCE.whiffCooldown };
    });
    const f = snatch.fails;
    const ok = f.length === 2 && f.every((e) => typeof e.text === 'string' && e.text.length > 0 && e.cond) && !f[0].repeat && f[1].repeat
      && snatch.log.length === 2 && snatch.log.every((x) => x.ability === 'giant.postForm' && x.src === 'ability' && x.text && x.cond)
      && snatch.cd === 0
      && relock.first !== 'ok' && relock.second === 'ok';
    return { ok, snatch, relock };
  },

  // the play layer's refusals reach the same log ('act:fail', src 'play'); the ability keys in a human's source struct
  // (play.input.abilityKeys) press the slots with the buffer: C pressed in a Dash's burst starts the Quickstep at the
  // plant; setBuffer gives a direct layer.activate the same buffer
  async playRefusalsLoggedAndHumanBuffer() {
    return court({ style: 'flash', play: true }, async ({ sim, p, L }) => {
      L.debug.clearRejections();
      const r0 = sim.play.input.press(sim.add({ name: 'X', x: p.pos.x + 20, y: p.pos.y, brain: 'idle' }), ACT.SHOOT, {});
      const log = L.debug.rejections();
      let keys = [];
      sim.play.input.abilityKeys = true;
      sim.play.input.setHuman(p, () => { const k = keys; keys = []; return { pressed: k, down: new Set(k) }; });
      const ev = listen(sim, ['ability:buffer', 'ability:start']);
      L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
      sim.run(FDASH.prep + FDASH.accel + FDASH.burst - 0.04, null, NO_STOP);
      keys = ['KeyV'];
      sim.run(0.6, null, NO_STOP);
      ev.off();
      sim.play.input.abilityKeys = false; sim.play.input.setHuman(p, null);
      const quick = ev.find((e) => e.type === 'ability:start' && e.ab?.id === 'flash.quickstep'), buf = ev.filter((e) => e.type === 'ability:buffer').map((e) => e.state);
      L.abilities.setBuffer(p, P('input.buffer'));
      const life = p.anime.abBufLife;
      const ok = !r0.ok && log.some((x) => x.src === 'play' && x.reason === r0.reason && /^play\./.test(x.cond)) && !!quick && buf.join(',') === 'buffered,fired' && Math.abs(life - P('input.buffer')) < 1e-9;
      return { ok, reason: r0.reason, log: log.length, quick: !!quick, buf, life };
    });
  },
};
