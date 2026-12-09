// THIEF on the play layer (directive 10 §9, §20 "Thief"; docs/anime/thief.md): Pillage and the stolen move through the
// play layer, the Move Viewer focus pick (layer.pick), Rough Play through the ball authority (the carrier knocked
// loose and stunned; a protected dribble counters it; i-frames refuse it; a loose ball nudged; a whiff), Stolen
// Dribble's dribble frames, Stolen Drive past a defender, It's Mine through a reservation and the authority, Devour's
// block-range cut (play.mods: one family, never stacked, removed at the end), Total Theft with no cooldown, and the
// no-leak sweep (reservations, mods, statuses) after the Awakening, the Zone, a disconnect and a match end. Every test
// guards the ball's integrity every frame.
//   node tools/anime-test.mjs play-thief
import { makeSim } from './harness.js';
import { PROT, PROT_KIND } from '../play/contracts.js';
import { registerStyle } from '../core/style.js';
import { registerAbility, cooldownKey } from '../core/ability.js';
import * as TH from '../styles/thief/index.js';
import { IDS, TOAST, PILLAGE, ROUGH, DRIBBLE, DRIVE, ITS_MINE, DEVOUR, TOTAL_THEFT } from '../styles/thief/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// a hidden victim Style for this file (ids distinct from thief.test.js: both files load in one run)
registerAbility({ id: 'thpv.jab', name: 'THPV JAB', kind: 'base', cooldown: 10, phases: [['go', 0.1]] });
registerAbility({ id: 'thpv.long', name: 'THPV LONG', kind: 'base', cooldown: 20, overlap: true, phases: [['go', 2]] });
registerStyle({ id: 'thpv', name: 'THPV', hidden: true, slots: { a1: 'thpv.jab', a2: 'thpv.long' }, zones: [] });
registerAbility({ id: 'thpl.jab', name: 'THPL JAB', kind: 'base', cooldown: 12, phases: [['go', 0.1]] });
registerStyle({ id: 'thpl', name: 'THPL', hidden: true, limited: true, slots: { a1: 'thpl.jab' }, zones: [] });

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
// a practice court with the play layer: you (THIEF, team 0) and the listed athletes; positions in feet from the hoop
// you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'thief' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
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
    out.dirTo = (q) => { const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; };
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const use = (o, q, slot = 'a1', s = 0.25) => { const r = o.L.activate(q, slot, {}); o.run(s); return r; };
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const thiefStatuses = (L, q) => (q.anime?.statuses || []).filter((s) => String(s.source || '').startsWith('thief.') || String(s.id || '').startsWith('thief.'));

export const tests = {
  // Pillage on the play layer: the steal, the stolen move used, Pillage's ~60 s from the use; the focus pick
  async pillageAndFocus() {
    return court({ others: [{ name: 'A', d: 30, s: -8, style: 'thpv' }, { name: 'B', d: 30, s: 8, style: 'thpv' }] }, (o) => {
      use(o, o.A); use(o, o.B);
      // (the focus handler is installed when Thief is equipped (style onEquip): a pick works before any move)
      const pick0 = o.L.pick(o.p, 2);
      o.L.activate(o.p, 'a2', { dir: { x: 0, y: 1 } }); o.run(1);
      const pick1 = o.L.pick(o.p, 2), focus = TH.focusOf(o.L, o.p)?.name;
      const viewer = TH.moveViewer(o.L, o.p).map((x) => ({ who: x.who.name, focus: x.focus }));
      // no intent: the focus decides (not the aim)
      const r = o.L.activate(o.p, 'a1', {}); o.run(0.6);
      const held = o.L.theft.stolenIn(o.p, 'a1');
      const u = o.L.activate(o.p, 'a1', {}); o.run(0.3);
      const pcd = cd(o.p, IDS.pillage), clear = o.L.pick(o.p, 0);
      const ok = pick0.ok && pick1.ok && focus === 'B' && viewer.find((x) => x.who === 'B')?.focus && r.ok && held?.from === o.B && u.ok
        && Math.abs(pcd - PILLAGE.cooldown) < 0.5 && clear.ok && !TH.focusOf(o.L, o.p) && o.G.ok();
      return { ok, pick0: pick0.ok || pick0.reason, pick1, focus, viewer, r: r.ok || r.reason, held: held?.from?.name, u: u.ok, pcd, G: o.G.brief() };
    });
  },

  // Rough Play: the carrier hit -> a loose ball through the authority + a stun
  async roughKnocksLoose() {
    return court({ others: [{ name: 'Car', d: 31, s: 0, style: 'thpv', ball: true }] }, (o) => {
      const ev = listen(o.sim, ['thief:rough', 'play:loose']);
      const r = o.L.activate(o.p, 'a2', { dir: o.dirTo(o.Car) });
      o.run(ROUGH.lower + ROUGH.charge + 0.05);
      const c = ev.find((e) => e.stage === 'contact');
      const stunned = o.L.status.hasFlag(o.Car, 'stunned'), mark = ev.find((e) => e.type === 'play:loose');
      o.run(1.5);
      const ok = r.ok && c?.knocked && c.stunned && !o.Car.ball && stunned && mark?.why === 'deflect' && o.G.ok();
      return { ok, r: r.ok, c: c && { knocked: c.knocked, stunned: c.stunned }, stunned, mark: mark?.why, G: o.G.brief() };
    });
  },
  // a protected dribble (dribble frames) counters the shoulder: the ball stays, nobody falls ('keep'); i-frames refuse
  async roughCounters() {
    const one = (kind) => court({ others: [{ name: 'Car', d: 31, s: 0, style: 'thpv', ball: true }] }, (o) => {
      o.pl.protect.open(o.Car, kind === 'dribble' ? PROT.STEAL : PROT.BALL, { dur: 2, kind: kind === 'dribble' ? PROT_KIND.DRIBBLE : PROT_KIND.IFRAME, source: 'test' });
      const ev = listen(o.sim, ['thief:rough']);
      o.L.activate(o.p, 'a2', { dir: o.dirTo(o.Car) });
      o.run(ROUGH.lower + ROUGH.charge + 0.05);
      return { stages: ev.map((e) => e.stage), ball: !!o.Car.ball, stunned: o.L.status.hasFlag(o.Car, 'stunned'), meDown: !!o.p.down, cd: cd(o.p, IDS.roughPlay), G: o.G.ok() };
    });
    const res = { dribble: await one('dribble'), iframe: await one('iframe') };
    const ok = res.dribble.stages.includes('countered') && res.dribble.ball && !res.dribble.stunned && !res.dribble.meDown
      && res.iframe.stages.includes('refused') && res.iframe.ball && !res.iframe.stunned && res.dribble.cd > 60 && res.dribble.G && res.iframe.G;
    return { ok, res };
  },
  // a loose ball in the shoulder's path is knocked on along the charge; nobody there = a whiff
  async roughLooseBall() {
    return court({ others: [{ name: 'Car', d: 32, s: 0, style: 'thpv', ball: true }] }, (o) => {
      const lr = o.pl.ball.loose(o.Car, { by: o.Car, vel: { vx: 0, vy: 0, vz: 0.5 }, why: 'test' });
      o.run(0.2);
      if (!lr.ok) return { ok: false, why: lr.reason };
      const b = o.E.looseBalls()[0];
      if (!b) return { ok: false, why: 'no loose ball' };
      place(o.sim, o.Car, b.x, b.y + 12, 0);                  // (out of the way: he can't re-catch it)
      o.run(0.4);
      const z0 = r3(b.z);
      place(o.sim, o.p, b.x - 4, b.y, 0);
      const ev = listen(o.sim, ['thief:rough', 'play:loose']);
      const v0 = Math.hypot(b.vx || 0, b.vy || 0);
      let v1 = null;
      const off = o.L.bus.on('thief:rough', (e) => { if (e.stage === 'ball') { const bb = o.E.looseBalls()[0]; v1 = bb ? Math.hypot(bb.vx || 0, bb.vy || 0) : 0; } });
      o.L.activate(o.p, 'a2', { dir: { x: 1, y: 0 } });
      o.run(ROUGH.lower + ROUGH.charge + 0.05);
      off();
      const st = ev.filter((e) => e.type === 'thief:rough').map((e) => e.stage), lz = ev.find((e) => e.type === 'play:loose' && e.who === o.p);
      const ok = st.includes('ball') && v1 > v0 + ROUGH.nudge * 0.8 && lz?.why === 'deflect' && o.G.ok();
      return { ok, st, z0, v0: r3(v0), v1: r3(v1), loose: lz?.why };
    });
  },

  // Stolen Dribble opens dribble frames on Thief; Stolen Drive goes past the defender and stuns him from 3-7 ft
  async dribbleFramesAndDrive() {
    return court({ ball: true, others: [{ name: 'Def', d: 5, s: 30, style: 'thpv' }] }, (o) => {
      const fwd = o.dirTo({ pos: o.h });
      const r = o.L.activate(o.p, 'a2', { dir: fwd });
      o.run(DRIBBLE.gather + 0.1);
      const w = o.pl.protect.has(o.p, PROT.STEAL);
      o.run(DRIBBLE.btw1 + DRIBBLE.btw2 + DRIBBLE.settle + 0.6);
      const fu = o.L.abilities.current(o.p, 'a2');
      place(o.sim, o.p, o.p.pos.x, o.p.pos.y, Math.atan2(fwd.y, fwd.x));      // (the dribbles' run-out settled)
      const fx = o.p.pos.x + fwd.x * (DRIVE.spinSpeed * DRIVE.spin + 5), fy = o.p.pos.y + fwd.y * (DRIVE.spinSpeed * DRIVE.spin + 5);
      place(o.sim, o.Def, fx, fy, Math.atan2(-fwd.y, -fwd.x));
      const ev = listen(o.sim, ['thief:drive']);
      const r2 = o.L.activate(o.p, 'a2', { dir: fwd });
      o.run(DRIVE.spin + DRIVE.nutmeg + DRIVE.recover + 0.1);
      const e = ev.find((x) => x.stage === 'nutmeg');
      const past = (o.p.pos.x - o.Def.pos.x) * fwd.x + (o.p.pos.y - o.Def.pos.y) * fwd.y;
      const ok = r.ok && w?.kind === PROT_KIND.DRIBBLE && fu === IDS.stolenDrive && r2.ok && e?.stunned && past > 1 && !!o.p.ball && o.G.ok();
      return { ok, r: r.ok, w: w?.kind, fu, r2: r2.ok || r2.reason, e: e && { d: e.d, stunned: e.stunned }, past: r3(past), ball: !!o.p.ball, G: o.G.brief() };
    });
  },

  // It's Mine: a reservation over the victim and the ball, the take through the authority, nothing left reserved
  async itsMineReservation() {
    return court({ ball: true, others: [{ name: 'Vic', d: 40, s: 10, style: 'thpv' }] }, (o) => {
      awaken(o); o.run(0.05);
      o.pl.ball.transfer(o.p, o.Vic, 'steal', { force: true }); o.run(0.2);
      use(o, o.Vic, 'a2', 0.2);
      const r = o.L.activate(o.p, 'a3', {});
      o.run(0.05);
      const R = o.pl.reserve.of(o.Vic), Rk = R?.kind;
      const vicPass = o.pl.actions?.can ? o.pl.actions.can(o.Vic, 'pass') : null;
      o.run(ITS_MINE.observe + ITS_MINE.blackout + ITS_MINE.appear + ITS_MINE.take);
      const tr = o.pl.ball.transfers.slice(-2).map((t) => `${t.how}:${t.to?.name}`);
      o.run(ITS_MINE.reveal + 0.1);
      const left = o.pl.reserve.list().length, I = o.pl.reserve.integrity?.();
      const ok = r.ok && Rk === IDS.itsMine && !!o.p.ball && tr.includes('steal:You') && left === 0 && (!I || I.ok) && o.G.ok();
      return { ok, I: I && I.ok, r: r.ok || r.reason, Rk, vicPass: vicPass && (vicPass.ok ?? vicPass), tr, left, G: o.G.brief() };
    });
  },

  // Devour: the block-range cut on each enemy (x0.75), one family (two Devours never stack), gone when the Zone ends
  async devourBlockRange() {
    return court({ others: [{ name: 'A', d: 30, s: 0, style: 'thpv' }, { name: 'T2', d: 25, s: 8, style: 'thief', team: 0 }] }, (o) => {
      const base = o.pl.mods.read(o.A, 'block.r');
      zoneOn(o); o.run(0.05);
      const one = o.pl.mods.read(o.A, 'block.r');
      zoneOn(o, o.T2); o.run(0.05);
      const two = o.pl.mods.read(o.A, 'block.r'), fams = o.pl.mods.list(o.A).map((m) => m.family);
      o.L.meters.endZone(o.p, 'test'); o.run(0.05);
      const mid = o.pl.mods.read(o.A, 'block.r');
      o.L.meters.endZone(o.T2, 'test'); o.run(0.05);
      const end = o.pl.mods.read(o.A, 'block.r'), left = o.pl.mods.list(o.A).length;
      const ok = Math.abs(one - base * DEVOUR.blockMul) < 1e-6 && Math.abs(two - one) < 1e-6 && fams.every((f) => f === DEVOUR.family)
        && Math.abs(mid - one) < 1e-6 && Math.abs(end - base) < 1e-6 && left === 0;
      return { ok, base, one, two, fams, mid, end, left };
    });
  },

  // Total Theft on the play layer: a Limited move taken, used with no Pillage cooldown, nothing after the window
  async totalTheftPlay() {
    return court({ ball: true, others: [{ name: 'Lim', d: 30, s: 0, style: 'thpl' }, { name: 'Vic', d: 30, s: 10, style: 'thpv' }] }, (o) => {
      use(o, o.Lim); use(o, o.Vic);
      awaken(o); o.run(0.05);
      const r = o.L.activate(o.p, 'a1', { who: o.Lim }); o.run(0.4);
      const h1 = o.L.theft.stolenIn(o.p, 'a1')?.id;
      o.L.activate(o.p, 'a1', {}); o.run(0.3);
      const pcd = cd(o.p, IDS.pillage);
      const r2 = o.L.activate(o.p, 'a1', { who: o.Vic }); o.run(0.6);
      const h2 = o.L.theft.stolenIn(o.p, 'a1')?.id;
      o.run(TOTAL_THEFT.window);
      const after = o.L.theft.stolenIn(o.p, 'a1');
      const ok = r.ok && h1 === 'thpl.jab' && pcd === 0 && r2.ok && h2 === 'thpv.jab' && !after && o.G.ok();
      return { ok, r: r.ok || r.reason, h1, pcd, r2: r2.ok || r2.reason, h2, after: !!after };
    });
  },

  // nothing leaks: reservations, mods, statuses, suppressions after the Awakening, the Zone, a disconnect, a match end
  async noLeakPlay() {
    return court({ ball: true, others: [{ name: 'Vic', d: 40, s: 10, style: 'thpv' }, { name: 'B', d: 30, s: -10, style: 'thpv' }] }, (o) => {
      use(o, o.B);
      awaken(o); o.run(0.05);
      o.L.activate(o.p, 'a1', { who: o.B }); o.run(0.5);
      zoneOn(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Vic, 'steal', { force: true }); o.run(0.2);
      use(o, o.Vic, 'a2', 0.2);
      o.L.activate(o.p, 'a3', {}); o.run(0.4);                 // mid It's Mine...
      o.L.cleanupSource(o.p, 'leave');                         // ...a disconnect
      o.L.meters.endAwaken(o.p, 'test'); o.L.meters.endZone(o.p, 'test');
      o.L.unequip(o.p);                                        // the match end takes his Style off
      o.run(0.5);
      const res = {
        reserved: o.pl.reserve.list().length,
        mods: [o.Vic, o.B].map((q) => o.pl.mods.list(q).length).reduce((a, b) => a + b, 0),
        statuses: [o.p, o.Vic, o.B].map((q) => thiefStatuses(o.L, q).filter((s) => s.id !== 'thief.itsMine.stun' && s.id !== 'thief.rough.stun').length).reduce((a, b) => a + b, 0),
        sup: o.L.abilities.suppressions(o.B).length,
        runs: o.L.abilities.running(o.p).length,
      };
      const ok = Object.values(res).every((v) => v === 0) && o.G.ok();
      return { ok, res, G: o.G.brief() };
    });
  },
};
void TOAST; void D2;
