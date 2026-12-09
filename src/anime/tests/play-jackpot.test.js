// JACKPOT through the play layer (directive 07 §21.2, §22, §27 situation 8; docs/anime/jackpot.md "On the play layer"):
// every ability through the shared interfaces - the action slot, dribble frames, play.steal / play.pass / play.ball /
// play.ankle / play.move / play.block - with one ball and at most one holder checked every frame of every test.
//   node tools/anime-test.mjs play-jackpot
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { getAbility } from '../core/ability.js';
import { ACT, PROT, PROT_KIND, EV, CAUSE, STEAL_OUT } from '../play/contracts.js';
import { P } from '../parity/index.js';
import { FreeBall } from '../../hoop.js';
import '../styles/jackpot/index.js';
import { IDS, STATUS, isLuckyPass } from '../styles/jackpot/index.js';
import { STEAL, DICE, JACKPOT, DASH, BOUNCE, PLAY } from '../styles/jackpot/config.js';
import { playOf } from '../styles/jackpot/play.js';

const NS = { stopAtOver: false };
const r2 = (v) => (v == null ? v : Math.round(v * 100) / 100);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };

// one ball, at most one holder, every frame (held + free game balls = 1)
function watcher(sim) {
  const W = { frames: 0, twoHolders: 0, balls: 0 };
  W.check = () => {
    W.frames++;
    const h = sim.world.athletes.filter((a) => a.ball).length;
    if (h > 1) W.twoHolders++;
    if (h + sim.layer.engine.gameBalls().filter((b) => !b.heldBy).length !== 1) W.balls++;
  };
  W.ok = () => W.twoHolders === 0 && W.balls === 0 && sim.play.integrity.twoHolders === 0 && sim.play.errors.length === 0;
  W.sum = () => ({ frames: W.frames, twoHolders: W.twoHolders, badBallCount: W.balls, errors: sim.play.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`).slice(0, 3) });
  return W;
}

// a practice court with the play layer on: you (JACKPOT) facing the near hoop, others placed along f (toward it)
async function court({ seed = 5, ball = true } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'jackpot', ball } });
  // (until the lead's play/index.js sets layer.play itself: the Styles find the play layer there)
  if (!sim.layer.play) sim.layer.play = sim.play;
  const you = sim.you, h = sim.hoops[0], E = sim.layer.engine, L = sim.layer, play = sim.play;
  you.animeTeam = 0;
  E.blink(you, h.x + h.dir * 24, h.y, { anywhere: true, stop: true });
  const f = { x: -h.dir, y: 0 };
  you.facing = Math.atan2(f.y, f.x);
  const at = (fw, side) => ({ x: you.pos.x + f.x * fw - f.y * side, y: you.pos.y + f.y * fw + f.x * side });
  const add = (o) => {
    const pt = at(o.fw ?? 5, o.side ?? 0);
    const a = sim.add({ name: o.name, x: pt.x, y: pt.y, brain: 'idle', ball: !!o.ball, facing: o.facing ?? Math.atan2(you.pos.y - pt.y, you.pos.x - pt.x) });
    a.animeTeam = o.team ?? 1;
    if (o.style) L.equip(a, o.style, { zone: o.zone });
    return a;
  };
  const W = watcher(sim);
  const run = (s, fn = null) => sim.run(s, (x) => { W.check(); return fn ? fn(x) : undefined; }, NS);
  const until = (pred, s) => { let hit = false; run(s, (x) => { if (pred(x)) { hit = true; return false; } }); return hit; };
  sim.run(0.2, null, NS);
  return { sim, you, h, f, at, add, L, E, play, W, run, until };
}
async function withCourt(o, fn) { const c = await court(o); try { return await fn(c); } finally { c.sim.dispose(); } }
const listen = (L, type) => { const list = []; L.bus.on(type, (e) => list.push(e)); return list; };
const slotOf = (L, p, s) => { const S = L.state(p)?.slots?.[s]; return S ? (S.followup ? S.followup.id : S.id) : null; };
const follow = (L, p, slot, fromId, id) => L.abilities.unlockFollowup(p, slot, getAbility(fromId), id, 6);
async function awaken(c) { return withDev(() => { c.L.dev.refill(c.you, 'awaken', 1); return c.L.activate(c.you, 'awaken'); }); }

export const tests = {
  // the bridge: the Styles layer carries the play layer; nothing is found without it
  bridge() {
    const fake = { layer: { play: { disposed: false, id: 1 } } };
    const ok = playOf(fake)?.id === 1 && playOf({ layer: {} }) === null && playOf({ layer: { play: { disposed: true } } }) === null && playOf(null) === null;
    return { ok };
  },

  // §21.1 the action slot: Jackpot Steal occupies 'ability:jackpot.jackpotSteal' for its run - an ordinary steal pressed
  // meanwhile is refused 'busy' (matrix ability.*.* = X) - and the slot is free again when the run ends. A press the
  // matrix refuses (mid-shot) is refused by the ability too, at no cost.
  async actionSlot() {
    return withCourt({ ball: false }, async (c) => {
      const { you, L, play, run, add } = c;
      add({ name: 'Carrier', fw: 9, ball: true });
      const r = L.activate(you, 'a2', {});
      const during = play.actions.is(you, 'ability'), id = play.actions.current(you)?.id;
      const press = play.input.press(you, ACT.STEAL);
      run(STEAL.windup + STEAL.track + STEAL.strike + STEAL.recover + 0.1);
      const after = play.actions.is(you, 'ability');
      return { ok: r.ok && during && id === 'ability:' + IDS.steal && !press.ok && press.reason === 'busy' && !after && c.W.ok(), act: r.ok, during, id, press: press.reason, after, ...c.W.sum() };
    });
  },
  async slotRefusedMidShot() {
    return withCourt({}, async (c) => {
      const { you, L, play, run, add } = c;
      add({ name: 'Def', fw: 6 });
      play.input.press(you, ACT.SHOOT, { hold: true });
      run(0.05);
      const r = L.activate(you, 'a1', {});
      const st = L.abilities.stateOf(you, getAbility(IDS.bounce));
      run(1.5);
      return { ok: !r.ok && r.reason === 'busy' && st.charges === st.chargesMax && c.W.ok(), r, ...c.W.sum() };
    });
  },

  // §27 situation 8: no dribbles left, the defender in front steals as you Lucky Bounce round him - its dribble frames
  // break HIS ankles (failed-steal cause) and you keep the ball; no charge was spent. Without the Bounce a steal from
  // beside you takes the ball.
  async bounceDribbleFrames() {
    const one = (bounce) => withCourt({}, async (c) => {
      const { you, L, play, run, add } = c;
      const d = add({ name: 'Def', fw: 5 });
      const s2 = bounce ? d : add({ name: 'Stealer', fw: 0.5, side: 3.2 });
      play.dribble.set(you, 0);
      const ev = listen(L, EV.STEAL), ank = listen(L, EV.ANKLE);
      // the bounce swings round Def on the stealer's side (the stick picks it); the steal is pressed as the bounce
      // leaves the prep, so its active window falls inside the dribble frames
      const r = bounce ? L.activate(you, 'a1', {}) : { ok: true };
      if (bounce) run(BOUNCE.prep);
      const press = play.input.press(s2, ACT.STEAL, { dir: { x: you.pos.x - s2.pos.x, y: you.pos.y - s2.pos.y } });
      let prot = null;
      run(0.6, () => { if (!prot) prot = play.protect.has(you, PROT.STEAL); });
      const s = ev.find((e) => e.who === s2) || {};
      const down = ank.find((e) => e.who === s2 && e.state === 'down');
      run(1.2);
      return { act: r.ok, prot: prot ? prot.kind : null, press: press.ok, result: s.result, down: down?.cause ?? null, holder: play.holder()?.name, charges: play.dribble.charges(you).n, defStunned: L.status.has(d, STATUS.bounceStun) || null, ...c.W.sum(), poss: c.W.ok() };
    });
    const b = await one(true), n = await one(false);
    const ok = b.act && b.prot === PROT_KIND.DRIBBLE && b.press && b.result === 'ankle' && b.down === CAUSE.FAILED_STEAL_ANKLE && b.holder === 'You' && b.charges === 0 && b.poss
      && n.prot === null && n.result === 'steal' && n.holder === 'Stealer' && n.poss;
    return { ok, bounce: b, none: n };
  },

  // Jackpot Steal vs the carrier: open (a steal, through play.steal.resolveAbility), into a protected evasive dribble
  // (dribble frames: the stealer's ankles break, cause failedStealAnkle; the ball stays), into an ability window's
  // i-frames against ability steals (pierced: a steal - an ordinary ability steal is refused there), and in the WIN
  // against the dribble (pierced: a steal)
  async stealVsProtectedDribble() {
    const one = (mode) => withCourt({ ball: false }, async (c) => {
      const { you, L, play, run, add } = c;
      const q = add({ name: 'Carrier', fw: 6, ball: true, facing: 0 });
      if (mode === 'win') L.status.apply(you, { id: STATUS.win, cat: 'buff', family: 'speed', dur: 5, show: false });
      const ev = listen(L, EV.STEAL), ank = listen(L, EV.ANKLE), res = listen(L, 'ability:resolve');
      const r = L.activate(you, 'a2', {});
      // the strike lands STEAL.windup + STEAL.track after the press: the carrier's move covers it
      const strike = STEAL.windup + STEAL.track;
      if (mode === 'dribble' || mode === 'win') { run(strike - 0.2); play.dribble.evade(q, { dir: 'back' }); }
      else if (mode === 'iframes') { run(strike - 0.2); play.protect.open(q, PROT.STEAL_ABILITY, { dur: 0.6, kind: PROT_KIND.IFRAME, source: 'test' }); }
      let prot = null;
      run(0.6, () => { if (!prot && play.protect.has(q, PROT.STEAL_ABILITY)) prot = play.protect.has(q, PROT.STEAL_ABILITY).kind; });
      const out = res.find((e) => e.who === you) || {};
      const s = ev.find((e) => e.who === you) || {};
      return { mode, act: r.ok, prot, ok: !!out.ok, steal: s.result ?? null, ability: s.ability ?? null, down: ank.find((e) => e.who === you && e.state === 'down')?.cause ?? null, holder: play.holder()?.name, follow: slotOf(L, you, 'a2'), poss: c.W.ok(), ...c.W.sum() };
    });
    const open = await one('open'), dribble = await one('dribble'), fake = await one('iframes'), win = await one('win');
    // (the same i-frames refuse an ability steal that doesn't pierce them)
    const refused = await withCourt({ ball: false }, async (c) => {
      const q = c.add({ name: 'Carrier', fw: 2, ball: true });
      c.play.protect.open(q, PROT.STEAL_ABILITY, { dur: 1, kind: PROT_KIND.IFRAME, source: 'test' });
      return c.play.steal.resolveAbility(c.you, q, {}).out;
    });
    const ok = open.act && open.ok && open.steal === 'steal' && open.ability && open.holder === 'You'
      && dribble.prot === PROT_KIND.DRIBBLE && !dribble.ok && dribble.steal === 'ankle' && dribble.down === CAUSE.FAILED_STEAL_ANKLE && dribble.holder === 'Carrier'
      && fake.prot === PROT_KIND.IFRAME && fake.ok && fake.steal === 'steal' && fake.holder === 'You' && refused === STEAL_OUT.REFUSED
      && win.prot === PROT_KIND.DRIBBLE && win.ok && win.holder === 'You'
      && [open, dribble, fake, win].every((x) => x.poss);
    return { ok, open, dribble, iframes: fake, refused, win };
  },

  // Jackpot Steal as ball recovery: a loose ball (play.ball.transfer 'recover') and a pass in the air (an ability
  // interception); a Lucky Pass is never its target
  async stealRecovery() {
    const loose = await withCourt({ ball: false }, async (c) => {
      const { you, play, run, add, sim } = c;
      const q = add({ name: 'Opp', fw: 7, ball: true });
      play.ball.loose(q, { vel: { vx: 0, vy: 0, vz: 1 } });
      run(0.3);
      const r = c.L.activate(you, 'a2', {});
      run(0.8);
      const tr = play.ball.transfers.filter((t) => t.to === you).map((t) => t.how);
      return { act: r.ok, holder: play.holder()?.name, how: tr, poss: c.W.ok(), ...c.W.sum(), free: sim.balls.length };
    });
    const pass = await withCourt({ ball: false }, async (c) => {
      const { you, play, run, add, at } = c;
      const q = add({ name: 'Passer', fw: 3, side: -10, ball: true });
      const m = add({ name: 'Receiver', fw: 3, side: 10 });
      const res = listen(c.L, 'ability:resolve');
      // the pass crosses 3 ft in front of you about when the steal strikes
      const t = play.pass.throw(q, { to: m, speed: 20 });
      const r = c.L.activate(you, 'a2', {});
      run(0.8);
      const tr = play.ball.transfers.filter((x) => x.to === you).map((x) => x.how);
      const rr = res.find((e) => e.who === you);
      return { act: r.ok, thrown: t.ok, resolved: rr ? (rr.ok ? rr.result?.how : rr.run?.result?.reason) : null, holder: play.holder()?.name, how: tr, poss: c.W.ok(), ...c.W.sum() };
    });
    const ok = loose.act && loose.holder === 'You' && loose.how.includes('recover') && loose.poss
      && pass.act && pass.thrown && pass.holder === 'You' && pass.how.includes('intercept') && pass.poss;
    return { ok, loose, pass };
  },

  // Lucky Pass through play.pass.throw: an enhanced flight (PROT.INTERCEPT) the receiver catches; an ordinary jumping
  // defender in the lane can't take it (interceptRule refuses), an ability interception could
  async luckyPassEnhanced() {
    return withCourt({}, async (c) => {
      const { you, L, play, run, add } = c;
      const mate = add({ name: 'Mate', fw: -2, side: 16, team: 0 });
      const opp = add({ name: 'Opp', fw: 8 });
      follow(L, you, 'a1', IDS.bounce, IDS.pass);
      const dir = { x: mate.pos.x - you.pos.x, y: mate.pos.y - you.pos.y };
      const r = L.activate(you, 'a1', { dir });
      let F = null, ord = 'unset', abil = 'unset', lucky = false;
      run(0.6, () => {
        const f = play.ball.flight();
        if (f && !F) {
          F = { protect: [...f.protect], style: f.ball?.why };
          lucky = isLuckyPass(f.ball);
          const vol = { x: f.ball.x, y: f.ball.y, r: 2, z0: 0, z1: 20 };
          ord = !!play.pass.interceptRule(opp, f, { vol, h: 1 / 120 });
          abil = !!play.pass.interceptRule(opp, f, { ability: true, vol, h: 1 / 120 });
        }
      });
      const caught = c.until(() => mate.ball, 2);
      return { ok: r.ok && F && F.protect.includes(PROT.INTERCEPT) && lucky && ord === false && abil === true && caught && c.W.ok(), act: r.ok, F, lucky, ord, abil, caught, ...c.W.sum() };
    });
  },

  // Lucky Dash through play.move.dash: the dash runs (play.move.driving), carries the ball, and the carry is ordinary-
  // steal i-frames (stealOutcome REFUSED for an ordinary steal, OPEN for an ability steal: Jackpot Steal pierces)
  async luckyDash() {
    return withCourt({}, async (c) => {
      const { you, L, play, run, add, f } = c;
      const opp = add({ name: 'Opp', fw: -10, side: 10 });
      follow(L, you, 'a2', IDS.steal, IDS.dash);
      const from = { x: you.pos.x, y: you.pos.y };
      const r = L.activate(you, 'a2', { dir: { x: -f.x, y: -f.y } });
      run(0.2);
      const driving = !!play.move.driving(you), w = play.protect.has(you, PROT.STEAL);
      const ord = play.protect.stealOutcome(opp, you).out, abil = play.protect.stealOutcome(opp, you, { ability: true, pierce: [PROT_KIND.IFRAME] }).out;
      run(1.4);
      const travel = Math.hypot(you.pos.x - from.x, you.pos.y - from.y);
      const ok = r.ok && driving && w?.kind === PROT_KIND.IFRAME && ord === STEAL_OUT.REFUSED && abil === STEAL_OUT.OPEN && travel > DASH.dist * 0.75 && !!you.ball && !play.protect.has(you, PROT.STEAL) && c.W.ok();
      return { ok, act: r.ok, driving, kind: w?.kind, ord, abil, travel: r2(travel), held: !!you.ball, ...c.W.sum() };
    });
  },

  // Lucky Shot through the play layer's launch: from 30 ft, solved onto the rim, scored (shoot.js track claims it once)
  async luckyShot() {
    return withDev(() => withCourt({}, async (c) => {
      const { you, L, play, run, E, h } = c;
      E.blink(you, h.x + h.dir * 30, h.y + 3, { anywhere: true, stop: true });
      run(0.1);
      await awaken(c); run(0.2);
      L.dev.force(you, IDS.dice, 'shot'); L.activate(you, 'a1', {}); run(DICE.roll + 0.1);
      const slot = slotOf(L, you, 'a1');
      const scored0 = play.shoot.scored;
      const r = L.activate(you, 'a1', {});
      let rec = null;
      c.until(() => { const b = c.sim.balls.find((x) => x.shot); if (b) rec = b.shot; return rec?.judged; }, 4);
      return { ok: slot === IDS.shot && r.ok && rec?.anime === 'luckyShot' && !!rec.scored && play.shoot.scored === scored0 + 1 && c.W.ok(), slot, act: r.ok, kind: rec?.anime, scored: !!rec?.scored, claimed: play.shoot.scored - scored0, ...c.W.sum() };
    }));
  },

  // Lucky Pull: an opponent's shot in the air is pulled out of its flight (judged a miss), steered to you and taken
  // through play.ball.transfer('pull'), never scored
  async luckyPull() {
    return withDev(() => withCourt({}, async (c) => {
      const { you, L, play, run, add, E, h } = c;
      const q = add({ name: 'Shooter', fw: -8, side: 6 });
      await awaken(c); run(0.2);
      L.dev.force(you, IDS.dice, 'pull'); L.activate(you, 'a1', {}); run(DICE.roll + 0.1);
      // (ALL IN needs the ball: the shooter gets it back now)
      // (staging past his dribble's ability-steal frames, a decided move - q14-protect3 n13)
      play.ball.transfer(you, q, 'handoff', { force: true, contest: { out: 'open' } }); run(0.3);
      const slot = slotOf(L, you, 'a1');
      const { launch, rimOf, flightTime } = await import('../play/shoot.js');
      const c0 = rimOf(h), R = { x: q.pos.x, y: q.pos.y, z: 8 };
      const lr = launch(play, q, { R, T: c0, tau: flightTime(Math.hypot(c0.x - R.x, c0.y - R.y)), hoop: h, kind: 'jump' });
      run(0.25);
      const fails = listen(L, 'ability:fail');
      const r = L.activate(you, 'a1', {});
      const got = c.until(() => you.ball, 3);
      const rec = lr.rec;
      const tr = play.ball.transfers.filter((x) => x.to === you).map((x) => x.how);
      return { ok: slot === IDS.pull && lr.ok && r.ok && got && tr.includes('pull') && !rec.scored && c.W.ok(), slot, launched: lr.ok, act: r.ok, why: r.reason || fails.map((e) => e.reason), got, how: tr, scored: !!rec.scored, ...c.W.sum() };
    }));
  },

  // JACKPOT WIN on the play layer: ordinary steals reach farther (pp.steal.range / cone), and each new evasive dribble
  // breaks nearby opponents' ankles (play.ankle.trigger, abilityAnkle) once per lockout; never without the WIN
  async winDribbleAnkles() {
    const one = (win) => withDev(() => withCourt({}, async (c) => {
      const { you, L, play, run, add } = c;
      const q = add({ name: 'Def', fw: 3.5 });
      await awaken(c); run(0.2);
      L.dev.force(you, IDS.jackpot, win ? 'win' : 'lose');
      const act = L.activate(you, 'a3', {});
      run(JACKPOT.spin + JACKPOT.reveal + 0.2);
      const range = P('steal.range', you), cone = P('steal.cone', you);
      const ank = listen(L, EV.ANKLE);
      play.dribble.evade(you, { dir: 'left' }); run(0.7);
      play.dribble.evade(you, { dir: 'right' }); run(0.7);
      const downs = ank.filter((e) => e.who === q && e.state === 'down');
      return { act: act.ok, range: r2(range), cone: r2(cone), downs: downs.length, cause: downs[0]?.cause ?? null, by: downs[0]?.by === you, poss: c.W.ok(), ...c.W.sum() };
    }));
    const w = await one(true), n = await one(false);
    const ok = w.act && w.range === r2(P('steal.range') * PLAY.winStealRange) && w.cone === r2(P('steal.cone') * PLAY.winStealCone)
      && w.downs === 1 && w.cause === CAUSE.ABILITY_ANKLE && w.by && n.downs === 0 && n.range === r2(P('steal.range')) && w.poss && n.poss;
    return { ok, win: w, lose: n };
  },

  // 777 on the play layer: BLUE FLASH the play speeds, YELLOW CARD the shot range, 777 both and FIVE dribble charges
  async zone777() {
    return withDev(async () => {
      const rows = {};
      for (const want of ['blue', 'yellow', 'triple']) {
        rows[want] = await withCourt({}, async (c) => {
          const { you, L, play, run } = c;
          L.dev.refill(you, 'zone'); L.dev.force(you, IDS.zone, want);
          const act = L.activate(you, 'zone');
          run(0.1);
          return { act: act.ok, run: r2(P('move.run', you)), range: r2(P('shoot.range.max', you)), charges: play.dribble.charges(you), poss: c.W.ok() };
        });
      }
      const base = { run: P('move.run'), range: P('shoot.range.max') }, { blue, yellow, triple } = rows;
      const ok = blue.act && blue.run > base.run * 1.1 && blue.range === r2(base.range) && blue.charges.max === 3
        && yellow.act && yellow.run === r2(base.run) && yellow.range === r2(base.range * PLAY.zoneRange) && yellow.charges.max === 3
        && triple.act && triple.run > base.run * 1.1 && triple.range === r2(base.range * PLAY.zoneRange) && triple.charges.max === 5 && triple.charges.n === 5
        && Object.values(rows).every((x) => x.poss);
      return { ok, base, ...rows };
    });
  },

  // ALL IN's first moment: i-frames against steals (an ordinary steal refused, nobody falls); Jackpot Steal pierces
  async allInIframes() {
    return withDev(() => withCourt({}, async (c) => {
      const { you, play, run, add } = c;
      const d = add({ name: 'Def', fw: 3 });
      const r = await awaken(c);
      const w = play.protect.has(you, PROT.STEAL), wa = play.protect.has(you, PROT.STEAL_ABILITY);
      const ord = play.protect.stealOutcome(d, you).out, jp = play.protect.stealOutcome(d, you, { ability: true, pierce: [PROT_KIND.IFRAME] }).out;
      run(1.2);
      const after = play.protect.has(you, PROT.STEAL);
      return { ok: r.ok && w?.kind === PROT_KIND.IFRAME && !!wa && ord === STEAL_OUT.REFUSED && jp === STEAL_OUT.OPEN && !after && c.W.ok(), act: r.ok, kind: w?.kind, ord, jp, after: !!after, ...c.W.sum() };
    }));
  },
};
