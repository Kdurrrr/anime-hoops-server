// RUBBERMAN on the play layer (request 12 §13; docs/anime/rubberman.md): Gear Switch (the V and B slots follow the
// gear; every gear move keeps its own cooldown), Gum Block (an enemy shot in the air: the arm reaches it, it comes back
// as a real free ball and he catches it; the official refusals), Gum Slap (a holder standing still has the ball
// knocked loose, not handed over; a dribble dodges it; a whiff spends it), Observe (a steal into him meets his dribble:
// he slips round it and keeps the ball), Undetermined Shot (tossed up, punched at the hoop from the toss's spot - a
// real shot that scores; too far refused), Liberation Dribble (a human's four presses on the green rings: a dribble per
// ring, every opponent down at the end; an early press ends it with no stun; the AI's presses come from its seeded
// odds), Drums of Basketball (the ball snatched off a holder, thrown off the glass, caught in the air, slammed for 3,
// once), the Zone (no ankle breaks; his ankle break stuns one more nearby enemy, not in a chain) and the no-leak sweep.
// Every test guards the ball's integrity every frame.
//   node tools/anime-test.mjs play-rubberman
import { makeSim } from './harness.js';
import { probeAt, refusedOrPunish } from './q14-probe.js';
import { PROT, PROT_KIND, EV, ACT } from '../play/contracts.js';
import { cooldownKey, getAbility } from '../core/ability.js';
import '../styles/rubberman/index.js';
import { gearOf } from '../styles/rubberman/index.js';
import { IDS, TOAST, GEAR, BLOCK, SLAP, OBSERVE, USHOT, LIB, DRUMS, ZONE, STATUS } from '../styles/rubberman/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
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
// a practice court with the play layer: you (RUBBERMAN, team 0) and the listed athletes; positions in feet from the
// hoop you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, gear = 'defense', others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'rubberman', ball, brain: 'idle' } });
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
    if (gear !== 'defense') { p.anime.rubberman = { gear, t: 0 }; }
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.run = (s) => sim.run(s, null, NO_STOP);
    out.holder = () => pl.holder()?.name ?? null;
    out.shoot = (q) => { const c = h.rimCenter ? h.rimCenter() : { x: h.x, y: h.y }; return pl.shoot.begin(q, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }); };
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const stateOf = (o, id) => o.L.abilities.stateOf(o.p, getAbility(id));
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const rubStatuses = (L, q) => (L.status.list ? L.status.list(q) : q.anime?.statuses || []).filter((s) => String(s.source || '').startsWith('rubberman.') || String(s.id || '').startsWith('rubberman.'));
const slotId = (o, slot) => o.L.slotAbility?.(o.p, slot)?.id ?? null;
const running = (o, id) => o.L.abilities.running(o.p).some((R) => (R.ab?.id || R.id) === id);
// a human source the test drives: keys pressed on the next read
function human(o) {
  let keys = [];
  o.pl.input.setHuman(o.p, () => { const k = keys; keys = []; return { pressed: k, down: new Set(k) }; });
  return { press: (...k) => { keys = k; }, off: () => o.pl.input.setHuman(o.p, null) };
}

export const tests = {
  // ---------------------------------------------------------------- GEAR SWITCH
  // starts on defense (V Gum Block, B Gum Slap); C swaps to offense (V Observe, B Undetermined Shot) with the official
  // toast; a gear move's cooldown is its own and survives the swaps
  async gearSlots() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => {
      const ev = listen(o.sim, ['rubberman:gear']);
      const s0 = { gear: gearOf(o.p), a2: o.L.check(o.p, 'a2', {}), ab2: slotId(o, 'a2'), ab3: slotId(o, 'a3') };
      const r1 = o.L.activate(o.p, 'a1', {});
      o.run(GEAR.shift + 0.1);
      const s1 = { gear: gearOf(o.p), ab2: slotId(o, 'a2'), ab3: slotId(o, 'a3') };
      const rO = o.L.activate(o.p, 'a2', {});                   // Observe goes on cooldown
      o.run(0.3);
      const again = o.L.check(o.p, 'a1', {});                  // the switch itself has its 15 s
      o.run(GEAR.cooldown);
      const r2 = o.L.activate(o.p, 'a1', {});
      o.run(GEAR.shift + 0.1);
      const s2 = { gear: gearOf(o.p), block: cd(o.p, IDS.gumBlock), observe: cd(o.p, IDS.observe) };
      const set = ev.filter((e) => e.stage === 'set');
      const ok = s0.gear === 'defense' && r1.ok && s1.gear === 'offense' && rO.ok && !again.ok && r2.ok && s2.gear === 'defense'
        && (s0.ab2 == null || s0.ab2 === IDS.gumBlock) && (s1.ab2 == null || s1.ab2 === IDS.observe) && (s1.ab3 == null || s1.ab3 === IDS.undeterminedShot)
        && s2.block === 0 && s2.observe > OBSERVE.cooldown - GEAR.cooldown - 2 && set[0]?.toast === TOAST.offense && set[1]?.toast === TOAST.defense && o.G.ok();
      return { ok, s0: { ...s0, a2: s0.a2.ok || s0.a2.reason }, r1: r1.ok || r1.reason, s1, rO: rO.ok || rO.reason, again: again.reason, r2: r2.ok || r2.reason, s2, toasts: set.map((e) => e.toast), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- GUM BLOCK
  // an enemy shot in the air within reach: the arm reaches the ball, it comes back as a free ball and he catches it;
  // the cooldown runs; the rubber arm is gone after
  async blockCatchesShot() {
    return court({ at: { d: 14, s: 0 }, others: [{ name: 'Sho', d: 30, s: 6, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['rubberman:gumBlock']);
      const none = o.L.check(o.p, 'a2', {});
      const s = o.shoot(o.Sho);
      let r = null;
      for (let i = 0; i < 40 && !r?.ok; i++) { o.run(0.05); if (o.L.check(o.p, 'a2', {}).ok) r = o.L.activate(o.p, 'a2', {}); }
      o.sim.run(BLOCK.wind + BLOCK.reachMax + BLOCK.pullMax + 0.4, () => (o.p.ball && !running(o, IDS.gumBlock) ? true : undefined), NO_STOP);
      o.run(0.1);
      const st = ev.map((e) => e.stage);
      const tethers = (o.pl.tether?.list?.() || []).filter((T) => String(T.source || '').startsWith('rubberman.')).length;
      const ok = none.reason === TOAST.onPlayer && !!(s.ok || s.buffered) && !!r?.ok && ['wind', 'reach', 'contact', 'catch', 'end'].every((x) => st.includes(x))
        && !!o.p.ball && Math.abs(cd(o.p, IDS.gumBlock) - BLOCK.cooldown) < 4 && tethers === 0 && o.G.ok();
      return { ok, none: none.reason, shot: s.ok || s.reason, r: r ? (r.ok || r.reason) : null, stages: st, ball: !!o.p.ball, holder: o.holder(), cd: cd(o.p, IDS.gumBlock), tethers, G: o.G.brief() };
    });
  },
  // the refusals: a teammate's shot ("shot by an enemy"); an enemy shot out of reach ("too far")
  async blockRefusals() {
    const mate = await court({ at: { d: 14, s: 0 }, others: [{ name: 'Mate', d: 30, s: 6, ball: true, team: 0 }] }, (o) => {
      o.shoot(o.Mate); let c = null;
      for (let i = 0; i < 12; i++) { o.run(0.05); c = o.L.check(o.p, 'a2', {}); }
      return c.reason;
    });
    const far = await court({ at: { d: 75, s: 0 }, others: [{ name: 'Sho', d: 22, s: 6, ball: true }] }, (o) => {
      o.shoot(o.Sho); let c = null;
      for (let i = 0; i < 12; i++) { o.run(0.05); c = o.L.check(o.p, 'a2', {}); }
      return c.reason;
    });
    return { ok: mate === TOAST.enemyShot && far === TOAST.tooFar, mate, far };
  },

  // ---------------------------------------------------------------- GUM SLAP
  // a holder standing still in reach: the ball is knocked loose (not handed to him); the holder loses it
  async slapKnocksLoose() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 40, s: 2, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['rubberman:gumSlap']);
      const r = o.L.activate(o.p, 'a3', { dir: { x: o.Car.pos.x - o.p.pos.x, y: o.Car.pos.y - o.p.pos.y } });
      o.run(SLAP.twist + SLAP.swipe + 0.02);
      const atHit = { car: !!o.Car.ball, me: !!o.p.ball };
      o.run(SLAP.snap + 0.1);
      const knock = ev.find((e) => e.stage === 'knock');
      const ok = r.ok && !!knock && !atHit.car && !atHit.me && !o.Car.ball && Math.abs(cd(o.p, IDS.gumSlap) - SLAP.cooldown) < 2 && o.G.ok();
      return { ok, r: r.ok || r.reason, stages: ev.map((e) => e.stage), atHit, holder: o.holder(), cd: cd(o.p, IDS.gumSlap), G: o.G.brief() };
    });
  },
  // a holder in his dribble (dribble frames): the slap is dodged, the ball stays; with nobody in reach it whiffs and is spent
  async slapDodgedAndWhiff() {
    const dodged = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 40, s: 2, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['rubberman:gumSlap']);
      o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { dur: 2, kind: PROT_KIND.DRIBBLE, source: 'test' });
      o.pl.protect.open(o.Car, PROT.STEAL, { dur: 2, kind: PROT_KIND.DRIBBLE, source: 'test' });
      const r = o.L.activate(o.p, 'a3', { dir: { x: o.Car.pos.x - o.p.pos.x, y: o.Car.pos.y - o.p.pos.y } });
      o.run(SLAP.twist + SLAP.swipe + SLAP.snap + 0.15);
      return { r: r.ok || r.reason, stages: ev.map((e) => e.stage), car: !!o.Car.ball, cd: cd(o.p, IDS.gumSlap), G: o.G.ok() };
    });
    const whiff = await court({ at: { d: 30, s: 0 } }, (o) => {
      const ev = listen(o.sim, ['rubberman:gumSlap']);
      const r = o.L.activate(o.p, 'a3', { dir: { x: 1, y: 0 } });
      o.run(SLAP.twist + SLAP.swipe + SLAP.snap + 0.15);
      return { r: r.ok || r.reason, stages: ev.map((e) => e.stage), cd: cd(o.p, IDS.gumSlap) };
    });
    const ok = dodged.r === true && dodged.stages.includes('dodged') && dodged.car && dodged.G && whiff.r === true && whiff.stages.includes('whiff') && whiff.cd > SLAP.cooldown - 2;
    return { ok, dodged, whiff };
  },

  // ---------------------------------------------------------------- OBSERVE
  // offense gear with the ball: a defender's steal into him meets his dribble - he slips round it and keeps the ball
  async observeSlips() {
    return court({ ball: true, gear: 'offense', at: { d: 30, s: 0 }, others: [{ name: 'Th', d: 28, s: 1 }] }, (o) => {
      const ev = listen(o.sim, ['rubberman:observe']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a2', {});
      o.run(OBSERVE.ready + 0.1);
      const prot = o.pl.protect.has(o.p, PROT.STEAL);
      o.pl.input.setAim(o.Th, { x: o.p.pos.x, y: o.p.pos.y });
      o.pl.input.press(o.Th, ACT.STEAL, {});
      o.run(0.8);
      const kept = !!o.p.ball, moved = r3(D2(x0, o.p.pos)), dodges = ev.filter((e) => e.stage === 'dodge').length;
      o.run(OBSERVE.dur);
      const off = ev.some((e) => e.stage === 'off') && !o.pl.protect.has(o.p, PROT.STEAL);
      const calm = ev.find((e) => e.stage === 'calm');
      const ok = r.ok && prot && kept && dodges >= 1 && moved > 1 && off && calm?.toast === TOAST.observe && o.G.ok();
      return { ok, r: r.ok || r.reason, prot, kept, moved, dodges, off, holder: o.holder(), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- UNDETERMINED SHOT
  // offense gear, deep on his half: tossed up, punched at the hoop from the ball's spot in the air; it scores
  async ushotScores() {
    return court({ ball: true, gear: 'offense', at: { d: 30, s: 2 } }, (o) => {
      const ev = listen(o.sim, ['rubberman:ushot', EV.BALL_SCORE, EV.BALL_RELEASE]);
      const r = o.L.activate(o.p, 'a3', {});
      for (let i = 0; i < 80 && !ev.some((e) => e.type === EV.BALL_SCORE); i++) o.run(0.05);
      const st = ev.filter((e) => e.stage).map((e) => e.stage), strike = ev.find((e) => e.stage === 'strike'), sc = ev.find((e) => e.type === EV.BALL_SCORE);
      const ok = r.ok && ['gather', 'toss', 'punch', 'strike'].every((x) => st.includes(x)) && (strike?.ball?.z ?? 0) >= USHOT.catchZMin - 0.5
        && !!sc && sc.pts >= 2 && Math.abs(cd(o.p, IDS.undeterminedShot) - USHOT.cooldown) < 6 && o.G.ok();
      return { ok, r: r.ok || r.reason, stages: st, z: r3(strike?.ball?.z), pts: sc?.pts ?? null, G: o.G.brief() };
    });
  },
  // too far from the hoop: the official refusal, nothing spent
  async ushotTooFar() {
    return court({ ball: true, gear: 'offense', at: { d: 41, s: 22 } }, (o) => {             // (practice: the nearer hoop is his - go wide)
      const c = o.L.check(o.p, 'a3', {});
      return { ok: c.reason === TOAST.hoopFar && cd(o.p, IDS.undeterminedShot) === 0, reason: c.reason };
    });
  },

  // ---------------------------------------------------------------- LIBERATION DRIBBLE
  // a human presses C on each green ring: four dribbles, then the burst - every opponent goes down
  async libSuccess() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 24, s: 4 }, { name: 'B', d: 36, s: -6 }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      const H = human(o), ev = listen(o.sim, ['rubberman:liberation']);
      const r = o.L.activate(o.p, 'a1', {});
      const t0 = o.pl.now();
      for (const b of LIB.beats) { o.run(Math.max(0, t0 + b - o.pl.now() - 0.02)); H.press('KeyC'); o.run(0.05); }
      o.run(LIB.late + 0.3 + LIB.burst);
      H.off();
      const beats = ev.filter((e) => e.stage === 'beat'), burst = ev.find((e) => e.stage === 'burst');
      const down = [o.A, o.B].filter((q) => q.down).length;
      const ok = aw.ok && r.ok && beats.length === 4 && beats.every((e) => e.moved) && !!burst && burst.hit.filter((h) => h.ok).length === 2 && down === 2
        && !!o.p.ball && Math.abs(cd(o.p, IDS.liberationDribble) - LIB.cooldown) < 6 && ev.find((e) => e.stage === 'open')?.toast === TOAST.green && o.G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, stages: ev.map((e) => e.stage), grades: beats.map((e) => e.grade), down, ball: !!o.p.ball, cd: cd(o.p, IDS.liberationDribble), G: o.G.brief() };
    });
  },
  // a press before the first ring is green: "Too early!", it ends there, nobody is stunned, the cooldown is spent
  async libEarlyFails() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 24, s: 4 }] }, (o) => {
      awaken(o); o.run(0.1);
      const H = human(o), ev = listen(o.sim, ['rubberman:liberation']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(0.3); H.press('KeyC'); o.run(0.1);
      o.run(LIB.beats[3] + 0.5);
      H.off();
      const fail = ev.find((e) => e.stage === 'fail');
      const ok = r.ok && fail?.why === 'early' && fail.toast === TOAST.early && !ev.some((e) => e.stage === 'burst') && !o.A.down
        && !running(o, IDS.liberationDribble) && cd(o.p, IDS.liberationDribble) > LIB.cooldown - 6 && !!o.p.ball && o.G.ok();
      return { ok, r: r.ok || r.reason, stages: ev.map((e) => e.stage), fail: fail ? { why: fail.why, toast: fail.toast } : null, aDown: !!o.A.down, G: o.G.brief() };
    });
  },
  // the AI: its presses come from the seeded odds of its difficulty - deterministic per seed, never a sure thing
  async libAIOdds() {
    const one = (seed, difficulty) => court({ seed, ball: true, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 24, s: 4 }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['rubberman:liberation']);
      o.L.activate(o.p, 'a1', { difficulty });
      o.run(LIB.beats[3] + LIB.late + 0.4 + LIB.burst);
      return ev.some((e) => e.stage === 'burst') ? 'win' : ev.find((e) => e.stage === 'fail')?.why || 'none';
    });
    const easy = [], hard = [], again = [];
    for (const s of [3, 4, 5, 6, 7, 8]) easy.push(await one(s, 'easy'));
    for (const s of [3, 4, 5, 6]) hard.push(await one(s, 'hard'));
    for (const s of [3, 4]) again.push(await one(s, 'easy'));
    const ok = easy.includes('late') && hard.includes('win') && [...easy, ...hard].every((x) => x === 'win' || x === 'late') && again[0] === easy[0] && again[1] === easy[1];
    return { ok, easy, hard, again, odds: LIB.aiHit };
  },
  // without the ball: the official refusal
  async libNoBall() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 40, s: 0 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Car, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      const c = o.L.check(o.p, 'a1', {});
      return { ok: c.reason === TOAST.noBall, reason: c.reason };
    });
  },

  // ---------------------------------------------------------------- DRUMS OF BASKETBALL
  // an enemy holder in reach on his half: the arm snatches it, it goes off the glass, he bounds, leaps, catches and
  // slams for 3 - once
  async drumsScores3() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 40, s: 4 }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Car, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      const ev = listen(o.sim, ['rubberman:drums', EV.BALL_SCORE]);
      const r = o.L.activate(o.p, 'a2', {});
      for (let i = 0; i < 120 && !ev.some((e) => e.type === EV.BALL_SCORE); i++) o.run(0.05);
      o.run(0.8);
      const sc = ev.filter((e) => e.type === EV.BALL_SCORE), st = ev.filter((e) => e.stage).map((e) => e.stage);
      const ok = aw.ok && r.ok && ['reach', 'take', 'throw', 'leap', 'catch', 'dunk', 'slam'].every((x) => st.includes(x))
        && sc.length === 1 && sc[0].pts === DRUMS.pts && stateOf(o, IDS.drums).uses === 0 && o.pl.reserve.list().length === 0 && !running(o, IDS.drums) && o.G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, stages: st, pts: sc.map((e) => e.pts), uses: stateOf(o, IDS.drums).uses, G: o.G.brief() };
    });
  },
  // q14-protect3 (n24): from the catch the once-only slam is committed - an ordinary jump block and steal are refused
  // at the dunk, an ability block (a special counter) still meets it; the toss off the glass stays exposed
  async drumsSlamProtected() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 40, s: 4 }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Car, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      const pr = probeAt(o.sim, o.p, o.Car);
      const r = o.L.activate(o.p, 'a2', {});
      for (let i = 0; i < 120 && !pr.seen; i++) o.run(0.05);
      o.run(1.2); pr.off();
      const ok = aw.ok && r.ok && pr.seen && pr.ordinaryBlock === 'refused' && refusedOrPunish(pr.ordinarySteal) && pr.abilityBlock === 'open' && o.G.ok();
      return { ok, r: r.ok || r.reason, probe: pr, G: o.G.brief() };
    });
  },
  // the refusals: from too far ("Too far away from hoop!"); with nobody holding the ball near him
  async drumsRefusals() {
    const far = await court({ ball: true, at: { d: 41, s: 24 }, others: [{ name: 'Car', d: 41, s: 14 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Car, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      return o.L.check(o.p, 'a2', {}).reason;
    });
    const none = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 30 + DRUMS.grab + 12, s: 0 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Car, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      return o.L.check(o.p, 'a2', {}).reason;
    });
    return { ok: far === TOAST.drumsFar && none === TOAST.drumsBall, far, none };
  },

  // ---------------------------------------------------------------- Zone RUBBER
  // he can't be ankle broken; an ankle break of his stuns the nearest other enemy near the fallen one - one per gap
  async zoneRubber() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'V', d: 28, s: 2 }, { name: 'N', d: 26, s: 6 }, { name: 'Far', d: 60, s: 0 }] }, (o) => {
      const z = zoneOn(o); o.run(0.1);
      const ev = listen(o.sim, ['rubberman:zone']);
      const immune = rubStatuses(o.L, o.p).some((s) => s.id === STATUS.zoneImmune) && o.pl.protect.immune(o.p, 'abilityAnkle') && o.pl.protect.immune(o.p, 'failedStealAnkle');
      o.L.bus.emit(EV.ANKLE, { who: o.V, by: o.p, state: 'down' });
      o.run(0.05);
      const first = ev.filter((e) => e.stage === 'stun');
      o.L.bus.emit(EV.ANKLE, { who: o.N, by: o.p, state: 'down' });       // inside the gap: no chain
      o.run(0.05);
      const second = ev.filter((e) => e.stage === 'stun').length;
      const nStun = rubStatuses(o.L, o.N).some((s) => s.id === STATUS.zoneStun);
      o.L.meters.endZone(o.p, 'test'); o.run(0.1);
      const after = rubStatuses(o.L, o.p).length;
      const ok = z.ok && immune && first.length === 1 && first[0].victim === o.N && first[0].ok && nStun && second === 1 && after === 0 && ZONE.gap > 0;
      return { ok, z: z.ok || z.reason, immune, first: first.map((e) => e.victim?.name), nStun, second, after };
    });
  },

  // ---------------------------------------------------------------- no leak: mid-move disconnect, Awakening and Zone end, unequip
  async noLeakBlock() {
    return court({ at: { d: 14, s: 0 }, others: [{ name: 'Sho', d: 30, s: 6, ball: true }] }, (o) => {
      zoneOn(o); o.run(0.1);
      o.shoot(o.Sho);
      for (let i = 0; i < 40 && !running(o, IDS.gumBlock); i++) { o.run(0.05); if (o.L.check(o.p, 'a2', {}).ok) o.L.activate(o.p, 'a2', {}); }
      o.run(BLOCK.wind + 0.05);                                             // mid Gum Block (an arm out)...
      o.L.cleanupSource(o.p, 'leave');                                      // ...a disconnect
      o.L.meters.endZone(o.p, 'test');
      o.L.unequip(o.p);
      o.run(0.6);
      const res = {
        reserved: o.pl.reserve.list().length,
        mods: [o.p, o.Sho].map((q) => o.pl.mods.list(q).length).reduce((a, b) => a + b, 0),
        statuses: [o.p, o.Sho].map((q) => rubStatuses(o.L, q).length).reduce((a, b) => a + b, 0),
        runs: o.L.abilities.running(o.p).length,
        tethers: (o.pl.tether?.list?.() || []).filter((T) => String(T.source || '').startsWith('rubberman.')).length,
        challenges: o.pl.challenge?.of?.(o.p) ? 1 : 0,
      };
      return { ok: Object.values(res).every((v) => v === 0) && o.G.ok(), res, G: o.G.brief() };
    });
  },
  // mid Liberation (a challenge open) and mid Drums (a reservation, an aerial board pass) when he leaves: nothing left
  async noLeakAwakened() {
    const lib = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 24, s: 4 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.L.activate(o.p, 'a1', { difficulty: 'hard' }); o.run(0.5);
      const open = !!o.pl.challenge.of(o.p);
      o.L.cleanupSource(o.p, 'leave'); o.L.meters.endAwaken(o.p, 'test'); o.L.unequip(o.p); o.run(0.4);
      return { open, ch: o.pl.challenge.of(o.p) ? 1 : 0, runs: o.L.abilities.running(o.p).length, prot: o.pl.protect.has(o.p, PROT.STEAL) ? 1 : 0, G: o.G.ok() };
    });
    const drums = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 40, s: 4 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Car, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      o.L.activate(o.p, 'a2', {}); o.run(DRUMS.reach + DRUMS.windup * 0.5);
      o.L.cleanupSource(o.p, 'leave'); o.L.meters.endAwaken(o.p, 'test'); o.L.unequip(o.p); o.run(0.6);
      return { reserved: o.pl.reserve.list().length, runs: o.L.abilities.running(o.p).length, statuses: rubStatuses(o.L, o.p).length,
        tethers: (o.pl.tether?.list?.() || []).filter((T) => String(T.source || '').startsWith('rubberman.')).length, G: o.G.ok() };
    });
    const ok = lib.open && lib.ch === 0 && lib.runs === 0 && lib.prot === 0 && lib.G && drums.reserved === 0 && drums.runs === 0 && drums.statuses === 0 && drums.tethers === 0 && drums.G;
    return { ok, lib, drums };
  },
};
