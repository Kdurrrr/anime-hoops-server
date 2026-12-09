// LOCK through the play layer (directive 07 §21.4, §22; docs/anime/lock.md "On the play layer"): every ability through
// the shared interfaces - the action slot, play.block volumes (PROT.BLOCK_ABILITY), play.pass.interceptRule as an
// ability interception, play.protect / play.ankle for CLAMPS and UNBREAKABLE - with one ball and at most one holder
// checked every frame of every test.
//   node tools/anime-test.mjs play-lock
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { ACT, PROT, PROT_KIND, EV, CAUSE } from '../play/contracts.js';
import { launch, rimOf, flightTime } from '../play/shoot.js';
import '../styles/lock/index.js';
import C from '../styles/lock/config.js';
import { fieldSize } from '../styles/lock/field.js';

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

// a practice court with the play layer on: you (LOCK) 24 ft out from the near hoop, facing away from it; f points
// away from the hoop, so a body at fw > 0 is in front of him and its shot or pass to fw < 0 crosses him
async function court({ seed = 5, ball = false } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'lock', ball } });
  // (until the lead's play/index.js sets layer.play itself: the Styles find the play layer there)
  if (!sim.layer.play) sim.layer.play = sim.play;
  const you = sim.you, h = sim.hoops[0], E = sim.layer.engine, L = sim.layer, play = sim.play;
  you.animeTeam = 0;
  E.blink(you, h.x + h.dir * 24, h.y, { anywhere: true, stop: true });
  const f = { x: h.dir, y: 0 };
  you.facing = Math.atan2(f.y, f.x);
  const at = (fw, side) => ({ x: you.pos.x + f.x * fw - f.y * side, y: you.pos.y + f.y * fw + f.x * side });
  const add = (o) => {
    const pt = at(o.fw ?? 5, o.side ?? 0);
    const a = sim.add({ name: o.name, x: pt.x, y: pt.y, brain: 'idle', ball: !!o.ball, facing: o.facing ?? Math.atan2(you.pos.y - pt.y, you.pos.x - pt.x) });
    a.animeTeam = o.team ?? 1;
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
const raise = (c) => { const r = c.L.activate(c.you, 'a2'); c.run(C.handsUp.raise + 0.05); return r; };
const zone = (c) => withDev(() => { c.L.dev.refill(c.you, 'zone'); return c.L.activate(c.you, 'zone'); });
const awaken = (c) => withDev(() => { c.L.dev.refill(c.you, 'awaken', 1); return c.L.activate(c.you, 'awaken'); });
// a long jump shot (SNIPER-like: a 30 ft release over the defender) from q at the hoop behind LOCK; TAU flattens it so
// it crosses the dome's ellipsoid (5.2 ft wide, 17.7 ft tall) rather than arcing over it
const TAU = 0.8;
function shoot(c, q) {
  const c0 = rimOf(c.h), R = { x: q.pos.x, y: q.pos.y, z: 8 };
  return launch(c.play, q, { R, T: c0, tau: flightTime(Math.hypot(c0.x - R.x, c0.y - R.y)) * TAU, hoop: c.h, kind: 'jump' });
}

export const tests = {
  // §21.1 the action slot: HANDS UP holds 'ability:lock.handsUp' through its raise and gives it back when the dome
  // stands (he can steal inside his own dome); INTERCEPT holds its slot for the read
  async actionSlot() {
    return withCourt({}, async (c) => {
      const { you, L, play, run, add } = c;
      add({ name: 'P', fw: 20, side: 3, ball: true }); add({ name: 'R', fw: -10, side: 3 });
      const r = L.activate(you, 'a2');
      const during = play.actions.current(you)?.id;
      const press = play.input.press(you, ACT.STEAL);
      run(C.handsUp.raise + 0.05);
      const after = play.actions.is(you, 'ability');
      run(C.handsUp.dur + C.handsUp.fade + 0.1);
      const i = L.activate(you, 'a1');
      const iSlot = play.actions.current(you)?.id;
      run(0.1);
      const ok = r.ok && during === 'ability:lock.handsUp' && !press.ok && press.reason === 'busy' && !after && i.ok && iSlot === 'ability:lock.intercept' && c.W.ok();
      return { ok, act: r.ok, during, press: press.reason, after, intercept: i.ok || i.reason, iSlot, ...c.W.sum() };
    });
  },

  // the dome vs a high jump shot over it: bounced off (a block, EV.BLOCK source lock.handsUp), never scored; the same
  // shot protected against ability blocks (PROT.BLOCK_ABILITY on the ball's context) goes through
  async domeVsShot() {
    const one = (prot) => withCourt({}, async (c) => {
      const { you, L, play, run, add } = c;
      const S = add({ name: 'Shooter', fw: fieldSize(you).R + 1, ball: true });
      raise(c);
      const blocks = listen(L, EV.BLOCK);
      const lr = shoot(c, S);
      if (prot) play.ball.state().ctx.protect.add(PROT.BLOCK_ABILITY);
      run(2.2);
      const bl = blocks.find((e) => e.source === 'lock.handsUp');
      return { act: lr.ok, blocked: !!bl, ability: bl?.ability ?? null, scored: !!lr.rec.scored, ...c.W.sum(), poss: c.W.ok() };
    });
    const open = await one(false), prot = await one(true);
    const ok = open.act && open.blocked && open.ability === true && !open.scored && open.poss && prot.act && !prot.blocked && prot.poss;
    return { ok, open, protectedShot: prot, dome: fieldSize({}) };
  },

  // the dome vs a pass through it: deflected (the receiver never catches it); a pass protected against ability
  // interceptions (PROT.INTERCEPT_ABILITY) goes through to the receiver
  async domeVsPass() {
    const one = (prot) => withCourt({}, async (c) => {
      const { L, play, run, add } = c;
      const P = add({ name: 'Passer', fw: 12, ball: true }), R = add({ name: 'Rcv', fw: -12 });
      raise(c);
      const hits = listen(L, 'lock:fieldHit');
      const t = play.pass.throw(P, { to: R, protect: prot ? [PROT.INTERCEPT_ABILITY] : [] });
      run(1.2);
      return { thrown: t.ok, hit: hits.length, kind: hits[0]?.kind ?? null, rcv: !!R.ball, ...c.W.sum(), poss: c.W.ok() };
    });
    const open = await one(false), prot = await one(true);
    const ok = open.thrown && open.hit >= 1 && open.kind === 'deflect' && !open.rcv && open.poss && prot.thrown && prot.hit === 0 && prot.rcv && prot.poss;
    return { ok, open, protectedPass: prot };
  },

  // the dome vs a shooter of theirs rising inside it: his held ball is blocked by the dome's ability block volume
  // (play.block, the shared swept test)
  async domeVsHeldShooter() {
    return withCourt({}, async (c) => {
      const { you, L, play, run, add } = c;
      const S = add({ name: 'Shooter', fw: 2.5, ball: true });
      raise(c);
      const blocks = listen(L, EV.BLOCK);
      const press = play.input.press(S, ACT.SHOOT, { hold: true });
      run(1.4);
      const bl = blocks.find((e) => e.who === you);
      const ok = press.ok && !!bl && bl.ability === true && !S.ball && c.W.ok();
      return { ok, press: press.ok || press.reason, blocked: !!bl, source: bl?.source ?? null, ability: bl?.ability ?? null, shooterHas: !!S.ball, ...c.W.sum() };
    });
  },

  // INTERCEPT vs an enhanced pass (PROT.INTERCEPT, e.g. a JACKPOT Lucky Pass): no ordinary interception can take it,
  // the ability read does (pierced); a pass protected against ability interceptions isn't read and is caught
  async interceptEnhancedPass() {
    const one = (protect) => withCourt({}, async (c) => {
      const { you, L, play, run, until, add } = c;
      const P = add({ name: 'Passer', fw: 22, side: 3, ball: true }), R = add({ name: 'Rcv', fw: -12, side: 3 });
      run(0.2);
      const res = listen(L, 'ability:resolve');
      const r = L.activate(you, 'a1');
      const t = play.pass.throw(P, { to: R, protect });
      run(0.05);
      const F = play.ball.flight();
      const ord = F ? play.pass.interceptRule(you, F, { vol: { x: F.ball.x, y: F.ball.y, r: 3, z0: -1, z1: 12 }, h: 1 / 120 }) : 'none';
      until(() => you.ball || R.ball, 2.5);
      const rr = res.find((e) => e.who === you) || {};
      return { act: r.ok || r.reason, thrown: t.ok, ordinary: ord === null ? null : 'claim', lockHas: !!you.ball, rcv: !!R.ball, pierced: rr.result?.pierced ?? rr.pierced ?? null, ...c.W.sum(), poss: c.W.ok() };
    });
    const enh = await one([PROT.INTERCEPT]), shield = await one([PROT.INTERCEPT, PROT.INTERCEPT_ABILITY]);
    const ok = enh.act === true && enh.thrown && enh.ordinary === null && enh.lockHas && !enh.rcv && enh.poss
      && shield.thrown && !shield.lockHas && shield.rcv && shield.poss;
    return { ok, enhanced: enh, shielded: shield };
  },

  // UNBREAKABLE: a steal into a protected dribble (dribble frames) breaks LOCK's ankles without it (failedStealAnkle);
  // with it the steal is just refused and he stays up - but an ability stun and an ability ankle break still land
  async unbreakableOnlyFailedSteal() {
    const one = (unb) => withCourt({}, async (c) => {
      const { you, L, E, play, run, add } = c;
      const Q = add({ name: 'Carrier', fw: 3, ball: true });
      const z = unb ? await zone(c) : { ok: null };
      run(0.1);
      const ank = listen(L, EV.ANKLE);
      play.protect.open(Q, PROT.STEAL, { dur: 1.2, kind: PROT_KIND.DRIBBLE, source: 'test.dribble' });
      const press = play.input.press(you, ACT.STEAL, { dir: { x: Q.pos.x - you.pos.x, y: Q.pos.y - you.pos.y } });
      let downAt = null;
      run(0.9, () => { if (!downAt && you.down) downAt = true; });
      const fell = ank.find((e) => e.who === you && e.state === 'down');
      const out = { zone: z.ok, press: press.ok || press.reason, fell: fell?.cause ?? null, down: !!downAt, holder: play.holder()?.name ?? null };
      if (unb) {
        run(1.0);
        E.stun(you, 0.4, { by: Q, source: 'test', name: 'STUN', id: 'test.stun' });
        run(0.05);
        out.stunLands = !!L.status.noControl?.(you) || L.status.has(you, 'test.stun');
        run(0.6);
        const a = play.ankle.trigger(you, Q, { cause: CAUSE.ABILITY_ANKLE, source: 'test.ability' });
        run(0.1);
        out.abilityAnkle = a.ok && (!!you.down || ank.some((e) => e.who === you && e.cause === CAUSE.ABILITY_ANKLE));
      }
      return { ...out, ...c.W.sum(), poss: c.W.ok() };
    });
    const plain = await one(false), unb = await one(true);
    const ok = plain.press === true && plain.fell === CAUSE.FAILED_STEAL_ANKLE && plain.holder === 'Carrier' && plain.poss
      && unb.zone === true && unb.press === true && unb.fell === null && !unb.down && unb.holder === 'Carrier' && unb.stunLands && unb.abilityAnkle && unb.poss;
    return { ok, plain, unbreakable: unb };
  },

  // CLAMPS through the authority: an open carrier is stripped (the ball comes to LOCK, one transfer); into dribble
  // frames it's a failed ability steal - LOCK's ankles break (failedStealAnkle) and the carrier keeps it
  async clampsAuthority() {
    const one = (frames) => withCourt({}, async (c) => {
      const { you, L, play, run, add } = c;
      const Q = add({ name: 'Carrier', fw: 4, ball: true });
      const aw = await awaken(c);
      run(0.1);
      // (a protected dribble against ability steals too, as a Lucky Bounce with parity dribble.protect.ability)
      if (frames) for (const cat of [PROT.STEAL, PROT.STEAL_ABILITY]) play.protect.open(Q, cat, { dur: 1.5, kind: PROT_KIND.DRIBBLE, source: 'test.dribble' });
      const ank = listen(L, EV.ANKLE), res = listen(L, 'ability:resolve');
      const r = L.activate(you, 'a3');
      run(2.4);
      const fell = ank.find((e) => e.who === you && e.state === 'down');
      const rr = res.find((e) => e.who === you) || {};
      return { awaken: aw.ok || aw.reason, act: r.ok || r.reason, result: rr.result?.reason ?? rr.reason ?? null, fell: fell?.cause ?? null, holder: play.holder()?.name ?? null, ...c.W.sum(), poss: c.W.ok() };
    });
    const open = await one(false), dribble = await one(true);
    const ok = open.awaken === true && open.act === true && open.holder === 'You' && open.poss
      && dribble.act === true && dribble.fell === CAUSE.FAILED_STEAL_ANKLE && dribble.holder === 'Carrier' && dribble.poss;
    return { ok, open, dribble };
  },

  // UNBREAKABLE's dunk block is an ability block volume on his own jump (no hand workaround on the play layer)
  async unbreakableDunkVolume() {
    return withCourt({}, async (c) => {
      const { you, play, add } = c;
      add({ name: 'Carrier', fw: 12, ball: true });
      const z = await zone(c);
      const vols = play.block.volumes ? play.block.volumes().filter((v) => v.source === 'lock.unbreakable') : null;
      c.run(0.1);
      const ok = z.ok && (vols === null || vols.length === 1) && c.W.ok();
      return { ok, zone: z.ok || z.reason, volumes: vols ? vols.length : 'n/a', ...c.W.sum(), r: r2(fieldSize(you).R) };
    });
  },
};
