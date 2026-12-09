// CYBER on the play layer (request 12 §10; docs/anime/cyber.md): Implants (refused with the ball; one seeded limb, its
// mods, the first-arm toast, +15 Psycho), Projectile (refused without an arm; a real shot from deep), Dash Through
// (refused without a leg; ~42 ft; one cooldown with Projectile), Try Me (a steal at him is the counter: the stealer
// stunned, the dribbles back, the boost; unused: pass or shoot, no dribble), Mine (a steal from range, a dribble beats
// it, too far refused), the Psycho meter (the burst at 100 burns the implants, then the crash stun), the Awakening
// (refused with the ball and within 2 s of having it; the meter reset, the implants kept), The Moon (40 s of every
// implant, then the long crash), Hyperthought (opponents frozen; the move variant cannot shoot; the dunk variant dunks),
// the Zone's drain, a borrowed moveset (a hidden Style borrows the kit: it works, the record goes with it, the awakened
// moves refuse 'not awakened') and the no-leak sweep. Every test guards the ball's integrity.
//   node tools/anime-test.mjs play-cyber
import { makeSim } from './harness.js';
import { probeAt, refusedOrPunish } from './q14-probe.js';
import { ACT, EV } from '../play/contracts.js';
import { cooldownKey } from '../core/ability.js';
import '../core/test-style.js';
import '../styles/cyber/index.js';
import { recOf, armsOf, legsOf } from '../styles/cyber/index.js';
import { IDS, TOAST, PSY, IMPLANT, PROJ, DASH, TRY, MINE, AWAKEN, MOON, HYPER, ZONE, STATUS } from '../styles/cyber/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const IMP_T = IMPLANT.brace + IMPLANT.scan + IMPLANT.attach + IMPLANT.stand + 0.1;

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  got.of = (ty, f = () => true) => got.filter((e) => e.type === ty && f(e));
  return got;
}
function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null };
  sim.hooks.frame.push(() => {
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.twoHolders++;
    if (holders.length + sim.balls.filter((b) => !b.heldBy && !b.test).length > 1) G.balls++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) };
  });
  G.ok = () => G.twoHolders === 0 && G.balls === 0 && !G.bad && sim.play.integrity.twoHolders === 0;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.balls, bad: G.bad });
  return G;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
// a practice court with the play layer: you (CYBER, team 0) and the listed athletes; positions in feet from the hoop
// you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'cyber', ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: 'idle', ball: !!o.ball, facing: 0, style: o.style });
      a.animeTeam = o.team ?? 1; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    place(sim, p, pos(at).x, pos(at).y, at.face ?? toward(pos(at), h));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, o.face ?? toward(pos(o), pos(at)));
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.run = (s) => sim.run(s, null, NO_STOP);
    out.holder = () => pl.holder()?.name ?? null;
    out.R = () => recOf(p);
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const ready = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); if (st) { st.cd = 0; st.charges = st.chargesMax; } };
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const slotId = (o, slot, q = o.p) => o.L.abilities.current(q, slot);
const families = (o, q = o.p) => (o.pl.mods.list(q) || []).map((m) => m.family);
const mine = (o, q = o.p) => (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('cyber.'));
// (the record exists from the equip; implants set straight on it for the scene - their mods are not needed there)
const give = (o, limbs) => { const R = recOf(o.p); for (const k of limbs) R.implants[k] = true; };
const stunned = (o, q) => !!o.L.status.noControl(q);

export const tests = {
  // ---------------------------------------------------------------- IMPLANTS
  // refused with the ball (the game's toast); without it: one limb from the four (seeded), its mods, the first-of-a-kind
  // toast that names the move it brings, +15 Psycho; a second one never repeats the first
  async implants() {
    const ball = await court({ ball: true }, (o) => o.L.check(o.p, 'a1', {}).reason);
    return court({}, (o) => {
      const ev = listen(o.sim, ['cyber:implant']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(IMP_T);
      const R = o.R(), first = Object.keys(R.implants).filter((k) => R.implants[k]);
      const at1 = ev.of('cyber:implant', (e) => e.stage === 'attach')[0];
      const fam = families(o);
      ready(o.p, IDS.implant); o.L.activate(o.p, 'a1', {}); o.run(IMP_T);
      const both = Object.keys(R.implants).filter((k) => R.implants[k]);
      const isArm = /^arm/.test(first[0] || '');
      const toastOk = at1?.toast === TOAST.newAbility + (isArm ? 'Projectile' : 'Dash Through');
      const ok = ball === TOAST.noBall && r.ok && first.length === 1 && both.length === 2 && both.includes(first[0]) && toastOk
        && fam.includes(`${STATUS.implant}.${first[0]}`) && R.psycho === PSY.gain * 2 && cd(o.p, IDS.implant) > 0 && o.G.ok();
      return { ok, ball, first, both, toast: at1?.toast, psycho: R.psycho, fam, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- PROJECTILE / DASH THROUGH (one cooldown)
  // no arm: the toast; with one: a real shot released from 36 ft (the ball in the air, the shot's record his) and the
  // Dash Through behind the same cooldown
  async projectile() {
    return court({ ball: true, at: { d: 36, s: 0 } }, (o) => {
      const none = o.L.check(o.p, 'a2', {}).reason;
      give(o, ['armR']);
      const ev = listen(o.sim, ['cyber:proj', EV.BALL_RELEASE]);
      const r = o.L.activate(o.p, 'a2', {}); o.run(PROJ.gather + PROJ.charge + PROJ.fire + 0.1);
      const fire = ev.of('cyber:proj', (e) => e.stage === 'fire')[0], rel = ev.of(EV.BALL_RELEASE)[0];
      const loose = !o.p.ball;
      o.run(2.5);
      const R = o.R(); R.implants.legL = true;
      const dashCd = o.L.check(o.p, 'a2', {}).reason;                  // (off the ball now: Dash Through's slot)
      const ok = none === TOAST.needArm && r.ok && !!fire && !!rel && loose && slotId(o, 'a2') === IDS.dashThrough && !!dashCd && cd(o.p, IDS.dashThrough) > 0 && o.G.ok();
      return { ok, none, r: r.ok || r.reason, fire: !!fire, rel: !!rel, loose, dashCd, cd: cd(o.p, IDS.dashThrough), G: o.G.brief() };
    });
  },
  async dashThrough() {
    return court({ at: { d: 40, s: 0 } }, (o) => {
      const none = o.L.check(o.p, 'a2', {}).reason;
      give(o, ['legR']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a2', { dir: { x: o.h.dir, y: 0 } }); o.run(DASH.crouch + DASH.dur + DASH.settle + 0.1);
      const moved = r3(D2(x0, o.p.pos));
      const ok = none === TOAST.needLeg && r.ok && moved > DASH.dist * 0.6 && moved < DASH.dist * 1.25 && cd(o.p, IDS.projectile) > 0 && o.R().psycho === PSY.gain && o.G.ok();
      return { ok, none, r: r.ok || r.reason, moved, cd: cd(o.p, IDS.projectile), psycho: o.R().psycho, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- TRY ME
  // a steal at him in the window: refused, the stealer stunned, his dribbles back, the boost; the ball stays his
  async tryMeCounter() {
    return court({ ball: true, others: [{ name: 'S', d: 27, s: 0 }] }, (o) => {
      const ev = listen(o.sim, ['cyber:try', EV.STEAL]);
      o.pl.dribble.set(o.p, 0);
      const r = o.L.activate(o.p, 'a3', {}); o.run(0.3);
      o.pl.input.setAim(o.S, { x: o.p.pos.x, y: o.p.pos.y });
      const st = o.pl.input.press(o.S, ACT.STEAL, {});
      o.run(0.6);
      const c = ev.of('cyber:try', (e) => e.stage === 'counter')[0];
      const ch = o.pl.dribble.charges(o.p);
      const ok = r.ok && st?.ok !== false && !!c && stunned(o, o.S) && o.holder() === o.p.name && ch.n === ch.max && families(o).includes(STATUS.tryBoost) && o.G.ok();
      return { ok, r: r.ok || r.reason, press: st?.ok ?? st?.reason, counter: !!c, how: c?.how, stunned: stunned(o, o.S), holder: o.holder(), charges: ch, G: o.G.brief() };
    });
  },
  // nobody tried: pass or shoot - the dribble is refused by the reservation, the pass allowed; a pass ends it
  async tryMeUnused() {
    return court({ ball: true, others: [{ name: 'Mate', d: 30, s: -14, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['cyber:try']);
      const r = o.L.activate(o.p, 'a3', {}); o.run(0.08 + TRY.window + 0.15);
      const fail = ev.of('cyber:try', (e) => e.stage === 'fail')[0];
      const gate = { dribble: o.pl.reserve.actionGate(o.p, ACT.DRIBBLE), pass: o.pl.reserve.actionGate(o.p, ACT.PASS), shoot: o.pl.reserve.actionGate(o.p, ACT.SHOOT) };
      const locked = !!o.R().lock;
      o.pl.ball.transfer(o.p, o.Mate, 'catch', { force: true, teammate: true }); o.run(0.1);
      const un = ev.of('cyber:try', (e) => e.stage === 'unlock')[0];
      const ok = r.ok && fail?.toast === TOAST.tryFail && locked && !!gate.dribble && !gate.pass && !gate.shoot && !!un && !o.R().lock && !o.pl.reserve.of(o.p)
        && !families(o).includes(STATUS.tryLock) && o.G.ok();
      return { ok, r: r.ok || r.reason, fail: fail?.toast, gate, locked, unlock: un?.why, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- MINE
  // a still holder 20 ft away: the dash and the steal, the boost; beyond 30 ft: the game's toast
  async mineSteal() {
    const far = await court({ others: [{ name: 'Car', d: 30 + MINE.range + 4, s: 0, ball: true }] }, (o) => o.L.check(o.p, 'a3', {}).reason);
    return court({ others: [{ name: 'Car', d: 50, s: 0, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['cyber:mine']);
      const r = o.L.activate(o.p, 'a3', {}); o.run(MINE.lock + MINE.range / MINE.speed + 0.5);
      const st = ev.of('cyber:mine', (e) => e.stage === 'steal')[0];
      const ok = far === TOAST.mineClose && r.ok && !!st && o.holder() === o.p.name && families(o).includes(STATUS.mineBoost) && o.R().psycho === PSY.gain && o.G.ok();
      return { ok, far, r: r.ok || r.reason, steal: !!st, holder: o.holder(), stages: ev.map((e) => e.stage), G: o.G.brief() };
    });
  },
  // a holder in his dribble beats it: the ball stays his (the play layer's failed-steal rule)
  async mineDribble() {
    return court({ others: [{ name: 'Car', d: 48, s: 0, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['cyber:mine']);
      let pressed = null;
      const r = o.L.activate(o.p, 'a3', {});
      o.sim.hooks.frame.push(() => { if (!pressed && D2(o.p.pos, o.Car.pos) < 12) pressed = o.pl.input.press(o.Car, ACT.DRIBBLE, { dir: { x: 0, y: 1 } }) || { ok: false }; });
      o.run(MINE.lock + MINE.range / MINE.speed + 0.6);
      const fail = ev.of('cyber:mine', (e) => e.stage === 'fail')[0], st = ev.of('cyber:mine', (e) => e.stage === 'steal')[0];
      const ok = r.ok && !!pressed?.ok && !st && !!fail && o.holder() === 'Car' && o.G.ok();
      return { ok, r: r.ok || r.reason, pressed: pressed?.ok ?? pressed?.reason, fail: fail?.why, steal: !!st, holder: o.holder(), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- the PSYCHO meter
  // at 85 an Implant tips it: the burst (every implant gone, the PSYCHO caps, the new implant burnt), then the crash
  async psycho() {
    return court({}, (o) => {
      const ev = listen(o.sim, ['cyber:psycho', 'cyber:implant']);
      give(o, ['armL', 'legR']);
      o.R().psycho = PSY.max - PSY.gain;
      const r = o.L.activate(o.p, 'a1', {}); o.run(IMP_T);
      const on = ev.of('cyber:psycho', (e) => e.stage === 'on')[0];
      const mid = { state: o.R().state, arms: armsOf(o.p), legs: legsOf(o.p), caps: families(o).includes(STATUS.psycho), lost: !!ev.of('cyber:implant', (e) => e.stage === 'lost')[0] };
      o.run(PSY.burst - IMP_T + 0.2);
      const crash = ev.of('cyber:psycho', (e) => e.stage === 'crash')[0], warn = ev.of('cyber:psycho', (e) => e.stage === 'warn')[0];
      const after = { state: o.R().state, psycho: o.R().psycho, stunned: stunned(o, o.p), caps: families(o).includes(STATUS.psycho) };
      const ok = r.ok && on?.toast === TOAST.psycho && mid.state === 'psycho' && !mid.arms && !mid.legs && mid.caps && mid.lost && !!warn && !!crash && crash.dur === PSY.stun
        && after.state === 'normal' && after.psycho === 0 && after.stunned && !after.caps && o.G.ok();
      return { ok, r: r.ok || r.reason, mid, after, crash: crash?.dur, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- THE BIG LEAGUES (the Awakening)
  // with the ball, and within 2 s of having it: refused; after: the form, the meter at 0, the implants kept
  async awakening() {
    return court({ ball: true, others: [{ name: 'Mate', d: 30, s: -14, team: 0 }] }, (o) => {
      o.p.anime.meter.awaken = 1;
      const withBall = o.L.check(o.p, 'awaken', {}).reason ?? o.L.meters.awaken(o.p)?.reason;
      o.pl.ball.transfer(o.p, o.Mate, 'catch', { force: true, teammate: true }); o.run(0.5);
      o.p.anime.meter.awaken = 1;
      const early = o.L.meters.awaken(o.p);
      o.run(AWAKEN.noBallFor);
      give(o, ['armR']); o.R().psycho = 60;
      const r = awaken(o); o.run(0.1);
      const ok = withBall === TOAST.awakenBall && !early?.ok && early?.reason === TOAST.awakenBall && r?.ok && !!o.pl.forms.has(o.p, STATUS.awake)
        && o.R().psycho === 0 && armsOf(o.p) === 1 && slotId(o, 'a1') === IDS.theMoon && slotId(o, 'a3') === IDS.hyperthought && o.G.ok();
      return { ok, withBall, early: early?.ok || early?.reason, r: r?.ok || r?.reason, psycho: o.R().psycho, arms: armsOf(o.p), a1: slotId(o, 'a1'), a3: slotId(o, 'a3'), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- THE MOON
  // awakened, once: every implant's worth of caps (no more for the one he has), the form, 40 s; then the 8 s crash
  async theMoon() {
    return court({}, (o) => {
      o.run(AWAKEN.noBallFor + 0.1);
      give(o, ['legL']);
      const before = o.L.check(o.p, 'a1', {}).reason;                 // (Implants refuses nothing here: the slot is C)
      const aw = awaken(o); o.run(0.1);
      const r = o.L.activate(o.p, 'a1', {}); o.run(MOON.brace + MOON.build + MOON.rise + 0.1);
      const moon = { state: o.R().state, form: !!o.pl.forms.has(o.p, STATUS.moon), caps: (o.pl.mods.list(o.p) || []).find((m) => m.family === STATUS.moonCaps)?.caps };
      const again = o.L.check(o.p, 'a1', {}).reason;
      o.run(MOON.dur + 0.1);
      const after = { state: o.R().state, stunned: stunned(o, o.p), legs: legsOf(o.p), form: !!o.pl.forms.has(o.p, STATUS.moon) };
      const cap = (k) => (moon.caps?.[k] ?? moon.caps?.['pp.' + k])?.mul;
      const run = cap('move.run'), prep = cap('shoot.prep');
      const ok = before == null && aw?.ok && r.ok && moon.state === 'moon' && moon.form && Math.abs(run - IMPLANT.legRun * MOON.run) < 1e-6
        && Math.abs(prep - IMPLANT.armPrep * IMPLANT.armPrep) < 1e-6 && !!again
        && after.state === 'normal' && after.stunned && after.legs === 0 && !after.form && o.G.ok();
      return { ok, aw: aw?.ok || aw?.reason, r: r.ok || r.reason, moon: { ...moon, caps: Object.keys(moon.caps || {}), run, prep }, again, after, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- HYPERTHOUGHT
  // off the ball (the move variant): every opponent frozen, he moves, the shot is refused; time comes back after
  async hyperMove() {
    return court({ others: [{ name: 'Car', d: 70, s: 6, ball: true }, { name: 'Def', d: 24, s: 3 }] }, (o) => {
      o.run(AWAKEN.noBallFor + 0.1);
      const aw = awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['cyber:hyper']);
      const r = o.L.activate(o.p, 'a3', {}); o.run(HYPER.cast + 0.2);
      const on = ev.of('cyber:hyper', (e) => e.stage === 'on')[0];
      const frozen = !!o.pl.time.frozen(o.Def) && !!o.pl.time.frozen(o.Car);
      const gate = { shoot: o.pl.reserve.actionGate(o.p, ACT.SHOOT), steal: o.pl.reserve.actionGate(o.p, ACT.STEAL), dribble: o.pl.reserve.actionGate(o.p, ACT.DRIBBLE) };
      o.run(HYPER.freeze + 0.4);
      const back = !o.pl.time.frozen(o.Def) && !o.pl.time.frozen(o.Car);
      const ok = aw?.ok && r.ok && on?.kind === 'move' && frozen && !!gate.shoot && !!gate.steal && !gate.dribble && back && cd(o.p, IDS.hyperthought) > 0 && o.G.ok();
      return { ok, aw: aw?.ok || aw?.reason, r: r.ok || r.reason, kind: on?.kind, frozen, gate, back, G: o.G.brief() };
    });
  },
  // a teammate holds it near his rim: the ball taken, the dash past the frozen defenders, the dunk (it scores); time back
  // q14-protect3 (n27 / n42): with the ball, the cast before the freeze refuses ordinary and ability steals (an
  // unfrozen defender stole at 0.17 s), and the dash-and-dunk refuses ordinary blocks; ability blocks still meet it
  async hyperProtected() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'Mate', d: 22, s: -10, team: 0, ball: true }, { name: 'Def', d: 12, s: 0 }] }, (o) => {
      o.run(AWAKEN.noBallFor + 0.1);
      const aw = awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'handoff', { teammate: true, force: true }); o.run(0.05);
      const pr = probeAt(o.sim, o.p, o.Def);
      const r = o.L.activate(o.p, 'a3', {});
      o.run(0.1);
      const cast = { held: !!o.p.ball, steal: o.pl.contest.preview('steal', { defender: o.Def, target: o.p }).out, ability: o.pl.contest.preview('steal', { defender: o.Def, target: o.p, ability: true }).out };
      o.run(HYPER.cast + HYPER.freeze + 1.2); pr.off();
      const ok = aw?.ok && r.ok && cast.held && cast.steal === 'refused' && cast.ability === 'refused' && pr.seen && pr.ordinaryBlock === 'refused' && refusedOrPunish(pr.ordinarySteal) && pr.abilityBlock === 'open' && o.G.ok();
      return { ok, aw: aw?.ok || aw?.reason, r: r.ok || r.reason, cast, probe: pr, G: o.G.brief() };
    });
  },
  async hyperDunk() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'Mate', d: 22, s: -10, team: 0, ball: true }, { name: 'Def', d: 12, s: 0 }] }, (o) => {
      o.run(AWAKEN.noBallFor + 0.1);
      const aw = awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['cyber:hyper', EV.BALL_SCORE]);
      const r = o.L.activate(o.p, 'a3', {});
      let peak = 0; o.sim.hooks.frame.push(() => { peak = Math.max(peak, o.p.z || 0); });
      o.run(HYPER.cast + HYPER.freeze + 1.5);
      const stages = ev.of('cyber:hyper').map((e) => e.stage);
      const ok = aw?.ok && r.ok && stages.includes('take') && stages.includes('dunk') && stages.includes('off') && peak > 1 && ev.of(EV.BALL_SCORE).length === 1 && !o.pl.time.frozen(o.Def) && o.G.ok();
      return { ok, aw: aw?.ok || aw?.reason, r: r.ok || r.reason, stages, peak: r3(peak), scored: ev.of(EV.BALL_SCORE).length, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- the Zone: SHOCK
  // the meter drains 1%/s (Cyber's own record only), one more dribble, the range and assist mods
  async zone() {
    return court({}, (o) => {
      o.R().psycho = 40;
      const z = zoneOn(o); o.run(5);
      const drained = r3(40 - o.R().psycho);
      const fam = families(o).includes(STATUS.zone);
      const ok = z?.ok && Math.abs(drained - 5 * ZONE.drain) < 0.3 && fam && o.G.ok();
      return { ok, z: z?.ok || z?.reason, drained, fam, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- a borrowed moveset (Chrollo's path)
  // a hidden Style borrows the kit: its Implants works on his own record; awake in his OWN Awakening with the kit's
  // awakened slots, The Moon and Hyperthought refuse 'not awakened'; the end takes the record and every mod with it
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 30, s: 8, team: 0, style: 'test' }, { name: 'Def', d: 20, s: 8, ball: true }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'cyber', { source: 'test.borrow', by: q, dur: 20, awaken: 'kit' });
      o.run(0.05);
      const a1 = slotId(o, 'a1', q);
      const r = o.L.activate(q, 'a1', {}); o.run(IMP_T);
      const rec = q.anime.cyber ? { arms: armsOf(q), legs: legsOf(q), psycho: q.anime.cyber.psycho } : null;
      const mods1 = mine(o, q).length;
      o.pl.ball.transfer(o.Def, q, 'catch', { force: true, anyPhase: true }); o.run(0.05);   // (the test Awakening needs the ball)
      q.anime.meter.awaken = 1;
      const aw = o.L.meters.awaken(q); o.run(0.1);
      const slots = { a1: slotId(o, 'a1', q), a3: slotId(o, 'a3', q) };
      const refuse = { moon: o.L.check(q, 'a1', {}).reason, hyper: o.L.check(q, 'a3', {}).reason };
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const left = mine(o, q).length, gone = !q.anime.cyber;
      const ok = !!set?.ok && a1 === IDS.implant && r.ok && !!rec && rec.arms + rec.legs === 1 && rec.psycho === PSY.gain && mods1 >= 1
        && aw?.ok && slots.a1 === IDS.theMoon && slots.a3 === IDS.hyperthought && refuse.moon === TOAST.notAwake && refuse.hyper === TOAST.notAwake
        && left === 0 && gone && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, rec, mods1, aw: aw?.ok || aw?.reason, slots, refuse, left, gone, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // after Implants, Mine, the Zone, the Awakening, Hyperthought and the end of everything: no mods, freezes, forms,
  // reservations
  async noLeak() {
    return court({ others: [{ name: 'Car', d: 48, s: 0, ball: true }] }, (o) => {
      zoneOn(o); o.L.activate(o.p, 'a1', {}); o.run(IMP_T);
      ready(o.p, IDS.mine); o.L.activate(o.p, 'a3', {}); o.run(1.0);
      o.pl.ball.transfer(o.p, o.Car, 'catch', { force: true, anyPhase: true }); o.run(AWAKEN.noBallFor + 0.1);
      awaken(o); o.run(0.1);
      o.L.activate(o.p, 'a3', {}); o.run(HYPER.cast + HYPER.freeze + 0.5);
      o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test'); o.run(MINE.boost + 0.2);
      // the implants are his to keep (a buff, not a leak); every timed thing is gone
      const timed = mine(o, o.p).filter((m) => m.source !== STATUS.implant);
      const left = { timed: timed.map((m) => m.family), car: mine(o, o.Car).length, frozen: !!o.pl.time.frozen(o.Car), awake: !!o.pl.forms.has(o.p, STATUS.awake), res: !!o.pl.reserve.of(o.p) };
      const ok = !left.timed.length && !left.car && !left.frozen && !left.awake && !left.res && o.G.ok();
      return { ok, left, G: o.G.brief() };
    });
  },
};
