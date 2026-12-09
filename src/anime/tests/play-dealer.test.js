// DEALER on the play layer (request 12 §20; docs/anime/dealer.md): False Deal (a real pull-back, then C High Stakes and V
// No-Look Deal both ready), High Stakes (only at the arc; a real high-arc shot with its own odds; blockable), No-Look
// Deal (the closest teammate; an intercept volume in the lane does not take it), Deck Break (the card is a flight: the
// stun lands when it arrives, not before), Blink Deal (steals from a holder, snatches a pass, misses on nothing), Final
// Cut (refused without a defender in front; not blocked it goes in; blocked, the ball is pulled back and scores once),
// Card Flick (only a holder on his own half; he goes down, the ball is Dealer's), WILDCARD (a seeded 50/50: ACE range,
// JOKER slow, never both, gone at the end), a borrowed moveset and the no-leak sweep. Every test guards the ball.
//   node tools/anime-test.mjs play-dealer
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { EV, PROT, PROT_KIND } from '../play/contracts.js';
import '../styles/dealer/index.js';
import { IDS, TOAST, FALSE, HIGH, DECK, BLINK, CUT, FLICK, ZONE, STATUS } from '../styles/dealer/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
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
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'dealer', ball, brain: 'idle' } });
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
    out.hd = (q = p) => Math.hypot(h.x - q.pos.x, h.y - q.pos.y);
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const AWAKEN_T = 3.2;
const fallen = (o, q) => !!q.down || (o.L.status.list?.(q) || []).some((s) => s.id === 'play.ragdoll');
const stunned = (o, q, id) => (o.L.status.list?.(q) || []).some((s) => s.id === id);
const waitFor = (o, pred, s = 3) => { for (let i = 0; i < s * 60 && !pred(); i++) o.run(1 / 60); return pred(); };
const FD_T = FALSE.threat + FALSE.pull + FALSE.settle + 0.1;
const mods = (o, q, fam) => (o.pl.mods.list(q) || []).filter((m) => m.family === fam);

export const tests = {
  // ---------------------------------------------------------------- FALSE DEAL -> HIGH STAKES / NO-LOOK DEAL
  async falseDeal() {
    return court({ ball: true, at: { d: 22, s: 0 }, others: [{ name: 'Def', d: 18, s: 1 }, { name: 'Mate', d: 14, s: 14, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['dealer:false']);
      const d0 = o.hd(), r = o.L.activate(o.p, 'a1', {}); o.run(FD_T);
      const back = o.hd() - d0, a1 = o.L.abilities.current(o.p, 'a1'), a2 = o.L.abilities.current(o.p, 'a2'), st = ev.map((e) => e.stage);
      const ok = r.ok && back > FALSE.pullDist - FALSE.threatDist - 1.5 && a1 === IDS.highStakes && a2 === IDS.noLookDeal && !!o.p.ball && o.G.ok();
      return { ok, r: r.ok || r.reason, back: r3(back), a1, a2, st, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- HIGH STAKES
  // only at the arc; a long windup, then a real shot whose arc peaks far above an ordinary jumper; the cooldown
  async highStakes() {
    const near = await court({ ball: true, at: { d: 12 } }, (o) => { o.L.activate(o.p, 'a1', {}); o.run(FD_T); return o.L.check(o.p, 'a1', {}).reason; });
    const shot = await court({ ball: true, at: { d: 24, s: 2 }, others: [{ name: 'Mate', d: 14, s: 14, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['dealer:high', EV.BALL_RELEASE]);
      o.L.activate(o.p, 'a1', {}); o.run(FD_T);
      const t0 = o.sim.play.now(), r = o.L.activate(o.p, 'a1', {});
      let peak = 0;
      for (let i = 0; i < 240; i++) { o.run(1 / 60); const b = o.sim.play.ball.state().ball; if (b && !b.heldBy && b.z > peak) peak = b.z; }
      const rel = ev.find((e) => e.type === 'dealer:high' && e.stage === 'release'), relT = rel ? rel.t - t0 : null;
      const ok = r.ok && !!rel && relT >= HIGH.spin + HIGH.rise - 0.05 && peak > 22 && Math.abs(cd(o.p, IDS.highStakes) - (HIGH.cooldown - 4)) < 3 && o.G.ok();
      return { ok, r: r.ok || r.reason, relT: r3(relT), peak: r3(peak), made: rel?.made, odds: rel?.odds, cd: cd(o.p, IDS.highStakes), G: o.G.brief() };
    });
    // blockable: an ability block volume round him during the windup takes it
    const block = await court({ ball: true, at: { d: 24, s: 2 }, others: [{ name: 'B', d: 21, s: 2 }] }, (o) => {
      const ev = listen(o.sim, [EV.BLOCK]);
      o.L.activate(o.p, 'a1', {}); o.run(FD_T);
      o.L.activate(o.p, 'a1', {});
      const off = o.pl.block.addVolume(o.B, () => ({ x: o.p.pos.x, y: o.p.pos.y, r: 6, z0: 0, z1: 30 }), { source: 'test.block', ability: true, outcome: 'loose' });
      o.run(HIGH.spin + HIGH.rise + 0.5); off?.();
      return { ok: ev.length > 0 && o.G.ok(), blocks: ev.length, G: o.G.brief() };
    });
    return { ok: near === TOAST.arc && shot.ok && block.ok, near, shot, block };
  },

  // ---------------------------------------------------------------- NO-LOOK DEAL
  // to the closest teammate (not the far one); an intercept volume in the lane does not take it; his body stays turned
  async noLookDeal() {
    return court({ ball: true, at: { d: 26, s: 0, face: 0 }, others: [{ name: 'Near', d: 26, s: 16, team: 0 }, { name: 'Far', d: 6, s: -20, team: 0 }, { name: 'Opp', d: 26, s: 8 }] }, (o) => {
      o.L.activate(o.p, 'a1', {}); o.run(FD_T);
      const f0 = o.p.bodyFacing;
      const off = o.pl.block.addVolume ? null : null; void off;
      const r = o.L.activate(o.p, 'a2', {});
      const f1 = o.p.bodyFacing;
      // the opponent standing in the lane reaches for it every substep (an ability intercept): refused by the category
      let tries = 0, took = false;
      for (let i = 0; i < 90 && !o.Near.ball; i++) {
        const F = o.pl.ball.flight?.();
        if (F && !F.done) { const c = o.pl.pass.interceptRule(o.Opp, F, { ability: true, vol: { x: o.Opp.pos.x, y: o.Opp.pos.y, r: 6, z0: -1, z1: 12 }, h: 1 / 120 }); tries++; if (c) took = true; }
        o.run(1 / 60);
      }
      const ok = r.ok && !!o.Near.ball && !o.Far.ball && !took && tries > 0 && Math.abs(f1 - f0) < 0.3 && o.G.ok();
      return { ok, r: r.ok || r.reason, near: !!o.Near.ball, far: !!o.Far.ball, tries, took, turn: r3(f1 - f0), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- DECK BREAK
  // the nearest opponent (not the farther one) is stunned when the card arrives - not before; he keeps the ball
  async deckBreak() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Near', d: 30, s: 20 }, { name: 'Far', d: 10, s: -24 }] }, (o) => {
      const ev = listen(o.sim, ['dealer:deck']);
      const r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => ev.some((e) => e.stage === 'card'), 2);
      const card = ev.find((e) => e.stage === 'card'), early = stunned(o, o.Near, STATUS.deck);
      waitFor(o, () => ev.some((e) => e.stage === 'hit'), 2);
      const hit = ev.find((e) => e.stage === 'hit'), dt = hit && card ? hit.t - card.t : null;
      const ok = r.ok && !!card && card.victim === o.Near && !early && stunned(o, o.Near, STATUS.deck) && !stunned(o, o.Far, STATUS.deck) && dt >= card.flight - 0.02 && !!o.p.ball && o.G.ok();
      return { ok, r: r.ok || r.reason, flight: card?.flight, dt: r3(dt), early, st: ev.map((e) => e.stage), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- BLINK DEAL
  async blinkDeal() {
    const steal = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Car', d: 32, s: 2, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['dealer:blink']);
      const r = o.L.activate(o.p, 'a2', {}); o.run(BLINK.windup + BLINK.dash + BLINK.after + 0.2);
      const st = ev.map((e) => e.stage);
      return { ok: r.ok && st.includes('steal') && !!o.p.ball && !o.Car.ball && o.G.ok(), r: r.ok || r.reason, st, G: o.G.brief() };
    });
    // a protected dribble window refuses the steal
    const prot = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Car', d: 32, s: 2, ball: true }] }, (o) => {
      o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { kind: PROT_KIND.IFRAME, dur: 2, source: 'test' });
      const r = o.L.activate(o.p, 'a2', {}); o.run(BLINK.windup + BLINK.dash + BLINK.after + 0.2);
      return { ok: r.ok && !!o.Car.ball && !o.p.ball && o.G.ok(), carBall: !!o.Car.ball, G: o.G.brief() };
    });
    // a pass across his path is snatched
    const pass = await court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 36, s: -14, ball: true }, { name: 'B', d: 36, s: 14 }] }, (o) => {
      const ev = listen(o.sim, ['dealer:blink']);
      const th = o.pl.pass.throw(o.A, { to: o.B, speed: 30 });
      o.run(0.1);
      const F0 = o.pl.ball.flight?.(), f0 = F0 ? { x: r3(F0.ball.x - o.p.pos.x), y: r3(F0.ball.y - o.p.pos.y), z: r3(F0.ball.z), vx: r3(F0.ball.vx), vy: r3(F0.ball.vy) } : null;
      const r = o.L.activate(o.p, 'a2', {}); o.run(BLINK.windup + BLINK.dash + BLINK.after + 0.2);
      const st = ev.map((e) => e.stage);
      return { ok: r.ok && st.includes('snatch') && !!o.p.ball && o.G.ok(), th: th?.ok ?? th?.reason, f0, kind: ev[0]?.kind, r: r.ok || r.reason, st, holder: o.p.ball ? 'dealer' : o.B.ball ? 'B' : 'other', G: o.G.brief() };
    });
    const none = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Car', d: 22, s: 40, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['dealer:blink']);
      const r = o.L.activate(o.p, 'a2', {}); o.run(BLINK.windup + BLINK.dash + BLINK.after + 0.2);
      return { ok: r.ok && ev.some((e) => e.stage === 'miss') && !o.p.ball && Math.abs(cd(o.p, IDS.blinkDeal) - BLINK.cooldown) < 2 && o.G.ok(), st: ev.map((e) => e.stage) };
    });
    return { ok: steal.ok && prot.ok && pass.ok && none.ok, steal, prot, pass, none };
  },

  // ---------------------------------------------------------------- FINAL CUT
  // refused without a defender in front; not blocked: in (3 points from the arc); blocked: the block happens, the ball
  // is pulled back and scores, once; the elastic is gone after
  async finalCut() {
    const alone = await court({ ball: true, at: { d: 24 } }, (o) => { awaken(o); o.run(AWAKEN_T); return o.L.check(o.p, 'a1', {}).reason; });
    const clean = await court({ ball: true, at: { d: 24, s: 0 }, others: [{ name: 'Def', d: 18, s: 1 }] }, (o) => {
      awaken(o); o.run(AWAKEN_T);
      const ev = listen(o.sim, ['dealer:cut', EV.BALL_SCORE]);
      const r = o.L.activate(o.p, 'a1', {});
      waitFor(o, () => ev.some((e) => e.type === 'dealer:cut' && e.stage === 'end'), 6);
      const st = ev.filter((e) => e.type === 'dealer:cut').map((e) => e.stage), scores = ev.filter((e) => e.type === EV.BALL_SCORE);
      return { ok: r.ok && st.includes('release') && st.includes('score') && !st.includes('pull') && scores.length === 1 && !o.pl.tether.list().length && o.G.ok(), r: r.ok || r.reason, st, pts: scores[0]?.pts, G: o.G.brief() };
    });
    const blocked = await court({ ball: true, at: { d: 24, s: 0 }, others: [{ name: 'Def', d: 17, s: 0 }] }, (o) => {
      awaken(o); o.run(AWAKEN_T);
      const ev = listen(o.sim, ['dealer:cut', EV.BALL_SCORE, EV.BLOCK]);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(CUT.set + CUT.rise + 0.06);
      const off = o.pl.block.addVolume(o.Def, () => ({ x: o.Def.pos.x, y: o.Def.pos.y, r: 4, z0: 0, z1: 30 }), { source: 'test.block', ability: true, outcome: 'loose' });
      waitFor(o, () => ev.some((e) => e.type === 'dealer:cut' && e.stage === 'end'), 6);
      off?.();
      const st = ev.filter((e) => e.type === 'dealer:cut').map((e) => e.stage), scores = ev.filter((e) => e.type === EV.BALL_SCORE), blocks = ev.filter((e) => e.type === EV.BLOCK);
      const ok = r.ok && blocks.length === 1 && st.includes('blocked') && st.includes('pull') && st.includes('score') && scores.length === 1 && !o.pl.tether.list().length && o.G.ok();
      return { ok, r: r.ok || r.reason, st, blocks: blocks.length, scores: scores.length, pts: scores[0]?.pts, G: o.G.brief() };
    });
    return { ok: alone === TOAST.noDefender && clean.ok && blocked.ok, alone, clean, blocked };
  },

  // ---------------------------------------------------------------- CARD FLICK
  // a holder on his own half (the half of the hoop Dealer attacks): down, the ball Dealer's; a holder on the other half:
  // refused; once
  async cardFlick() {
    const far = await court({ ball: true, at: { d: 35 }, others: [{ name: 'Car', d: 60, s: 4 }] }, (o) => {
      awaken(o); o.run(AWAKEN_T);
      o.pl.ball.transfer(o.p, o.Car, 'pass', { force: true }); o.run(0.1);
      return o.L.check(o.p, 'a3', {}).reason;
    });
    const hit = await court({ ball: true, at: { d: 35 }, others: [{ name: 'Car', d: 14, s: 4 }] }, (o) => {
      awaken(o); o.run(AWAKEN_T);
      o.pl.ball.transfer(o.p, o.Car, 'pass', { force: true }); o.run(0.1);
      const half = o.hd(o.Car);
      const ev = listen(o.sim, ['dealer:flick']);
      const r = o.L.activate(o.p, 'a3', {});
      waitFor(o, () => ev.some((e) => e.stage === 'hit' || e.stage === 'miss' || e.stage === 'refused'), 3);
      const st = ev.map((e) => e.stage), down = fallen(o, o.Car);
      o.run(2.5);
      const again = o.L.check(o.p, 'a3', {});
      return { ok: r.ok && st.includes('hit') && !!o.p.ball && !o.Car.ball && down && !again.ok && o.G.ok(), r: r.ok || r.reason, half, st, down, again: again.reason, G: o.G.brief() };
    });
    return { ok: far === TOAST.noHolder && hit.ok, far, hit };
  },

  // ---------------------------------------------------------------- WILDCARD
  // over seeds both cards come up; ACE: his range up, nobody slowed; JOKER: every opponent slowed, his range untouched;
  // everything gone at the end
  async wildcard() {
    const runs = [];
    for (const seed of [3, 4, 5, 6, 7, 8, 9, 10]) {
      runs.push(await court({ seed, others: [{ name: 'O1', d: 30, s: 6 }, { name: 'O2', d: 20, s: -10 }, { name: 'M', d: 26, s: 12, team: 0 }] }, (o) => {
        const ev = listen(o.sim, ['dealer:zone']);
        const r0 = o.pl.mods.read(o.p, 'shoot.range.max');
        zoneOn(o); o.run(1.0);
        const card = ev.find((e) => e.stage === 'draw')?.card, r1 = o.pl.mods.read(o.p, 'shoot.range.max');
        const slowed = [o.O1, o.O2].filter((q) => mods(o, q, STATUS.joker).length).length, mate = mods(o, o.M, STATUS.joker).length;
        o.L.meters.endZone(o.p, 'test'); o.run(0.1);
        const left = mods(o, o.p, STATUS.ace).length + mods(o, o.O1, STATUS.joker).length + mods(o, o.O2, STATUS.joker).length;
        const ok = card === 'ace' ? r1 > r0 * 1.5 && slowed === 0 : card === 'joker' ? Math.abs(r1 - r0) < 1e-9 && slowed === 2 : false;
        return { ok: ok && mate === 0 && left === 0, card, r0: r3(r0), r1: r3(r1), slowed, mate, left };
      }));
    }
    const cards = runs.map((x) => x.card);
    return { ok: runs.every((x) => x.ok) && cards.includes('ace') && cards.includes('joker'), cards, runs: runs.filter((x) => !x.ok) };
  },

  // ---------------------------------------------------------------- a borrowed moveset
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 26, s: 8, team: 0, ball: true, style: 'flash' }, { name: 'Def', d: 22, s: 9 }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'dealer', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a1 = o.L.abilities.current(q, 'a1');
      const r = o.L.activate(q, 'a1', {}); o.run(FD_T);
      const f1 = o.L.abilities.current(q, 'a1'), f2 = o.L.abilities.current(q, 'a2');
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const ok = !!set?.ok && a1 === IDS.falseDeal && r.ok && !!q.ball && f1 === IDS.highStakes && f2 === IDS.noLookDeal && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, f1, f2, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // the Zone and a Final Cut cut short by leaving: no tethers, mods or running records
  async noLeak() {
    return court({ ball: true, at: { d: 24 }, others: [{ name: 'Def', d: 18, s: 1 }] }, (o) => {
      zoneOn(o); awaken(o); o.run(AWAKEN_T);
      o.L.activate(o.p, 'a1', {}); o.run(CUT.set + CUT.rise + 0.2);           // Final Cut, the ball in the air on its elastic
      const mid = o.pl.tether.list().length;
      o.L.cleanupSource(o.p, 'leave'); o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test');
      o.run(3);
      const left = {
        tethers: o.pl.tether.list().length,
        mods: o.sim.world.athletes.reduce((n, q) => n + (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('dealer.')).length, 0),
        running: (o.L.abilities.running(o.p) || []).filter((x) => x.ab.id.startsWith('dealer.')).length,
      };
      const ok = mid === 1 && !left.tethers && !left.mods && !left.running && o.G.ok();
      return { ok, mid, left, G: o.G.brief() };
    });
  },
};
